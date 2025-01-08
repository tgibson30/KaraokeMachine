const OpenAI = require("openai");
const { fetchSpotifyMetadata } = require("./spotify");

const model = 'gpt-4o-mini';

// TODO: GET YER API KEY OUT OF HERE!
const client = new OpenAI({
    organization: "org-HZkmQD1BWUzIfWcxp9f3yMcA",
    project: "proj_fI7NXaFD0KkLWnaqUwGWIhKw",
    apiKey: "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"
});

async function sendOpenAIRequest(prompt) {
    try {
        const response = await client.chat.completions.create({
            messages: [{ role: 'user',
                content: prompt }],
            model: model
        });

        return response.choices[0].message.content;
    } catch {
        console.log("There was an error encountered generating the OpenAI request");
    }
}

module.exports = { sendOpenAIRequest }