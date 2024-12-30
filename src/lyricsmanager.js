const { exec } = require('child_process');
const { addLyrics2TrackCache, getSpotifyWebToken, cachedLyricsExists, getCachedLyricsPath } = require('./SQLQueries');
const { fetchSpotifyMetadata, getArtistsFromMetadata, getTrackNameFromMetadata, getTrackIdFromMetadata } = require('./spotify');
const { findFile, moveFile } = require('./fileUtils');

async function fetchLyrics(trackId, sessionToken) {
    return new Promise(async (resolve, reject) => {
        let lyricsFilePath;
        const rootFilePath = __dirname.replace("/src", "");
        const tracksStagingDirectory = rootFilePath + "/tracks/staging";
        const lyricsDirectory = rootFilePath + "/lyrics";

        if (await cachedLyricsExists(trackId)) {
            console.log(`INFO: Requested lyrics for track (trackId: ${trackId}) is already cached.`);
            lyricsFilePath = await getCachedLyricsPath(trackId);
            resolve(lyricsFilePath);
        
        } else if (await findFile(lyricsDirectory, `${trackId}.lrc`)) { // see if the file is already in the lyrics directory
            console.log("INFO: Lyrics file has already been downloaded. Updating cache log.");
            const lyricsFilePath = `${lyricsDirectory}/${trackId}.lrc`;
            await addLyrics2TrackCache(trackId, lyricsFilePath);
            resolve(lyricsFilePath);
            
        } else if (await findFile(tracksStagingDirectory, `${trackId}.lrc`)) { // check the staging directory in case spotdl was able to fetch lyrics along with the track file
            console.log("INFO: Lyrics file has already been downloaded via track downloader. Moving to lyrics directory.");
            const sourceFilePath = `${tracksStagingDirectory}/${trackId}.lrc`;
            const targetFilePath = `${lyricsDirectory}/${trackId}.lrc`;
            
            await moveFile(sourceFilePath, targetFilePath);
            await addLyrics2TrackCache(trackId, targetFilePath);
            resolve(targetFilePath);

        } else { // try to fetch lyrics with syncedlyrics
            const webToken = await getSpotifyWebToken(sessionToken);
            const trackMetadata = await fetchSpotifyMetadata(trackId, webToken);

            downloadLyrics(trackMetadata)
            .then( async (lyricsFilePath) => {
                await addLyrics2TrackCache(trackId, lyricsFilePath);
                resolve(lyricsFilePath);
            }).catch((error) => {
                reject(error);
            })
        }
    })
}

async function downloadLyrics(trackMetadata) {
    return new Promise(async (resolve, reject) => {
        const trackId = getTrackIdFromMetadata(trackMetadata);
        const artist = getArtistsFromMetadata(trackMetadata);
        const trackName = getTrackNameFromMetadata(trackMetadata);
        
        const searchTerm = `${artist} ${trackName}`;
        console.log('Downloading lyrics. Search term:', searchTerm);

        const rootFilePath = __dirname.replace("/src", "");
        const targetDirectory = `${rootFilePath}/lyrics`;
        const targetFilePath = `${targetDirectory}/${trackId}.lrc`;

        const cmd = `docker run --rm -v ${targetDirectory}:/app/lyrics syncedlyrics "${searchTerm}" -p lrclib musixmatch --synced-only --output "/app/lyrics/${trackId}.lrc"`;
        console.log("COMMAND: ", cmd);
        exec(cmd,
        async (error, stdout) => {
            if (error) {
                reject(`Failed to download lyrics: ERROR: ${error}`);
                return;
            }

            const fileFound = await findFile(targetDirectory, `${trackId}.lrc`);
            if (fileFound) {
                resolve(targetFilePath);
            } else {
                reject("Lyrics not found");
            }
        });
    })
}

module.exports = { fetchLyrics }