const express = require("express")
const app = express()
const fs = require('fs');
const Docker = require('dockerode');
const { deleteFile } = require("./fileUtils");

// const https = require("https");
// const server = https.createServer({
// 	key: fs.readFileSync('./server.key'),
// 	cert: fs.readFileSync('./server.cert')
// }, app);

const config = require('./config.json');

const DEV_MODE = process.env.DEV_MODE.toUpperCase().replaceAll('"','') === 'TRUE';
if(DEV_MODE) {
    console.warn("***** Application is running in development mode! *****");
    console.warn("This mode has the following changes in behavior:");
   
    console.warn("- NODE_TLS_REJECT_UNAUTHORIZED is disabled");
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = 0;
    
    console.warn('Set DEV_MODE to "FALSE" in docker-compose.yml to run in normal operation.');
    console.warn("*******************************************************");
}

const docker = new Docker();
const dockerImage = 'researchdeezer/spleeter';
const dockerConfig = {
        HostConfig: {
          Binds: [`${process.env.GLOBAL_ROOT_DIRECTORY}:/app`],
          Privileged: true
        }
    };

app.use(express.json());

app.post("/KMAudioSeparator/upload/:filename", async (req, res) => {
    const filename = req.params.filename;
    const trackId = filename.slice(filename, filename.indexOf('.'));
    console.log(`Audio processing request recieved. TrackId '${trackId}'`);
    
    const dest = fs.createWriteStream(`/app/input/${filename}`);

    req.pipe(dest);

    dest.on('drain', () => {
        req.resume();
    });

    dest.on('error', (err) => {
        dest.close();
        res.status(500).send(JSON.stringify("Error to uploading file"));
        console.log("Error uploading file", filename, err);
    });

    req.on('end', async () => {
        dest.close();
        res.status(200).send(JSON.stringify("File uploaded successfully"));
        console.log("File uploaded", filename);

        try {
            await processAudio(trackId);
            await sendAudioFilesToServer(trackId);
        } catch (err) {
            console.error(`There was an error processing audio files for trackId '${trackId}'`, err);
            try {
                await signalProcessingErrorToServer(trackId);
            } catch {} // don't really need to do anything if this fails
        } finally {
            deleteFile(`/app/input/${trackId}.mp3`);
            deleteFile(`/app/output/${trackId}`);
        }
    });

    req.on('error', () => {
        dest.close();
        res.status(500).send(JSON.stringify("Error to uploading file"));
        console.log("Error uploading file", filename);
    });
})

async function processAudio(trackId) {
    return new Promise(async (resolve, reject) => {
        try {
            const images = await docker.listImages();
            const imageExists = images.some(image => image.RepoTags.some(tag => tag.includes(dockerImage)));
            if (!imageExists) {
                console.log(`Pulling Docker image '${dockerImage}'...`);
                await docker.pull(dockerImage);
                console.log(`Image pulled!`);
            }

            const cmd = ['separate',
                '-p', '/app/src/spleeter_base_config.json',
                '-i', `/app/input/${trackId}.mp3`,
                '-o', `/app/output`,
                '-c', 'mp3'
            ];
            
            console.log('Running docker command:',cmd);
            docker.run(dockerImage, cmd, process.stdout, dockerConfig,
                (err, data, container) => {
                    if (err) {
                        console.error(err);
                        reject(err);
                    }
                    container.remove();
                    resolve();
                })

        } catch (err) {
            console.error('Error:', err);
            reject(err);
        }
    })
}

async function sendAudioFilesToServer(trackId) {
    return new Promise(async (resolve, reject) => {
        try {
            const accFilePath = `/app/output/${trackId}/accompaniment.mp3`;
            const accURL = `https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal/processedTrack/accompaniment/${trackId}`;
            
            console.log(`Sending accompaniment file for trackId '${trackId}' to server:`, accURL);
            const acc_rs = fs.createReadStream(accFilePath);

            await fetch(accURL, {method: "POST", body: acc_rs, duplex: "half"});
            console.log(`Accompaniment file for trackId '${trackId}' successfully sent to server`);

            const vocFilePath = `/app/output/${trackId}/vocals.mp3`;
            const vocURL = `https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal/processedTrack/vocals/${trackId}`;
            
            console.log(`Sending vocal file for trackId '${trackId}' to server:`, vocURL);
            const voc_rs = fs.createReadStream(vocFilePath);

            await fetch(vocURL, {method: "POST", body: voc_rs, duplex: "half"});
            console.log(`Vocal file for trackId '${trackId}' successfully sent to server`);

            resolve();
        } catch (err) {
            reject(err);
        }
    })
}

async function signalProcessingErrorToServer(trackId) {
    const URL = `https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal/processedTrack/error/${trackId}`;
    await fetch(URL, {method: "POST"})
}

app.listen(config.listening_port, () => {
    console.log(`Server running on port ${config.listening_port}`);
});