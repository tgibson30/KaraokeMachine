const express = require("express")
const app = express()
const fs = require('fs');
const Docker = require('dockerode');
const { deleteFile, deleteFileIfExists, findFile } = require("./fileUtils");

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
const dockerImage = 'beveradb/audio-separator:gpu';
const dockerConfig = {
        HostConfig: {
            Binds: [`${process.env.GLOBAL_ROOT_DIRECTORY}:/app`],
            Privileged: true,
            DeviceRequests: [
                {
                  Count: -1,
                  Driver: "nvidia",
                  Capabilities: [["gpu"]],
                },
            ],
            AutoRemove: true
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

        // processAudio(trackId)
        // .then (() => {
        //     sendAudioFilesToServer(trackId)
        //     .then(() => {
        //         deleteFile(`/app/input/${trackId}.mp3`);
        //         deleteFile(`/app/output/${trackId}`);
        //     }).catch(err => {
        //         console.error(`There was an error sending audio files for trackId '${trackId}'`, err);
        //             signalProcessingErrorToServer(trackId);
        //     });
        // }).catch(err => {
        //     console.error(`There was an error processing audio files for trackId '${trackId}'`, err);
        //     signalProcessingErrorToServer(trackId);
        // })

        try {
            await processAudio(trackId);
            await sendAudioFilesToServer(trackId);
        } catch (err) {
            console.error(`There was an error handling trackId '${trackId}'`, err);
            signalProcessingErrorToServer(trackId);
        } finally {
            deleteFile(`/app/input/${trackId}.mp3`);
            deleteFileIfExists('/app/output',`${trackId}_instrumental.mp3`);
            deleteFileIfExists('/app/output',`${trackId}_vocals.mp3`);
        }
    });

    req.on('error', () => {
        dest.close();
        res.status(500).send(JSON.stringify("Error uploading file"));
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

            const cmd = ['audio-separator',
                `/app/input/${trackId}.mp3`,
                '--output_dir', '/app/output',
                '--custom_output_names', `{"Instrumental": "${trackId}_instrumental", "Vocals": "${trackId}_vocals"}`,
                '--output_format', 'MP3'
            ];
            
            console.log('Running docker command:',cmd);
            const output  = await docker.run(dockerImage, cmd, process.stdout, dockerConfig);

            const outputFilesExist = (await findFile('/app/output',`${trackId}_instrumental.mp3`) && await findFile('/app/output',`${trackId}_vocals.mp3`));
            
            if (!outputFilesExist) {
                reject(new Error('Error: Output files not found.'));
            } else if (output[0].StatusCode !== 0) {
                reject(new Error(`Error: Unsuccessful status code received from audio separator: ${output[0].StatusCode}`));
            } else {
                resolve();
            }

        } catch (err) {
            reject(err);
        }
    })
}

async function sendAudioFilesToServer(trackId) {
    return new Promise(async (resolve, reject) => {
        const serverStatusOK = await checkKaraokeServerHealth();
        if (!serverStatusOK) {
            reject("Karaoke server status is unhealthy");
            return;
        }

        const accFilePath = `/app/output/${trackId}_instrumental.mp3`;
        const accURL = `https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal/processedTrack/instrumental/${trackId}`;
        
        const acc_rs = fs.createReadStream(accFilePath);
        acc_rs.on('error', err => {
            reject(err);
        });

        console.log("Sending instrumental file to server:`", accURL);
        try {
            const res = await fetch(accURL, {method: "POST", body: acc_rs, duplex: "half"});
            console.log(res)
            console.log("Instrumental file for successfully sent to server");
        } catch {
            console.log("ERROR!!!");
            reject(err);
        }

        const vocFilePath = `/app/output/${trackId}_vocals.mp3`;
        const vocURL = `https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal/processedTrack/vocals/${trackId}`;
        
        const voc_rs = fs.createReadStream(vocFilePath);
        voc_rs.on('error', err => {
            reject(err);
        });
        
        console.log("Sending vocals file to server:`", vocURL);
        try {
            await fetch(vocURL, {method: "POST", body: voc_rs, duplex: "half"});
            console.log("Vocals file for trackId successfully sent to server");
        } catch (err) {
            reject(err);
        };

        resolve();
    })
}

async function signalProcessingErrorToServer(trackId) {
    try {
        const URL = `https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal/processedTrack/error/${trackId}`;
        await fetch(URL, {method: "POST"});
    } catch (err) {}
}

async function checkKaraokeServerHealth() {
    return new Promise(async (resolve) => {
        try {
            const res = await fetch(`https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal/healthcheck`);
            if (!res.ok) throw new Error(`HTTP error! Status: ${res.status}`);
            else resolve(true);
        } catch (err) {
            resolve(false);
        }
    })
}

app.listen(config.listening_port, () => {
    console.log(`Server running on port ${config.listening_port}`);
});