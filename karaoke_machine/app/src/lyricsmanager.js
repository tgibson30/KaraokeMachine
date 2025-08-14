const Docker = require('dockerode');
const { getSpotifyWebToken, cachedLyricsExists, markTrackLyricsReady } = require('./SQL');
const { fetchSpotifyMetadata, getArtistsFromMetadata, getTrackNameFromMetadata, getTrackIdFromMetadata } = require('./Spotify.js');
const { findFile, moveFile, deleteFile } = require('./fileUtils');
const { sendOpenAIRequest } = require('./OpenAI');

const tracksStagingDirectory = '/app/tracks/staging';
const localLyricsDirectory = '/app/lyrics';
const globalLyricsDirectory = `${process.env.GLOBAL_ROOT_DIRECTORY}/lyrics`;

const docker = new Docker();
const dockerImage = 'syncedlyrics';
const dockerFileName = 'syncedlyrics.Dockerfile'
const dockerConfig = {
        WorkingDir: localLyricsDirectory,
        HostConfig: {
          Binds: [`${globalLyricsDirectory}:${localLyricsDirectory}`],
          Privileged: true
        }
    };

async function buildDockerImage() {
    const images = await docker.listImages();
    const imageExists = images.some(image => image.RepoTags.some(tag => tag.includes(dockerImage)));
    if (!imageExists) {
        console.log(`Building Docker image '${dockerImage}'...`);
        docker.buildImage({
            context: '/app/src',
            src: [dockerFileName]
        }, {
            dockerfile: dockerFileName,
            t: dockerImage+':latest',
        }, (err, response) => {
            if (err) {
                console.error(`Could not build image '${dockerImage}':`, err);
            } else {
                console.log(`'${dockerImage}'image built!`);
            }
        });
    } else {
        console.log(`Docker image '${dockerImage}' already built!`);
    }
}

