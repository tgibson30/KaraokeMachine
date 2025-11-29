import Dockerode from 'dockerode'
import fs from 'fs-extra'
import config from './config.json' with { type: "json" };

const docker = new Dockerode();
const localStagingDirectory = "/app/staging";
const globalStagingDirectory = `${process.env.GLOBAL_ROOT_DIRECTORY}/staging`;

const trackDownloaderImage = 'spotdl/spotify-downloader:latest';
const trackDownloaderDockerFileName = 'spotdl.Dockerfile';
const trackDownloaderConfig = {
    WorkingDir: localStagingDirectory,
    HostConfig: {
        Binds: [`${globalStagingDirectory}:${localStagingDirectory}`],
        Privileged: true,
        AutoRemove: true
    }
};

const trackSplitterImage = 'beveradb/audio-separator:gpu';
const audioSeparatorConfig = {
    HostConfig: {
        Binds: [`${globalStagingDirectory}:${localStagingDirectory}`],
        Privileged: true,
        AutoRemove: true,
        DeviceRequests: [
            {
                Count: -1,
                Driver: "nvidia",
                Capabilities: [["gpu"]],
            },
        ]
    }
};

const lyricsDownloaderImage = 'syncedlyrics:latest';
const lyricsDownloaderDockerFileName = 'syncedlyrics.Dockerfile'
const lyricsDownloaderConfig = {
    WorkingDir: localStagingDirectory,
    HostConfig: {
        Binds: [`${globalStagingDirectory}:${localStagingDirectory}`],
        Privileged: true,
        AutoRemove: true
    }
};

export async function buildDockerImages() {
    return new Promise(async (resolve, reject) => {
        const images = await docker.listImages();
        try {
            const trackDownloaderImageExists = images.some(image => image.RepoTags.some(tag => tag.includes(trackDownloaderImage)));
            if (!trackDownloaderImageExists) {
                console.log(`Building Docker image ${trackDownloaderImage}...`);
                let stream = await docker.buildImage({
                    context: '/app/src',
                    src: [trackDownloaderDockerFileName]
                    }, {
                        dockerfile: trackDownloaderDockerFileName,
                        t: trackDownloaderImage
                    });
                    await new Promise((resolve, reject) => {
                        docker.modem.followProgress(stream, onFinished);
                        function onFinished(err) {
                            if (err) {
                                reject(`Error pulling image: ${trackDownloaderImage} ${err}`);
                            } else {
                                console.log(`${trackDownloaderImage} image pulled successfully.`);
                                resolve();
                            }
                        }
                    });
            } else {
                console.log(`${trackDownloaderImage} image already exists. Nothing to do.`);
            }

            const trackSplitterImageExists = images.some(image => image.RepoTags.some(tag => tag.includes(trackSplitterImage)));
            if (!trackSplitterImageExists) {
                console.log(`Building Docker image ${trackSplitterImage}...`);
                docker.pull(trackSplitterImage, async (err, stream) => {
                    if (err) {
                        reject(`Error pulling image: ${trackSplitterImage} ${err}`);
                        return;
                    }
                    await new Promise((resolve, reject) => {
                        docker.modem.followProgress(stream, onFinished);
                        function onFinished(err) {
                            if (err) {
                                reject(`Error pulling image: ${trackSplitterImage} ${err}`);
                            } else {
                                console.log(`${trackSplitterImage} image pulled successfully.`);
                                resolve();
                            }
                        }
                    })
                });
            } else {
                console.log(`${trackSplitterImage} image already exists. Nothing to do.`);
            }

            const lyricsDownloaderImageExists = images.some(image => image.RepoTags.some(tag => tag.includes(lyricsDownloaderImage)));
            if (!lyricsDownloaderImageExists) {
                console.log(`Building Docker image ${lyricsDownloaderImage}...`);
                let stream = await docker.buildImage({
                    context: '/app/src',
                    src: [lyricsDownloaderDockerFileName]
                    }, {
                        dockerfile: lyricsDownloaderDockerFileName,
                        t: lyricsDownloaderImage
                    });
                    await new Promise((resolve, reject) => {
                        docker.modem.followProgress(stream, onFinished);
                        function onFinished(err) {
                            if (err) {
                                reject(`Error pulling image: ${lyricsDownloaderImage} ${err}`);
                            } else {
                                console.log(`${lyricsDownloaderImage} image pulled successfully.`);
                                resolve();
                            }
                        }
                    });
            } else {
                console.log(`${lyricsDownloaderImage} image already exists. Nothing to do.`);
            }
            resolve() // if we get here, no issues building the images
        } catch (err) {
            reject(err)
        }    
    })
}

