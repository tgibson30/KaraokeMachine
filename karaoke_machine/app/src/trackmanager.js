import fs from 'fs';
import Dockerode from 'dockerode'
import { cachedKaraokeTrackExists, cachedTrackExists, addTrack2TrackCache, markTrackAccompanimentReady, markTrackVocalsReady } from './SQL.js';
import { findFile } from './fileUtils.js';
import config from './server_config.json' with { type: "json" };

const localStagingDirectory = "/app/tracks/staging";
const globalStagingDirectory = `${process.env.GLOBAL_ROOT_DIRECTORY}/tracks/staging`;
const accompanimentDirectory = "/app/tracks/outgoing/instrumental";

const docker = new Dockerode();
const dockerImage = 'spotdl/spotify-downloader';
const dockerFileName = 'spotdl.Dockerfile';
const dockerConfig = {
    WorkingDir: localStagingDirectory,
    HostConfig: {
        Binds: [`${globalStagingDirectory}:${localStagingDirectory}`],
        Privileged: true
    }
};

export async function setupTrackManager() {
    const images = await docker.listImages();
    const imageExists = images.some(image => image.RepoTags.some(tag => tag.includes(dockerImage)));
    if (!imageExists) {
        try {
            console.log(`Building Docker image '${dockerImage}'...`);
            let stream = await docker.buildImage({
                context: '/app/src',
                src: [dockerFileName]
                }, {
                    dockerfile: dockerFileName,
                    t: dockerImage+':latest'
                });
            await new Promise((resolve, reject) => {
                docker.modem.followProgress(stream,
                    (err, res) => err?reject(err):resolve(res),
                    //(event) => console.log(event)
                );
            });
            console.log(`${dockerImage} image successfully built!`);
        } catch (err) {
            console.error('Error building image:', err);
        }
    } else {
        console.log(`Docker image '${dockerImage}' already built!`);
    }
}

export async function fetchKaraokeTrack(trackId) {
    return new Promise(async (resolve, reject) => {
        if (await cachedKaraokeTrackExists(trackId)) {
            console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already cached.`);
            resolve();

        } else if (await findFile(accompanimentDirectory, `${trackId}.mp3`)) { // check the accompaniment directory in case we've already donwloaded and processed the track
            console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already downloaded and processed. Updating cache log.`);
            
            await addTrack2TrackCache(trackId);
            await markTrackAccompanimentReady(trackId);
            await markTrackVocalsReady(trackId); // assume that the vocals exist if the accompaniment exists
            resolve();

        } else if (await findFile(localStagingDirectory, `${trackId}.mp3`)) { // check the staging directory in case we've already donwloaded the track
            console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already downloaded but not processed. Updating cache log.`);

            await addTrack2TrackCache(trackId);
            resolve();

        } else { // we have absolutely nothing on this track so download it!
            try {
                await addTrack2TrackCache(trackId);
                await downloadTrack(trackId);
                resolve();
            } catch (err) {
                reject(err);
            }
        }
    })
}

async function downloadTrack(trackId) {
    return new Promise(async (resolve, reject) => {

        console.log(`Starting download of new track. URL: ${trackId}`);
        try {
            const cmd = [
                `https://open.spotify.com/track/${trackId}`,
                '--output', '{track-id}',
                '--generate-lrc'
            ];
            
            console.log('Running docker command:',cmd);
            docker.run(dockerImage, cmd, process.stdout, dockerConfig,
                async (err, data, container) => {
                    if (err) {
                        reject(err);
                    } else {
                        const fileExists = await findFile(localStagingDirectory, trackId+'.mp3');
                        if (fileExists) {
                            const trackFilePath = `${localStagingDirectory}/${trackId}.mp3`
                            console.log(`Track successfully downloaded! ${trackFilePath}`);
                            resolve();
                        } else {
                            reject('There was an error downloading track. File was not found in expected directory.');
                        }
                    }
                    if (container) container.remove();
                })

        } catch (err) {
            reject(err);
        }
    })
}

export async function karaokeizeTrack(trackId) {
    return new Promise(async (resolve, reject) => {
      const hostname = config.km_audio_processor_host;
      const port = config.km_audio_processor_port;
  
      const filename = trackId+".mp3";
      const audioFilePath = `${localStagingDirectory}/${filename}`;
      const URL = `http://${hostname}:${port}/KMAudioSeparator/upload/${filename}`;

      console.log(`Sending track (trackId: ${trackId}) to audio processing server. URL: ${URL}`);
      const rs = fs.createReadStream(audioFilePath);
  
     fetch(URL, {
          method: "POST",
          body: rs,
          duplex: "half"
      }).then( res => {
        if (res.status === 200) {
          resolve();
        } else {
          reject(msg);
        }
      }).catch( err => {
        reject('Unable to send request to audio processing server.');
      })
    })
  }
  
  export async function getCachedTrackPath(trackId) {
    return `${accompanimentDirectory}/${trackId}.mp3`
  }
  
  export async function getStagingTrackPath(trackId) {
    return `${localStagingDirectory}/${trackId}.mp3`
  }
