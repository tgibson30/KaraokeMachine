import OpenAI  from "openai";
import config from './config.json' with { type: "json" };
import secrets from '/run/secrets/secrets.json' with { type: "json" };
import { localStagingDirectory } from './constsUtils.js';
import { downloadLyrics } from "./DockerUtils.js";
const fs = require('fs-extra');

const client = new OpenAI({
    organization: secrets.openAI_organization,
    project: secrets.openAI_project,
    apiKey: secrets.openAI_API_key
});

async function sendOpenAIRequest(instructions, input) {
    const response = await client.responses.create({
        model: config.openAI_model,
        reasoning: { effort: config.openAI_reasoning_effort },
        instructions: instructions,
        input: input
    });

    return JSON.parse(response.output_text);
};

export async function getRefinedLyrics(trackRequest) {
    try {
        let backupLyricsDownloaded = false;

        if (!trackRequest.referenceLyricsPath){
            await downloadLyrics(trackRequest);
            backupLyricsDownloaded = true;
        }

        if (!trackRequest.referenceLyricsPath) {
            throw new Error(`Lyrics file not found for track after 2 attempts.`)
        }

        let validLyrics = validateReferenceLyrics(trackRequest);
        
        if (!validLyrics && !backupLyricsDownloaded) {
            fs.removeSync(`${localStagingDirectory}/${request.trackRequest}.lrc`);
            trackRequest.referenceLyricsPath = '';

            await downloadLyrics(trackRequest);

            if (!trackRequest.referenceLyricsPath) {
                throw new Error(`Lyrics file not found for track after 2 attempts.`)
            }

             validLyrics = validateReferenceLyrics(trackRequest);

            // Give up if we still can't get valid lyrics after the failover lyrics fetch
            if (!validLyrics) {
                fs.removeSync(`${localStagingDirectory}/${request.trackRequest}.lrc`);
                trackRequest.referenceLyricsPath = '';
                return false
            }
        }
    } catch (err) {
        trackRequest.markFailed(`Unable to download reference lyrics: ${err}`)
        return false;
    }
        
    const rawLyrics = generateRawLyrics(trackRequest);
    if (!rawLyrics) {
        return false;
    }

    return refineLyrics(trackRequest, rawLyrics);
}

async function refineLyrics(trackRequest,rawLyrics) {
    try {
        const output = await sendOpenAIRequest(lyricsRefinementInstructions(), lyricsRefinementInput(trackRequest, rawLyrics));

        const refinedLyrics = output?.refined_lyrics;
        const confidenceScore = output?.confidence_score;
        const explanation = output?.explanation;

        if (!refinedLyrics || !confidenceScore || !explanation) {
            throw new Error(`Malformed response received.
                refinedLyrics: ${refinedLyrics ?? 'NULL'}
                confidenceScore: ${confidenceScore ?? 'NULL'}
                explanation: ${explanation ?? 'NULL'}
                `);
        }

        const refinedLyricsFilePath = `${localStagingDirectory}/${trackRequest.id}_refined_lyrics.json`
        fs.writeJsonSync(refinedLyricsFilePath,
            {
                refinedLyrics: refinedLyrics,
                confidenceScore: confidenceScore,
                explanation: explanation
            })

        trackRequest.refinedLyricsPath = refinedLyricsFilePath;
        if (config.dev_mode) console.log(`Refined lyrics generated for track ${trackRequest.id} - Confidence Score: ${confidenceScore}, Explanation: ${explanation}`);

        return true;
    } catch (err) {
        trackRequest.markFailed(`There was an error encountered while generating refined lyrics: ${err}`);
        return false;
    }
}

export async function generateRawLyrics(trackRequest) {
    let rawLyrics;
    
    try {
        const URL = `http://localhost:${config.audio_transcrber_port}/transcribe`;
        const res = await fetch(URL, {
            method: "POST",
            headers: {
                'Content-Type': 'application/json'
            },
            body: {
                "audio_path": `/audio/${trackRequest.id}.mp3`,
                "language": "en",
                "initial_prompt": null,
                "format": "lrc",
                "beam_size": 10,
                "vad_filter": false,
                "word_timestamps": true,
                "isolate_vocals": false
            }
        });
        if (res.status === 200) {
            const resBody = await res.json();
            rawLyrics = resBody?.result;
            if (!rawLyrics) {
                throw new Error('Malformed response received. Missing result.');
            }
        } else {
            throw new Error(`HTTP error! Status: ${res.status}`);
        }
    } catch (err) {
        if (config.dev_mode) console.log(`There was an error communicating with the audio transcription service: ${err}`);
        return '';
    }

    return rawLyrics;
}

