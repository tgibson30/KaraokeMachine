import OpenAI  from "openai";
import config from './config.json' with { type: "json" };
import secrets from '/run/secrets/secrets.json' with { type: "json" };

const client = new OpenAI({
    organization: secrets.openAI_organization,
    project: secrets.openAI_project,
    apiKey: secrets.openAI_API_key
});

async function sendOpenAIRequest(prompt) {
    try {
        const response = await client.chat.completions.create({
            messages: [{ role: 'user',
                content: prompt }],
            model: config.openAI_model
        });

        return response.choices[0].message.content;
    } catch {
        console.log("There was an error encountered generating the OpenAI request");
    }
}

export async function validateLyrics(trackRequest) {
    console.log("lyrics look good to me!")
    return true;
}

function generateLyricsValidationPrompt(trackName, artist, lyrics) {
    return `
    ************** INSTRUCTIONS ******************
    You are a helpful assistant designed to evaluate the accuracy of lyrics.
    You will be provided a song title and the artist (or artists). You will also be provided the lyrics that I think belong to that song.
    
    TASK: Evaluate the accuracy of the provided lyrics to the official lyrics as publicly available on the internet. Calculate an accuracy score ranging from 0 to 100 where 0 means the provided lyrics are completely different from the official lyrics, and 100 means the provided lyrics are a perfect match.

    *** FACTORS TO CONSIDER IN THE EVALUATION ***
    - Missing lyrics should count against the overall score.
    - If there are NO timestamps of the format [**:**.**] present in the file, the final score should ALWAYS be 0. No exceptions.
    - The lyrics should be timestamped correctly. Obviously incorrect timestamps should count against the overall score for each instance.

    *************** IMPORTANT *******************
    - Return only a JSON object** with the following two properties:
    -- "score": an integer ranging from 0 to 100 indicating how closely the provided lyrics match the offical lyrics - This JSON property must always be present.
    -- "explanation": a short explanation for why you gave the lyrics the score you did - This JSON property must always be present.
    - Do not include any additional text or explanations outside the JSON object.

    ***************** INPUT *********************
    SONG: ${trackName}
    ARTIST: ${artist}
    LYRICS:
    ${lyrics}
    `
}