async function fetchLyrics(trackId, sessionToken) {
    return new Promise(async (resolve, reject) => {
        let lyricsFilePath;

        if (await cachedLyricsExists(trackId)) {
            console.log(`INFO: Requested lyrics for track (trackId: ${trackId}) is already cached.`);
            lyricsFilePath = await getCachedLyricsPath(trackId);
            resolve(lyricsFilePath);
        
        } else if (await findFile(localLyricsDirectory, `${trackId}.lrc`)) { // see if the file is already in the lyrics directory
            console.log("INFO: Lyrics file has already been downloaded. Updating cache log.");
            const lyricsFilePath = `${localLyricsDirectory}/${trackId}.lrc`;
            await markTrackLyricsReady(trackId);
            resolve(lyricsFilePath);
            
        } else {
            const webToken = await getSpotifyWebToken(sessionToken);
            const trackMetadata = await fetchSpotifyMetadata(trackId, webToken);
            const sourceFilePath = `${tracksStagingDirectory}/${trackId}.lrc`;
            const targetFilePath = `${localLyricsDirectory}/${trackId}.lrc`;
            
            let lyricsScore = 0;
            const passingScore = 80;
            
            if (await findFile(tracksStagingDirectory, `${trackId}.lrc`)) { // check the staging directory in case spotdl was able to fetch lyrics along with the track file
                console.log("INFO: Lyrics file has already been downloaded via track downloader. Validating lyrics...");
                
                try {
                    lyricsScore = await validateLyrics(trackMetadata, sourceFilePath);
                } catch (error) {
                    reject(`ERROR: Unable to validate lyrics for track (trackId: ${trackId})`, error);
                }
            }

            console.log("Valdiation score:", lyricsScore?.score, "Result:", (lyricsScore?.score >= passingScore)?"PASS":"FAIL", "Explanation:", lyricsScore?.explanation);
            if (lyricsScore?.score >= passingScore) {
                await moveFile(sourceFilePath, targetFilePath);
                await markTrackLyricsReady(trackId);
                resolve(targetFilePath);
            
            } else { // try to fetch lyrics with syncedlyrics if lyrics from spotdl wasn't found or don't match
                deleteFile(sourceFilePath);

                console.log("Performing failover lyrics fetch...");
                downloadLyrics(trackMetadata)
                .then( async (lyricsFilePath) => {
                    console.log("Validating lyrics...")
                    try {
                        lyricsScore = await validateLyrics(trackMetadata, lyricsFilePath);
                    } catch (error) {
                        reject(`ERROR: Unable to validate lyrics for track (trackId: ${trackId})`, error);
                    }

                    console.log("Valdiation score:", lyricsScore?.score, "Result:", (lyricsScore?.score >= passingScore)?"PASS":"FAIL", "Explanation:", lyricsScore?.explanation);
                    if (lyricsScore?.score >= passingScore) {
                        await markTrackLyricsReady(trackId);
                        resolve(lyricsFilePath);
                    } else {
                        deleteFile(lyricsFilePath);
                        reject(`ERROR: Unable find matching lyrics for track (trackId:${trackId})`);
                    }
                
                }).catch((error) => {
                    reject(error);
                })
            }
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

        const targetDirectory = `/app/lyrics`;
        const targetFilePath = `${targetDirectory}/${trackId}.lrc`;

        const cmd = [
            `"${searchTerm}"`,
            '-p', 'lrclib', 'musixmatch',
            '--synced-only',
            '--output', `/app/lyrics/${trackId}.lrc`
        ];
        
        console.log('Running docker command:',cmd);
        docker.run(dockerImage, cmd, process.stdout, dockerConfig,
            async (err, data, container) => {
                if (err) {
                    reject(`Failed to download lyrics: ${err}`);
                }

                const fileFound = await findFile(targetDirectory, `${trackId}.lrc`);
                if (fileFound) {
                    resolve(targetFilePath);
                } else {
                    reject('Lyrics not found');
                }

                container.remove();
            })
    })
}

async function validateLyrics(trackMetadata, filePath) {
    const trackName = getTrackNameFromMetadata(trackMetadata);
    const artist = getArtistsFromMetadata(trackMetadata);

    const lyrics = await getLyrics(filePath);

    const prompt = await generateLyricsValidationPrompt(trackName, artist, lyrics);
    const results = await sendOpenAIRequest(prompt);

    const jsonResult = JSON.parse(results.replace('```json', '').replace('```', ''));

    //return jsonResult?.score;
    return jsonResult;

}

async function getLyrics(filePath) {
    const fs = require('node:fs/promises');
    try {
        return await fs.readFile(filePath, { encoding: 'utf8' });
      } catch (err) {
        console.log("ERROR:", err);
      }
}

async function generateLyricsValidationPrompt(trackName, artist, lyrics) {
    return `
    ************** INSTRUCTIONS ******************
    You are a helpful assistant designed to evaluate the accuracy of lyrics.
    You will be provided a song title and the artist (or artists). You will also be provided the lyrics that I think belong to that song.
    
    TASK: Evaluate the accuracy of the provided lyrics to the official lyrics as publicly available on the internet. Calculate an accuracy score ranging from 0 to 100 where 0 means the provided lyrics are completely different from the official lyrics, and 100 means the provided lyrics are a perfect match.

    *** FACTORS TO CONSIDER IN THE EVALUATION ***
    - Missing lyrics should count against the overall score.
    - If there are NO timestamps of the format [**:**.**] present in the file, the final score should ALWAYS be 0. No exceptions.
    - The lyrics should be timestamped correctly. Obviously incorrect timestamps should count against the overall score for each instance.

    *************** IMPORTANT *******************
    - Return only a JSON object** with the following two properties:
    -- "score": an integer ranging from 0 to 100 indicating how closely the provided lyrics match the offical lyrics - This JSON property must always be present.
    -- "explanation": a short explanation for why you gave the lyrics the score you did - This JSON property must always be present.
    - Do not include any additional text or explanations outside the JSON object.

    ***************** INPUT *********************
    SONG: ${trackName}
    ARTIST: ${artist}
    LYRICS:
    ${lyrics}
    `

    // return `
    // You are a helpful assistant designed to validate the accuracy of lyrics.
    // You will also be provided a song title and the artist (or artists). You will also be provided the lyrics that I think belong to that song.
    
    // Your task is to evaluate the accuracy of the provided lyrics to the official lyrics as publicly available on the internet.
    
    // In your response, provide an accuracy score where 0 means the provided lyrics are completely different from the official lyrics, and 100 means the provided lyrics are a perfect match.
    
    // Also, explain why you gave the score you did.

    // SONG: ${trackName}
    // ARTIST: ${artist}
    // LYRICS:
    // ${lyrics}
    // `

    // return `
    // You are a helpful assistant designed to evaluate the accuracy of lyrics.
    // You will be provided a song title and the artist (or artists). You will also be provided the lyrics that I think belong to that song.
    
    // Your task is to evaluate the accuracy of the provided lyrics to the official lyrics as publicly available on the internet.
    
    // Calculate an accuracy score ranging from 0 to 100 where 0 means the provided lyrics are completely different from the official lyrics, and 100 means the provided lyrics are a perfect match.

    // Missing lyrics should count against the overall score.

    // **Return only a JSON object** with the following one property:

    // - "score": an integer ranging from 0 to 100 indicating how closely the provided lyrics match the offical lyrics.

    // This JSON property must always be present.

    // Do not include any additional text or explanations outside the JSON object.

    // SONG: ${trackName}
    // ARTIST: ${artist}
    // LYRICS: ${lyrics}
    // `
}

async function getCachedLyricsPath(trackId) {
    return `${localLyricsDirectory}/${trackId}.lrc`;
}

async function getStagingLyricsPath(trackId) {
    return `${tracksStagingDirectory}/${trackId}.lrc`;
}

module.exports = { fetchLyrics, getCachedLyricsPath, getStagingLyricsPath }

buildDockerImage();