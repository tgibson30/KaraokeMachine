import asyncio
import gc
import logging
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from faster_whisper import WhisperModel

try:
    import torch
except ImportError:
    torch = None


MODEL_SIZE = os.getenv("WHISPER_MODEL_SIZE", "large-v3")
DEVICE = os.getenv("WHISPER_DEVICE", "cuda")
COMPUTE_TYPE = os.getenv("WHISPER_COMPUTE_TYPE", "float16")

ALLOWED_AUDIO_ROOT = os.getenv("ALLOWED_AUDIO_ROOT", "/audio")
MODEL_CACHE_DIR = os.getenv("MODEL_CACHE_DIR", "/models")

DEFAULT_BEAM_SIZE = int(os.getenv("WHISPER_BEAM_SIZE", "10"))
DEFAULT_VAD_FILTER = os.getenv("WHISPER_VAD_FILTER", "false").lower() == "true"
DEFAULT_WORD_TIMESTAMPS = os.getenv("WHISPER_WORD_TIMESTAMPS", "false").lower() == "true"

DEMUCS_MODEL = os.getenv("DEMUCS_MODEL", "htdemucs_ft")
DEMUCS_DEVICE = os.getenv("DEMUCS_DEVICE", "cuda")

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(message)s",
)

logger = logging.getLogger(__name__)

app = FastAPI(title="Local Whisper Transcription API")

model: Optional[WhisperModel] = None
gpu_lock = asyncio.Lock()


class TranscribeRequest(BaseModel):
    audio_path: str
    language: Optional[str] = "en"
    task: str = "transcribe"
    beam_size: int = Field(default=DEFAULT_BEAM_SIZE, ge=1, le=10)
    vad_filter: bool = DEFAULT_VAD_FILTER
    word_timestamps: bool = DEFAULT_WORD_TIMESTAMPS
    format: str = "lrc"

    # New: run Demucs before Whisper
    isolate_vocals: bool = Field(
        default=False,
        description="If true, separates vocals with Demucs before transcription.",
    )

    initial_prompt: Optional[str] = Field(
        default=(
            "This is a song with sung English lyrics. "
            "Transcribe all vocals as lyrics. "
            "Do not output music notes, sound effects, or descriptions."
        )
    )


class Word(BaseModel):
    start: float
    end: float
    word: str


class Segment(BaseModel):
    id: int
    start: float
    end: float
    text: str
    words: Optional[List[Word]] = None


class TranscribeResponse(BaseModel):
    result: str
    language: Optional[str]
    language_probability: Optional[float]
    duration: Optional[float]
    elapsed_seconds: float
    model_size: str
    device: str
    compute_type: str
    isolate_vocals: bool
    transcription_source: str
    segments: List[Segment]


def load_model_once():
    global model

    if model is not None:
        return

    logger.info(
        "Loading Faster-Whisper model | size=%s device=%s compute_type=%s",
        MODEL_SIZE,
        DEVICE,
        COMPUTE_TYPE,
    )

    model = WhisperModel(
        MODEL_SIZE,
        device=DEVICE,
        compute_type=COMPUTE_TYPE,
        download_root=MODEL_CACHE_DIR,
    )

    logger.info("Faster-Whisper model loaded successfully.")


@app.on_event("startup")
def startup_event():
    load_model_once()


def validate_audio_path(audio_path: str) -> Path:
    path = Path(audio_path).resolve()
    allowed_root = Path(ALLOWED_AUDIO_ROOT).resolve()

    if not str(path).startswith(str(allowed_root)):
        raise HTTPException(
            status_code=400,
            detail=f"audio_path must be inside {allowed_root}",
        )

    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Audio file not found: {path}")

    if not path.is_file():
        raise HTTPException(status_code=400, detail=f"audio_path is not a file: {path}")

    return path


def preprocess_audio_to_wav(input_path: Path) -> Path:
    output = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    output_path = Path(output.name)
    output.close()

    cmd = [
        "ffmpeg",
        "-y",
        "-i", str(input_path),
        "-ac", "1",
        "-ar", "16000",
        "-vn",
        str(output_path),
    ]

    try:
        subprocess.run(cmd, check=True, capture_output=True)
    except subprocess.CalledProcessError as exc:
        raise HTTPException(
            status_code=400,
            detail=f"ffmpeg failed: {exc.stderr.decode(errors='ignore')}",
        )

    return output_path


def isolate_vocals_with_demucs(input_path: Path) -> Path:
    """
    Runs Demucs and returns path to vocals.wav.

    Output layout:
    /tmp/demucs_xxx/htdemucs_ft/<song_name>/vocals.wav
    """
    if shutil.which("demucs") is None:
        raise HTTPException(
            status_code=500,
            detail="Demucs is not installed in the container. Add `pip3 install demucs` to the Dockerfile.",
        )

    output_dir = Path(tempfile.mkdtemp(prefix="demucs_"))

    cmd = [
        "demucs",
        "--two-stems=vocals",
        "-n", DEMUCS_MODEL,
        "-d", DEMUCS_DEVICE,
        "-o", str(output_dir),
        str(input_path),
    ]

    logger.info("Running Demucs vocal isolation: %s", " ".join(cmd))

    try:
        subprocess.run(cmd, check=True, capture_output=True)
    except subprocess.CalledProcessError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Demucs failed: {exc.stderr.decode(errors='ignore')}",
        )

    # Demucs names the folder from input stem.
    expected = output_dir / DEMUCS_MODEL / input_path.stem / "vocals.wav"

    if expected.exists():
        return expected

    # Fallback search in case Demucs sanitizes the folder name.
    matches = list(output_dir.glob(f"{DEMUCS_MODEL}/**/vocals.wav"))

    if not matches:
        raise HTTPException(
            status_code=500,
            detail=f"Demucs completed but vocals.wav was not found under {output_dir}",
        )

    return matches[0]


