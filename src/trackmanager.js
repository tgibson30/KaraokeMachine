const fs = require('fs');
const { exec } = require('child_process');
const { cachedKaraokeTrackExists, cachedTrackExists, addTrack2TrackCache, markTrackAccompanimentReady, markTrackVocalsReady } = require('./SQL');
const { findFile } = require('./fileUtils');

const rootFilePath = __dirname.replace("/src", "");
const stagingDirectory = rootFilePath + "/tracks/staging";
const accompanimentDirectory = rootFilePath + "/tracks/outgoing/accompaniment";

async function fetchKaraokeTrack(trackId) {
  return new Promise(async (resolve, reject) => {
    if (await cachedKaraokeTrackExists(trackId)) {
      console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already cached.`);
      resolve();

    } else if (await cachedTrackExists(trackId)) { // if some how the track has already been cached but not karaoke-ized, just karaoke-ize it
      console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is cached but not processed. Starting audio processing...`);

      try {
        await karaokeizeTrack(trackId);
        resolve();
      }
      catch (err) {
        reject(err);
      }

    } else if (await findFile(accompanimentDirectory, `${trackId}.mp3`)) { // check the accompaniment directory in case we've already donwloaded and processed the track
      console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already downloaded and processed. Updating cache log.`);
      
      await addTrack2TrackCache(trackId);
      await markTrackAccompanimentReady(trackId);
      await markTrackVocalsReady(trackId); // assume that the vocals exist if the accompaniment exists
      resolve();

    } else if (await findFile(stagingDirectory, `${trackId}.mp3`)) { // check the staging directory in case we've already donwloaded the track
      console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already downloaded but not processed. Updating cache log.`);

      await addTrack2TrackCache(trackId);
      try {
        await karaokeizeTrack(trackId);
        resolve();
      } catch (err) {
        reject(err);
      }

    } else { // we have absolutely nothing on this track so download it!
      try {
        await addTrack2TrackCache(trackId);
        await downloadTrack(trackId);
        await karaokeizeTrack(trackId);
        resolve();
      } catch (err) {
        reject(err);
      }
    }
  })
}

async function downloadTrack(trackId) {
  return new Promise(async (resolve, reject) => {

    console.log(`Starting download of new track. URL: ${trackId}`)
    const rootFilePath = __dirname.replace("/src", "");
    const tracksStagingDirectory = rootFilePath + "/tracks/staging";
    const dockerFilePath = rootFilePath + "/dockerfiles/spotdl_docker-compose.yml";

    const cmd = `docker-compose -f ${dockerFilePath} run --rm -v ${tracksStagingDirectory}:/app/tracks spotdl download https://open.spotify.com/track/${trackId} --output {track-id} --generate-lrc`;
    console.log("COMMAND: ", cmd);

    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error: ${error.message}`);
        reject(error);
        return;
      }

      console.log(stdout);
      const trackFilePath = `${tracksStagingDirectory}/${trackId}.mp3`
      console.log(`Track successfully downloaded! ${trackFilePath}`);
      resolve();
    });
  })
}

async function karaokeizeTrack(trackId) {
  return new Promise(async (resolve, reject) => {
    const hostname = '34.56.175.154';
    const port = 8080;

    const filename = trackId+".mp3";
    const audioFilePath = `${stagingDirectory}/${filename}`;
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

async function getCachedTrackPath(trackId) {
  return `${accompanimentDirectory}/${trackId}.mp3`
}

async function getStagingTrackPath(trackId) {
  return `${stagingDirectory}/${trackId}.mp3`
}

module.exports = { fetchKaraokeTrack, karaokeizeTrack, getCachedTrackPath, getStagingTrackPath};