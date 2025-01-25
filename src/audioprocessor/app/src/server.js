const express = require("express")
const app = express()
const http = require("http");
const fs = require('fs');
const Docker = require('dockerode');

const hostname = '34.56.175.154';
const port = 8080;

const docker = new Docker();
const dockerImage = 'researchdeezer/spleeter';
const globalRootDirectory = "/home/km-processor/app";

const dockerConfig = {
    HostConfig: {
      Binds: [`${globalRootDirectory}:/app`],
      Privileged: true
    }
  }

const serverhostname = 'localhost';
const serverport = 3000;

app.use(express.json());

app.post("/KMAudioSeparator/upload/:filename", async (req, res) => {
    const filename = req.params.filename;
    const trackId = filename.slice(filename, filename.indexOf('.'));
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
            //TODO: clean up files 
        } catch {
            try {
                await signalProcessingErrorToServer(trackId);
            } catch {}
            //TODO: clean up files 
        }
    });

    req.on('error', () => {
        dest.close();
        res.status(500).send(JSON.stringify("Error to uploading file"));
        console.log("Error uploading file", filename);
    });
})
  
app.listen(port, () => {
    console.log(`Server running at http://${hostname}:${port}/KMAudioSeparator/upload`);
});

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
                '-p', 'spleeter:2stems',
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
    const accFilePath = `/app/output/${trackId}/accompaniment.mp3`;
    const accURL = `http://${serverhostname}:${serverport}/KaraokeMachine/internal/processedTrack/accompaniment/${trackId}`;
    const acc_rs = fs.createReadStream(accFilePath);

    fetch(accURL, {
        method: "POST",
        body: acc_rs,
        duplex: "half"
    }).then(() => {
        console.log(`Accompaniment file for trackId '${trackId}' successfully sent to server`);
    }).catch( err => {
        console.error(`ERROR: Unable to send accompaniment file for trackId '${trackId}' to server`);
    })

    const vocFilePath = `/app/output/${trackId}/vocals.mp3`;
    const vocURL = `http://${serverhostname}:${serverport}/KaraokeMachine/internal/processedTrack/accompaniment/${trackId}`;
    const voc_rs = fs.createReadStream(vocFilePath);

    fetch(vocURL, {
        method: "POST",
        body: voc_rs,
        duplex: "half"
    }).then(() => {
        console.log(`Vocal file for trackId '${trackId}' successfully sent to server`);
    }).catch( err => {
        console.error(`ERROR: Unable to send vocal file for trackId '${trackId}' to server`);
    })
}

async function signalProcessingErrorToServer(trackId) {
    const URL = `http://${serverhostname}:${serverport}/KaraokeMachine/internal/processedTrack/error/${trackId}`;
    await fetch(URL, {method: "POST"})
}
