import express  from "express";
const app = express()
import fs from 'fs-extra';
import { buildDockerImages, downloadLyrics, downloadTrack, splitAudio } from "./DockerUtils.js";
import config from './config.json' with { type: "json" };
import { TrackRequest } from "./TrackRequest.js";
import { validateLyrics } from "./LyricsValidator.js";

const baseKaraokeServerInternalURL = `https://${config.karaoke_server_host}:${config.karaoke_server_port}/KaraokeMachine/internal`;
const localStagingDirectory = "/app/staging";
const localOutgoingDirectory = "/app/outgoing";

const requestQueue = [];
const requestBatch = [];

if(config.dev_mode) {
    console.warn("***** Application is running in development mode! *****");
    console.warn("This mode has the following changes in behavior:");
   
    console.warn("- NODE_TLS_REJECT_UNAUTHORIZED is disabled");
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = 0;
    console.warn("- Logging level is verbose")
    
    console.warn('Set dev_mode to "FALSE" in config.json to run in normal operation.');
    console.warn("*******************************************************");
     console.warn();
}

async function setupServer() {
    try {
        await buildDockerImages();
    } catch (err) {
        console.error("Error building Docker images:",err);
        return; // don't continue startup if there's an issue building the images
    }
    fs.emptyDirSync(localStagingDirectory);
    setInterval(processQueue, 20000);
    app.listen(config.listening_port, () => {
        console.log(`Server running on port ${config.listening_port}`);
    });
}

app.use(express.json());

app.post("/KMAudioProcessor/request/karaoketrack", async (req, res) => {
    const id = req?.body?.id;
    const name = req?.body?.name;
    const artist = req?.body?.artist;

    if (!id || !name || !artist) {
        res.status(401).json({ status: "rejected", msg: 'Bad request.' });
        return;
    }
    if (requestQueue.length >= config.max_queue_size) {
        res.status(401).json({ status: "rejected", msg: `Max request queue size (${max_queue_size}) reached. Try again later.` });
        return;
    }
    if (requestQueue.some((request) => request.id === id)) {
        res.status(401).json({ status: "rejected", msg: "Request is still in queue for processing." });
        return;
    }
    const path = karaokeTrackExists(id);
    if (path) {
        res.status(200).json({ status: "fulfilled", msg: "Request has already been processed.", track: collectTrackInfo(id, name, artist, path) }); 
        return;
    }

    requestQueue.push(new TrackRequest(id, name, artist));
    res.status(200).json({ status: "acknowledged", msg: "Request is now in queue." });
})

function processQueue() {
    if (requestBatch.length > 0 || requestQueue.length <= 0) return;

    console.log("Starting new batch...")
    const batchSize = Math.min(requestQueue.length, config.request_batch_size);
    for (let i = 0; i < batchSize; i++) {
        const request = requestQueue.shift();
        request.markInProgress();
        requestBatch.push(request);
    }
    sendRequestStatusUpdate(requestBatch);

    prepareKaraokeTracks(requestBatch)
    .then(() => {
        sendRequestStatusUpdate(requestBatch);
        console.log("Moving successful requests to outgoing directory.");
        for (const track of requestBatch) {
            if (track.isReady()) {
                const dest = `${localOutgoingDirectory}/${track.id}`
                fs.ensureDirSync(`${localOutgoingDirectory}/${track.id}`);
                fs.moveSync(track.rawTrackPath, track.rawTrackPath.replace(localStagingDirectory, dest));
                fs.moveSync(track.vocalsPath, track.vocalsPath.replace(localStagingDirectory, dest));
                fs.moveSync(track.instrumentalPath, track.instrumentalPath.replace(localStagingDirectory, dest));
                fs.moveSync(track.lyricsPath, track.lyricsPath.replace(localStagingDirectory, dest));
            }
        }
        fs.emptyDirSync(localStagingDirectory); // clean up files left over from failed requests
        console.log("Local staging directory cleared.");
        requestBatch.length = 0;
        console.log("Ready for next batch.");
    })
    .catch((err) => {
        for (const request of requestBatch) {
            request.markFailed(`Error encountered while processing batch: ${err}`);
        }
        sendRequestStatusUpdate(requestBatch);
        fs.emptyDirSync(localStagingDirectory);
        console.log("Local staging directory cleared.");
        requestBatch.length = 0;
        console.log("Ready for next batch.");
    })
}

async function prepareKaraokeTracks(requestBatch) {
    return new Promise(async (resolve, reject) => {
        try {
            await downloadTrack(requestBatch);
            for (const request of requestBatch) {
                if (request.isFailed()) {
                    continue;
                }
                getValidatedLyrics(request, () => separateAudio(request, () => onComplete(request, requestBatch, resolve)));
            }
        } catch (err) {
            reject(`Error encountered while downloading tracks: ${err}`);
        }
    })
}

function onComplete(request, requestBatch, callback) {
    if (!request.isFailed()) {
        request.markReady();
    } 
    const allRequestsResolved = !requestBatch.some(request => request.isInProgress())
    if (allRequestsResolved) {
        console.log("Request batch complete.");
        if (config.dev_mode) console.log(requestBatch);
        callback();
    }
}

async function separateAudio(request, nextStep) {
    if (!request.isFailed()) {
        try {
            await splitAudio(request);
        } catch (err) {
            request.markFailed(`Unable to separate audio for track: ${err}`);
        }
    }
    nextStep();
}

async function getValidatedLyrics(request, nextStep) {
    if (request.isFailed()) {
        nextStep();
        return;
    }

    let validLyrics;
    if (request.lyricsPath) {
        validLyrics = await validateLyrics(request);
        if (!validLyrics) {
            fs.removeSync(`${localStagingDirectory}/${request.id}.lrc`);
            request.lyricsPath = "";
            try {
                await downloadLyrics(request);
                validLyrics = await validateLyrics(request);
                if (!validLyrics) {
                    request.markFailed("Unable to retrieve valid lyrics for track.");
                }
            } catch (err) {
                request.markFailed(`Unable to retrieve valid lyrics for track: ${err}`);
            }
        }
    } else {
        try {
            await downloadLyrics(request);
            validLyrics = await validateLyrics(request);
            if (!validLyrics) {
                request.markFailed("Unable to retrieve valid lyrics for track.");
            }
        } catch (err) {
            request.markFailed(`Unable to retrieve valid lyrics for track: ${err}`);
        }
    }
    nextStep();
}

function karaokeTrackExists(trackId) {
    if (fs.pathExistsSync(`${localOutgoingDirectory}/${trackId}`))
        return `${localOutgoingDirectory}/${trackId}`;
    else
        return "";
}

function collectTrackInfo(id, name, artist, path) {
    const track = new TrackRequest(id, name, artist);
    track.populateTrackInfoFromPath(path);
    return track;
}

async function sendRequestStatusUpdate(requestBatch) {
    try {
        const URL = `${baseKaraokeServerInternalURL}/request_status/${trackId}`;
        await fetch(URL, {
            method: "POST",
            body: JSON.stringify(requestBatch)
        });
    } catch (err) {}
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



setupServer();