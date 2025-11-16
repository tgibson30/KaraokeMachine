import { DEBUG_MODE } from "../../shared/settings.js";

const origin = document.location.origin;

export class AudioManager {
    constructor() {
        this.targetTrackId = undefined;
        this.targetSource = undefined;
        this.targetVolume = 0;
        this.fadeTime = 0;//3000;
        this.startPos = undefined;
        this.autoPlay = undefined;
        
        this.source = undefined;
        this.player = undefined;
        this.playing = false;
        this.volume = 0;
        this.volumeRange = 0;
        this.playbackStarted = false;
        this.currentAudioOut = false;
        this.transitionComplete = false;
        this.nowPlaying = undefined;
        this.ready = false;
        this.lastUpdate = 0;

        WEB_PLAYER.isPlaying().then(isPlaying => {
            if (isPlaying) WEB_PLAYER.pause();
        });

        if (DEBUG_MODE) console.log("Audio manager instantiated");
    }

    async setTrack(trackId, source, params) {
        if (DEBUG_MODE) console.log(`New track set! Target: trackId '${trackId}' source '${source}'`);
        this.targetTrackId = trackId;
        this.targetVolume = params?.targetVolume?params.targetVolume:1;
        this.startPos = params?.startPos?params.startPos:0;
        this.fadeTime = params?.fadeTime?params.fadeTime:3000;
        this.autoPlay = ((params?.autoPlay === true) || (params?.autoPlay === false))?params.autoPlay:true;

        this.targetSource = source?source.toUpperCase():undefined;
        if (this.targetSource === undefined) this.targetVolume = 0;
        this.volumeRange = this.volume;
        this.currentAudioOut = false;
        this.targetAudioSet = false;
        this.transitionComplete = false;
        this.ready = false;
    }

    async update(timedelta) {
        return new Promise(async (resolve, reject) => {
            if (!USER_INTERACTION_SET) {
                resolve();
                return;
            };

            if (!this.transitionComplete) {
                if (!this.currentAudioOut) {
                    this.volume = Math.max(this.volume - (2*this.volumeRange/this.fadeTime)*timedelta, 0);

                    if (this.source === "LOCAL") {
                        this.player.volume = this.volume;
                        if (this.volume <= 0) {
                            this.player.pause();
                            this.playing = false;
                            this.currentAudioOut = true;
                            this.source = this.targetSource;
                        }
                        resolve();

                    } else if (this.source === "WEB_PLAYER") {
                        this.player.setVolume(this.volume)
                        .then(() => {
                            if (this.volume <= 0) {
                                this.player.pause()
                                .then(() => {
                                    this.playing = false;
                                    this.currentAudioOut = true;
                                    this.source = this.targetSource;
                                    resolve();
                                });
                            } else {
                                resolve();
                            }
                        });

                    } else {
                        if (DEBUG_MODE) console.log("Currently playing audio silenced");
                        this.playing = false;
                        this.currentAudioOut = true;
                        this.source = this.targetSource;
                        resolve();
                    }
                } else {
                    // switch player to the new audio source
                    if (!this.targetAudioSet) {
                        if (this.targetSource === "LOCAL") {
                            const trackURL = `${origin}/karaokemachine/tracks?id=${this.targetTrackId}`;
                            this.player = new Audio(trackURL);
                            this.source = "LOCAL";
                        } else if (this.targetSource === "WEB_PLAYER") {
                            this.player = WEB_PLAYER;
                            this.source = "WEB_PLAYER";
                        }

                        if (this.autoPlay) {
                            if (this.source === "LOCAL") {
                                this.player.currentTime = this.startPos/1000;
                                this.player.play();
                                this.playing = true;
                                resolve();
                            } else if (this.source === "WEB_PLAYER") {
                                this.player.playTrack(this.targetTrackId, {pos: this.startPos})
                                .then(() => {
                                    this.playing = true;
                                    resolve();
                                }).catch( err => {
                                    console.error("Unable to play track", err);
                                });
                            }
                            if (DEBUG_MODE) console.log("Playing track ID: " + this.targetTrackId);
                        } else {
                            resolve();
                        }

                        this.targetAudioSet = true;
                        this.ready = true;
                    }

                    // raise volume to target volume
                    if (this.playing) {
                        this.volume = Math.min(this.volume + (2*this.targetVolume/this.fadeTime)*timedelta, this.targetVolume);
                        if (this.source === "LOCAL") {
                            this.player.volume = this.volume;
                            resolve();
                        } else if (this.source === "WEB_PLAYER") {
                            this.player.setVolume(this.volume)
                            .then(() => {
                                resolve();
                            });
                        }

                        if (this.volume >= this.targetVolume) {
                            this.transitionComplete = true;
                            if (DEBUG_MODE) console.log("Track transition complete");
                        }

                    } else if (!this.source || this.source === "SILENCE") {
                        this.source = undefined;
                        this.transitionComplete = true;
                        resolve();
                        if (DEBUG_MODE) console.log("Audio silenced");
                        
                    } else {
                        resolve();
                    }
                }
            } else {
                resolve();
            }
        })
    }



    async play(params) {
        const fadeIn = ((params?.fadeIn === true) || (params?.fadeIn === false))?params.fadeIn:false;
        if (!fadeIn) {
            this.volume = this.targetVolume;
            this.transitionComplete = true;
        }

        if (this.source === "LOCAL") {
            this.player.currentTime = this.startPos/1000;
            if (!fadeIn) this.player.volume = this.volume;
            this.player.play();
            this.playing = true;
        } else if (this.source === "WEB_PLAYER") {
            this.player.playTrack(this.targetTrackId, {pos: this.startPos})
            .then(() => {
                if (!fadeIn) this.player.setVolume(this.volume);
                this.playing = true;
            }).catch( err => {
                console.log("Unable to play track", err)
            });
        }
        if (DEBUG_MODE) console.log("Playing track ID: " + this.targetTrackId);
    }

    async pause() {
        this.player.pause();
        this.playing = false;
    }

    async getPlaybackTimeMillis() {
        return new Promise(async (resolve) => {
            if (this.source === "WEB_PLAYER") resolve(await this.player.getPlaybackTimeMillis());
            else if (this.source === "LOCAL") resolve(this.player.currentTime * 1000);
            else resolve();
        })
    }

    async trackComplete() {
        return new Promise(async (resolve) => {
            if (this.source === "WEB_PLAYER") {
                resolve(await this.player.isPlaying());
                return false;
            } else if (this.source === "LOCAL") {
                resolve(this.player.currentTime >= this.player.duration);
            } else {
                resolve(true);
            }
        })
    }

    async isPlaying() {
        return this.playing;
    }
}