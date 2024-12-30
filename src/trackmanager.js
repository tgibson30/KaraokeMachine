const { exec } = require('child_process');
const { cachedKaraokeTrackExists, markTrackKaraokeReady, cachedTrackExists, addTrack2TrackCache, getCachedTrackPath, updateCachedTrackPath } = require('./SQLQueries');
const { findFile } = require('./fileUtils');

async function fetchKaraokeTrack(trackId) {
  return new Promise(async (resolve, reject) => {
    const rootFilePath = __dirname.replace("/src", "");
    const tracksOutgoingDirectory = rootFilePath + "/tracks/outgoing";

    if (await cachedKaraokeTrackExists(trackId)) {
      console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already cached.`);
      resolve();
      return;

    } else if (await findFile(tracksOutgoingDirectory, `${trackId}.mp3`)) { // check the outgoing directory in case we've already donwloaded the track
      console.log(`INFO: Requested karaoke track (trackId: ${trackId}) is already downloaded. Updating cache log.`);
      const trackFilePath = `${tracksOutgoingDirectory}/${trackId}.mp3`
      await addTrack2TrackCache(trackId, trackFilePath);
      resolve();
      return;
    }

    if (await cachedTrackExists(trackId)) { // if some how the track has already been cached but not karaoke-ized, just karaoke-ize it
      await karaokeizeTrack(trackId);
    } else {
      let trackFilePath;
      try {
        trackFilePath = await downloadTrack(trackId);
      } catch (error) {
        reject(error);
        return;
      }
      
      await addTrack2TrackCache(trackId, trackFilePath);
      await karaokeizeTrack(trackId);
    }

    resolve();
  })
}

// Function to execute a Docker Compose command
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
      resolve(trackFilePath);
    });
  })
}

async function splitTrack(trackFile, callback) {
  console.log(`Splitting audio file ${trackFile}...`);
  exec(`docker-compose -f docker-compose_Spleeter.yml run --rm spleeter:2stems separate -o ./output ./input/${trackFile}`,
    { cwd: `${__dirname}/tracks` },
    (error, stdout, stderr) => {
      if (error) {
        console.error(`Error: ${error.message}`);
        callback(error);
        return;
      }
      console.log(`Splitting complete! File: ${trackFile}`);
      callback(null, stdout);
    });
}

async function moveTrackFileToOutgoingDir(trackId) {
  const originalFilePath = await getCachedTrackPath(trackId);
  const targetFilePath = `${__dirname.replace("/src", "")}/tracks/outgoing/${trackId}.mp3`

  console.log(`Moving file ${originalFilePath} to ${targetFilePath}`);
  
  const cmd = `mv ${originalFilePath} ${targetFilePath}`
  exec(cmd,
    async (error) => {
      if (error) {
        console.error(`Unable to move track file to ${targetFilePath}: ${error.message}`);
        return;
      }

      await updateCachedTrackPath(trackId, targetFilePath)
    });
}

async function karaokeizeTrack(trackId) {
  await moveTrackFileToOutgoingDir(trackId);
  // TODO: split the vocals from the track!

  //console.log(`Track trackId: ${trackId} is ready for karaoke!`);
}

module.exports = { fetchKaraokeTrack, karaokeizeTrack };