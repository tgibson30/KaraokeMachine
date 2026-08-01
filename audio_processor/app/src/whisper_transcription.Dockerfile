FROM nvidia/cuda:12.2.2-cudnn8-runtime-ubuntu22.04

WORKDIR /app/src

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

RUN pip3 install \
    torch==2.5.1 \
    torchaudio==2.5.1 \
    torchvision==0.20.1 \
    --index-url https://download.pytorch.org/whl/cu121

RUN pip3 install \
    fastapi \
    "uvicorn[standard]" \
    pydantic \
    faster-whisper \
    demucs

COPY ./whisper_transcription.py /app/src/whisper_transcription.py

ENV WHISPER_MODEL_SIZE=medium
ENV WHISPER_DEVICE=cuda
ENV WHISPER_COMPUTE_TYPE=float16
ENV WHISPER_BEAM_SIZE=5
ENV WHISPER_VAD_FILTER=false
ENV WHISPER_WORD_TIMESTAMPS=false
ENV ALLOWED_AUDIO_ROOT=/audio
ENV MODEL_CACHE_DIR=/models
ENV LOG_LEVEL=INFO

EXPOSE 8000

HEALTHCHECK --interval=60s --timeout=10s --start-period=120s --retries=5 \
  CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "whisper_transcription:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]