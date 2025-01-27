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
        this.targetVolume = params?.targetVolume?params.targetVolume:1;
        this.sourceAudioOut = false;
        this.transitionTime = params?.fadeTime?params.fadeTime:3000;
        this.pos = params?.pos?params.pos:0;
        this.complete = false;
        this.autoPlay = ((params?.autoPlay === true) || (params?.autoPlay === false))?params.autoPlay:true;
        this.playbackStarted = false;

        this.volumeDownRange_Spotify = 0;
        this.currentVolume_Spotify = 0;
        this.newTrackSet = false;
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

        //AUDIO_NOW_PLAYING = undefined;
        this.nowPlaying = AUDIO_NOW_PLAYING;
        if (targetAudioType === "FILE") {
            this.trackURL = `${BASE_URL}/tracks?id=${this.targetTrackId}`;
            this.targetAudioFilePlayer = new Audio(this.trackURL);
        }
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
        } else if (!this.complete) {
            if (this.targetType === "SILENCE") {
                if (DEBUG_MODE) console.log("Track fade complete! Audio has been silenced.");
                this.complete = true;

            } else if (this.targetType === "SPOTIFY") {
                if (this.autoPlay && !this.playbackStarted) {
                    if (!await SPOTIFY_PLAYER.isPlaying()) {
                        await asyncDelay(500);
                        SPOTIFY_PLAYER.playTrack(this.targetTrackId, {pos: this.pos});
                        AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                        this.nowPlaying = AUDIO_NOW_PLAYING;
                        this.newTrackSet = true;
                        this.playbackStarted = true;
                    }
                } else if (!this.autoPlay){
                    AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                    this.nowPlaying = AUDIO_NOW_PLAYING;
                    this.currentVolume_Spotify = this.targetVolume; // makes it so we don't run the next if statements in this block
                }
    
                if (this.currentVolume_Spotify < this.targetVolume && SPOTIFY_PLAYER.canAdjustVolume) {
                    this.currentVolume_Spotify = Math.min(this.currentVolume_Spotify + (2*this.targetVolume/this.transitionTime)*timedelta, this.targetVolume);
                    SPOTIFY_PLAYER.setVolume(this.currentVolume_Spotify);
                }

                if (this.currentVolume_Spotify === this.targetVolume) {
                    if (DEBUG_MODE) console.log("Track transition complete! Now playing track ID: " + this.targetTrackId);
                    this.complete = true;
                }

            } else if (this.targetType === "FILE") {
                if (this.autoPlay) {
                    AUDIO_PLAYER = this.targetAudioFilePlayer;
                    AUDIO_PLAYER.volume = 0;
                    AUDIO_PLAYER.currentTime = this.pos/1000;
                    AUDIO_PLAYER.play();
                    AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                    this.nowPlaying = AUDIO_NOW_PLAYING;
                    this.newTrackSet = true;
                    this.playbackStarted = true;
                } else {
                    AUDIO_PLAYER = this.targetAudioFilePlayer;
                    AUDIO_PLAYER.volume = this.targetVolume;
                    this.currentVolume_File = this.targetVolume;
                    AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                    this.nowPlaying = AUDIO_NOW_PLAYING;  
                    this.newTrackSet = true;
                    this.playbackStarted = true;   
                }
    
                if (this.currentVolume_File < this.targetVolume) {
                    this.currentVolume_File = Math.min(this.currentVolume_File + (2*this.targetVolume/this.transitionTime)*timedelta, this.targetVolume);
                    AUDIO_PLAYER.volume = this.currentVolume_File;
                }

                if (this.currentVolume_File === this.targetVolume) {
                    if (DEBUG_MODE) console.log("Track transition complete! Now playing track ID: " + this.targetTrackId);
                    this.complete = true;
                }
            }
        }
    }

    async playAudio() {
        if (this.targetType === "FILE") {
            if (!this.newTrackSet) {
                AUDIO_PLAYER = this.targetAudioFilePlayer;
                AUDIO_PLAYER.volume = this.targetVolume;
                AUDIO_PLAYER.currentTime = this.pos/1000;
                AUDIO_PLAYER.play();
                this.currentVolume_File = this.targetVolume;
                AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                this.nowPlaying = AUDIO_NOW_PLAYING;   
                this.newTrackSet = true;
                this.playbackStarted = true; 
            } else {
                AUDIO_PLAYER.play();
                this.playbackStarted = true; 
            }
        } else if (this.targetType === "SPOTIFY") {
            if (!this.newTrackSet) {
                SPOTIFY_PLAYER.playTrack(this.targetTrackId, {pos: this.pos});
                await asyncDelay(200);
                SPOTIFY_PLAYER.setVolume(this.targetVolume);
                this.currentVolume_Spotify = this.targetVolume;
                AUDIO_NOW_PLAYING = await getTrackInfo(this.targetTrackId);
                this.nowPlaying = AUDIO_NOW_PLAYING;
                this.newTrackSet = true;
                this.playbackStarted = true; 
            } else {
                //TODO: implement spotify play api
            }
        }
    }

    async pauseAudio() {
        if (this.targetType === "FILE") AUDIO_PLAYER.pause();
        else if (this.targetType === "SPOTIFY") {
            await asyncDelay(500);
            SPOTIFY_PLAYER.pause();
        }
    }

    async trackComplete() {
        if (this.targetType === "SPOTIFY") {
            // TODO: implement check player status
            return false;
        } else if (this.targetType === "FILE") {
            return AUDIO_PLAYER.currentTime >= AUDIO_PLAYER.duration;
        }
    }

    async getPlaybackTimeMillis() {
        if (this.targetType === "SPOTIFY") {
            // TODO: implement check player status
            return false;
        } else if (this.targetType === "FILE") {
            return AUDIO_PLAYER.currentTime * 1000;
        }
    }

    async isPlaying() {
        if (this.targetType === "SPOTIFY") {
            return await SPOTIFY_PLAYER.isPlaying();
        } else if (this.targetType === "FILE") {
            return !AUDIO_PLAYER.paused;
        }
    }
}