export async function downloadTrack(requestBatch) {
    return new Promise(async (resolve, reject) => {
        let validRequests = 0;
        const cmd = [];
        for (const track of requestBatch) {
            if (track.id) {
                cmd.push(`https://open.spotify.com/track/${track.id}`);
                validRequests++;
            } else {
                track.markFailed("Invalid track id.");
            }
        }
        if (validRequests <= 0) {
            resolve();
            return; // no need to continue if there are no valid track ids in the request batch
        }
        
        console.log('Downloading requested tracks...');
        cmd.push('--output','{track-id}','--generate-lrc')
        if (config.dev_mode) console.log('Running docker command:',cmd);

        try {
            docker.run(trackDownloaderImage, cmd, process.stdout, trackDownloaderConfig, onFinished)
            async function onFinished(err) {
                if (err) {
                    reject(`Error encountered while downloading tracks: ${err}`);
                    return;
                }
                for (const track of requestBatch) {
                    if (!track.id) {
                        continue;
                    }
                    const rawTrackPath = `${localStagingDirectory}/${track.id}.mp3`
                    if (await fs.pathExists(rawTrackPath)) {
                        track.rawTrackPath = rawTrackPath;
                    } else {
                        console.log(`Error downloading track ${track.id}. File was not found in expected directory.`);
                        track.markFailed('Error downloading track: File was not found in expected directory.');
                        continue;
                    }
                    const lyricsPath = `${localStagingDirectory}/${track.id}.lrc`
                    if (await fs.pathExists(lyricsPath)) {
                        track.lyricsPath = lyricsPath;
                    }
                    console.log(`Track ${track.id} successfully downloaded!`);
                }
                resolve();
            }
        } catch (err) {
            reject(`Error encountered while downloading track: ${err}`);
        }
    })
}

export async function downloadLyrics(track) {
    return new Promise(async (resolve, reject) => {
        if (!track?.id || !track?.name || !track?.artist) {
            reject("Invalid input. Track id, name, and artist expected.");
            return;
        }
        try {
            const searchTerm = `${track.artist} ${track.name}`;
            console.log(`Downloading lyrics for track ${track.id}. Search term:`, searchTerm);
            const cmd = [
                `"${searchTerm}"`,
                '-p', 'lrclib', 'musixmatch',
                '--synced-only',
                '--output', `${localStagingDirectory}/${track.id}.lrc`
            ];
            if (config.dev_mode) console.log('Running docker command:',cmd);
            docker.run(lyricsDownloaderImage, cmd, process.stdout, lyricsDownloaderConfig, onFinished)
            async function onFinished(err) {
                if (err) {
                    reject(err);
                } else {
                    if (await fs.pathExists(`${localStagingDirectory}/${track.id}.lrc`)) {
                        const lyricsFilePath = `${localStagingDirectory}/${track.id}.lrc`
                        console.log(`Lyrics for track ${track.id} successfully downloaded! ${lyricsFilePath}`);
                        track.lyricsPath = lyricsFilePath;
                        resolve();
                    } else {
                        reject(`File was not found in expected directory.`);
                    }
                }
            }
        } catch (err) {
            reject(err);
        }
    })
}

export async function splitAudio(track) {
    return new Promise(async (resolve, reject) => {
        try {
            console.log(`Starting audio separation for track ${track.id}...`);
            const cmd = ['audio-separator',
                track.rawTrackPath,
                '--output_dir', localStagingDirectory,
                '--custom_output_names', `{"Instrumental": "${track.id}_instrumental", "Vocals": "${track.id}_vocals"}`,
                '--output_format', 'MP3'
            ];
            if (config.dev_mode) console.log('Running docker command:',cmd);
            docker.run(trackSplitterImage, cmd, process.stdout, audioSeparatorConfig, onFinished);
            async function onFinished(err) {
                if (err) {
                    reject(err);
                } else {
                    const instrumentalExists = await fs.pathExists(`${localStagingDirectory}/${track.id}_instrumental.mp3`);
                    const vocalsExists = await fs.pathExists(`${localStagingDirectory}/${track.id}_vocals.mp3`);
                    if (instrumentalExists && vocalsExists) {
                        console.log(`Audio separation for track ${track.id} complete!`);
                        track.instrumentalPath = `${localStagingDirectory}/${track.id}_instrumental.mp3`;
                        track.vocalsPath = `${localStagingDirectory}/${track.id}_vocals.mp3`;
                        resolve();
                    } else {
                        reject(`Files were not found in expected directory.`);
                    }
                }
            }
        } catch (err) {
            console.log(`Error encountered while separating audio for track ${track.id}: ${err}`)
            reject(err);
        }
    })
}