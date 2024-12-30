import { BASE_URL, DEBUG_MODE } from "../../shared/settings.js";
import { getTrackInfo } from "./SpotifyPlayer.js";
import { asyncDelay } from "./utils.js";

/* assumptions:
    -- user interaction has been set in the browser
    -- the source and destination audio types have been initalized with a player object (cannot be undefined)
*/
export class AudioFader {
    constructor(targetAudioType, targetTrackId, params) {
        this.targetType = targetAudioType;
        this.targetTrackId = targetTrackId;
        if (targetAudioType === "FILE") {
            this.trackURL = `${BASE_URL}/tracks?id=${this.targetTrackId}`;
            this.targetAudioPlayer = new Audio(this.trackURL);
        }
        this.targetVolume = params?.targetVolume?params.targetVolume:1;
        this.sourceAudioOut = false;
        this.transitionTime = params?.fadeTime?params.fadeTime:3000;
        this.pos = params?.pos?params.pos:0;
        this.complete = false;
        this.autoPlayPending = true;

        this.volumeDownRange_Spotify = 0;
        this.currentVolume_Spotify = 0;
        SPOTIFY_PLAYER.getVolume().then(volume => {
            this.currentVolume_Spotify = volume;
            this.volumeDownRange_Spotify = volume;
            this.ready = true;
        });


        this.volumeDownRange_File = 0;
        this.currentVolume_File = 0;
        if (AUDIO_PLAYER) {
            this.currentVolume_File = AUDIO_PLAYER.volume;
            this.volumeDownRange_File = AUDIO_PLAYER.volume;
        }

        AUDIO_NOW_PLAYING = undefined;
    }

    async update(timedelta) {
        if (!this.ready || !USER_INTERACTION_SET) return; // wait to hear back from Spotify or if the brower interaction is not set

        if (!this.sourceAudioOut) {
            if (this.currentVolume_Spotify > 0) {
                this.currentVolume_Spotify = Math.max(this.currentVolume_Spotify - (2*this.volumeDownRange_Spotify/this.transitionTime)*timedelta, 0);
                await SPOTIFY_PLAYER.setVolume(this.currentVolume_Spotify);
            }

            if (this.currentVolume_File > 0) {
                this.currentVolume_File = Math.max(this.currentVolume_File - (2*this.volumeDownRange_File/this.transitionTime)*timedelta, 0);
                if (AUDIO_PLAYER) AUDIO_PLAYER.volume = this.currentVolume_File;
            }

            if (this.currentVolume_Spotify === 0 && this.currentVolume_File === 0) {
                if (AUDIO_PLAYER) if (!AUDIO_PLAYER.paused) AUDIO_PLAYER.pause();
                if (await SPOTIFY_PLAYER.isPlaying()) {
                    await asyncDelay(500);
                    SPOTIFY_PLAYER.pause();
                }
                this.sourceAudioOut = true;
            }
        } else {
            if (this.targetType === "SILENCE") {
                if (DEBUG_MODE) console.log("Track fade complete! Audio has been silenced.");
                this.complete = true;

            } else if (this.targetType === "SPOTIFY") {
                if (this.autoPlayPending && !await SPOTIFY_PLAYER.isPlaying()) {
                    await asyncDelay(500);
                    SPOTIFY_PLAYER.playTrack(this.targetTrackId, {pos: this.pos});
                    AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                    this.autoPlayPending = false;
                }
    
                if (this.currentVolume_Spotify < this.targetVolume && SPOTIFY_PLAYER.canAdjustVolume) {
                    this.currentVolume_Spotify = Math.min(this.currentVolume_Spotify + (2*this.targetVolume/this.transitionTime)*timedelta, this.targetVolume);
                    SPOTIFY_PLAYER.setVolume(this.currentVolume_Spotify);
                }

                if (this.currentVolume_Spotify === this.targetVolume) {
                    if (DEBUG_MODE) console.log("Track fade complete! Now playing track ID: " + this.targetTrackId);
                    this.complete = true;
                }

            } else if (this.targetType === "FILE") {
                if (this.autoPlayPending) {
                    AUDIO_PLAYER = this.targetAudioPlayer;
                    AUDIO_PLAYER.volume = 0;
                    AUDIO_PLAYER.play();
                    AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                    this.autoPlayPending = false;
                }
    
                if (this.currentVolume_File < this.targetVolume) {
                    this.currentVolume_File = Math.min(this.currentVolume_File + (2*this.targetVolume/this.transitionTime)*timedelta, this.targetVolume);
                    AUDIO_PLAYER.volume = this.currentVolume_File;
                }

                if (this.currentVolume_File === this.targetVolume) {
                    if (DEBUG_MODE) console.log("Track fade complete! Now playing track ID: " + this.targetTrackId);
                    this.complete = true;
                }
            }
        }
    }

    async pauseAudio() {
        AUDIO_PLAYER.pause();
        await asyncDelay(500);
        SPOTIFY_PLAYER.pause();
    }

    async trackComplete() {
        if (this.targetType === "SPOTIFY") {
            // TODO: implement check player status
            return false;
        } else if (this.targetType === "FILE") {
            return this.targetAudioPlayer?.currentTime >= this.targetAudioPlayer.duration;
        }
    }

    async getPlaybackTimeMillis() {
        if (this.targetType === "SPOTIFY") {
            // TODO: implement check player status
            return false;
        } else if (this.targetType === "FILE") {
            return this.targetAudioPlayer?.currentTime * 1000;
        }
    }
}