export async function validateReferenceLyrics(trackRequest) {
    const referenceLyrics = await getLyricsFromFile(trackRequest.referenceLyricsPath);

    if (!referenceLyrics) {
        return false;
    }

    let output;
    try {
        output = await sendOpenAIRequest(referenceLyricsValidationInstructions(), lyricsValidationInput(trackRequest, referenceLyrics));
    } catch (err) {
        trackRequest.markFailed(`There was an error encountered while promping for reference lyrics validation: ${err}`);
        return false;
    }

    console.log(`Reference lyrics validation result for track ${trackRequest.id}: ${output.score} - ${output.score >= config.accepatable_reference_lyrics_score ? 'PASSED' : 'FAILED'}`);
    if (output.score >= config.accepatable_reference_lyrics_score) {
        return true;
    } else {
        return false;
    }
}

function lyricsRefinementInstructions() {
    return `
    *************** INSTRUCTIONS ***************
    You are a meticulous assistant whose job is to make sure song lyrics are as accurate as possible.
    
    You will be provided the following items in the input:
    - Song metadata: song title and artist information
    - Raw lyrics: Lyrics with timestamps (in .lrc format) that have been generated by listening to the song and transcribing the lyrics with the timestamps at which they are heard.
    - Reference lyrics: Lyrics with timestamps (in .lrc format) that have been generated by a separate source
    
    The raw lyrics may not be completely accurate to the song. There could be incorrect or missing words/phrases among other possible differences.

    TASK: Review the raw lyrics and compare them with the reference lyrics. The reference lyrics should serve as the source of truth for what was actually said in the song. If there are words or phrases that are incorrect in the raw lyrics, they should be corrected based on the reference lyrics. You'll output refined lyrics that contain the raw lyrics with the corrections. *** IMPORTANT *** DO NOT MODIFY THE TIMESTAMPS [**:**.**] IN THE RAW LYRICS. They should be included in the refined lyrics output with the same relative positioning as the raw lyrics.
    
    TASK: Also generate a confidence score based on how accurate you think the raw lyrics are to the song. The score should range from 0 to 100 where 0 means the raw lyrics are completely different from the reference lyrics and 100 means a perfect match. Also, provide a short explanation on why you gave it the score you did.
    
    The following should result in a low confidence score:
    - Raw lyrics and reference lyrics have significant differences
    - Significant modifications that needed to be made to the raw lyrics
    - Either raw lyrics or reference lyrics are missing
    - Either raw lyrics or reference lyrics are obviously incorrect (e.g. repeated or nonsense words that persist throughout the entire song)

    If there are NO timestamps in .lrc format [**:**.**] present in the raw lyrics, the final confidence score should ALWAYS be 0. No exceptions.

    ****************** OUTPUT *****************
    Return only a JSON object** with the following properties:
    - "refined_lyrics": The refined lyrics with timestamps (in .lrc format) that have been generated from your review and refinement of the raw lyrics - This JSON property must always be present.
    - "confidence_score": An integer ranging from 0 to 100 indicating how closely the refined lyrics match the reference lyrics - This JSON property must always be present.
    - "explanation": A short explanation for why you gave the confidence score the score you did - This JSON property must always be present.

    Do not include any additional text or explanations outside the JSON object.
    `
}

async function lyricsRefinementInput(trackRequest, rawLyrics) {
    const refLyrics = await getLyricsFromFile(trackRequest.referenceLyricsPath);

    return `
    *************** SONG METADATA ***************
    SONG: ${trackRequest.name}
    ARTIST: ${trackRequest.artist}

    **************** RAW LYRICS  ****************
    ${rawLyrics}

    ************* REFERENCE LYRICS  *************
    ${refLyrics}
    `
}

function referenceLyricsValidationInstructions() {
    return `
    ************** INSTRUCTIONS ******************
    You are a helpful assistant designed to evaluate the accuracy of lyrics.
    You will be provided a song title and the artist (or artists). You will also be provided the lyrics that I think belong to that song.
    
    TASK: Evaluate the accuracy of the provided lyrics to the official lyrics as publicly available on the internet. Calculate an accuracy score ranging from 0 to 100 where 0 means the provided lyrics are completely different from the official lyrics, and 100 means the provided lyrics are a perfect match.

    *** FACTORS TO CONSIDER IN THE EVALUATION ***
    - Missing lyrics should count against the overall score.
    - If there are NO timestamps of the format [**:**.**] present in the file, the final score should ALWAYS be 0. No exceptions.

    ******************* OUTPUT ******************
    Return only a JSON object** with the following two properties:
    - "score": an integer ranging from 0 to 100 indicating how closely the provided lyrics match the offical lyrics - This JSON property must always be present.
    - "explanation": a short explanation for why you gave the lyrics the score you did - This JSON property must always be present.
    
    Do not include any additional text or explanations outside the JSON object.
    `
}

function referenceLyricsValidationInput(trackRequest, referenceLyrics) {
    return `
    *************** SONG METADATA ***************
    SONG: ${trackRequest.name}
    ARTIST: ${trackRequest.artist}

    ************* REFERENCE LYRICS  *************
    ${referenceLyrics}
    `
}

async function getLyricsFromFile(filePath) {
    try {
        return await fs.readFile(filePath, { encoding: 'utf8' });
      } catch (err) {
        console.log(`Error reading lyrics from file: ${filePath}: ${err}`);
        return ''
      }
}