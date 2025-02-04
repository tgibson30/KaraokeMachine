const OpenAI = require('openai');

const config = require('./server_config.json');
const secrets = require('/run/secrets/km_secrets.json');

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

module.exports = { sendOpenAIRequest }