def cleanup_path(path: Path):
    try:
        if path.is_file():
            path.unlink()
        elif path.is_dir():
            shutil.rmtree(path, ignore_errors=True)
    except Exception:
        logger.warning("Failed to clean up path: %s", path)


def cleanup_memory():
    gc.collect()

    if torch is not None and torch.cuda.is_available():
        torch.cuda.empty_cache()


def fmt_ts(seconds: float, sep: str = ",") -> str:
    millis = int(round(seconds * 1000))
    hours = millis // 3_600_000
    millis %= 3_600_000
    minutes = millis // 60_000
    millis %= 60_000
    secs = millis // 1000
    ms = millis % 1000
    return f"{hours:02d}:{minutes:02d}:{secs:02d}{sep}{ms:03d}"


def fmt_lrc_ts(seconds: float) -> str:
    total_centis = int(round(seconds * 100))
    minutes = total_centis // 6000
    total_centis %= 6000
    secs = total_centis // 100
    centis = total_centis % 100
    return f"{minutes:02d}:{secs:02d}.{centis:02d}"


def render_text(segments: List[Segment]) -> str:
    return "\n".join(
        f"[{fmt_lrc_ts(seg.start)}] {seg.text.strip()}"
        for seg in segments
        if seg.text.strip()
    )


def render_srt(segments: List[Segment]) -> str:
    blocks = []

    for i, seg in enumerate(segments, start=1):
        if not seg.text.strip():
            continue

        blocks.append(
            f"{i}\n"
            f"{fmt_ts(seg.start)} --> {fmt_ts(seg.end)}\n"
            f"{seg.text.strip()}"
        )

    return "\n\n".join(blocks)


def render_vtt(segments: List[Segment]) -> str:
    body = []

    for seg in segments:
        if not seg.text.strip():
            continue

        body.append(
            f"{fmt_ts(seg.start, sep='.')} --> {fmt_ts(seg.end, sep='.')}\n"
            f"{seg.text.strip()}"
        )

    return "WEBVTT\n\n" + "\n\n".join(body)


def render_result(segments: List[Segment], output_format: str) -> str:
    fmt = output_format.lower()

    if fmt in {"text", "lrc"}:
        return render_text(segments)

    if fmt == "srt":
        return render_srt(segments)

    if fmt == "vtt":
        return render_vtt(segments)

    raise HTTPException(
        status_code=400,
        detail="format must be one of: text, lrc, srt, vtt",
    )


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "model_size": MODEL_SIZE,
        "device": DEVICE,
        "compute_type": COMPUTE_TYPE,
        "demucs_model": DEMUCS_MODEL,
        "demucs_device": DEMUCS_DEVICE,
        "demucs_available": shutil.which("demucs") is not None,
        "torch_cuda_available": torch.cuda.is_available() if torch is not None else None,
        "note": "Faster-Whisper uses CTranslate2 for inference.",
    }


@app.get("/warmup")
def warmup():
    load_model_once()

    return {
        "status": "ready",
        "model_size": MODEL_SIZE,
        "device": DEVICE,
        "compute_type": COMPUTE_TYPE,
    }


@app.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(request: TranscribeRequest):
    start_time = time.time()

    temp_files: List[Path] = []
    temp_dirs: List[Path] = []

    async with gpu_lock:
        try:
            load_model_once()

            original_path = validate_audio_path(request.audio_path)
            transcription_source = original_path

            if request.isolate_vocals:
                vocals_path = isolate_vocals_with_demucs(original_path)
                transcription_source = vocals_path

                # Clean up the root Demucs temp folder later.
                # output structure: /tmp/demucs_xxx/model/song/vocals.wav
                temp_dirs.append(vocals_path.parents[2])

            logger.info("Preprocessing transcription source: %s", transcription_source)
            wav_path = preprocess_audio_to_wav(transcription_source)
            temp_files.append(wav_path)

            logger.info(
                "Transcribing | source=%s language=%s beam_size=%s vad=%s word_ts=%s",
                transcription_source,
                request.language,
                request.beam_size,
                request.vad_filter,
                request.word_timestamps,
            )

            segments_iter, info = model.transcribe(
                str(wav_path),
                language=request.language,
                task=request.task,
                beam_size=request.beam_size,
                vad_filter=request.vad_filter,
                word_timestamps=request.word_timestamps,
                initial_prompt=request.initial_prompt,
                condition_on_previous_text=True,
            )

            segments: List[Segment] = []

            for idx, segment in enumerate(segments_iter):
                words = None

                if request.word_timestamps and getattr(segment, "words", None):
                    words = [
                        Word(
                            start=float(word.start),
                            end=float(word.end),
                            word=word.word,
                        )
                        for word in segment.words
                    ]

                segments.append(
                    Segment(
                        id=idx,
                        start=float(segment.start),
                        end=float(segment.end),
                        text=segment.text.strip(),
                        words=words,
                    )
                )

            result = render_result(segments, request.format)
            elapsed = round(time.time() - start_time, 2)

            return TranscribeResponse(
                result=result,
                language=getattr(info, "language", None),
                language_probability=getattr(info, "language_probability", None),
                duration=getattr(info, "duration", None),
                elapsed_seconds=elapsed,
                model_size=MODEL_SIZE,
                device=DEVICE,
                compute_type=COMPUTE_TYPE,
                isolate_vocals=request.isolate_vocals,
                transcription_source=str(transcription_source),
                segments=segments,
            )

        finally:
            for path in temp_files:
                cleanup_path(path)

            for path in temp_dirs:
                cleanup_path(path)

            cleanup_memory()