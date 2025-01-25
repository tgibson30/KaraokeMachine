import { DEBUG_MODE, DEFAULT_VOLUME } from "../../shared/settings.js";
import { asyncDelay } from "./utils.js";

export class SpotifyPlayer {
    constructor(webToken) {
        this.webToken = webToken;
        this.ready = false;
        this.deviceId = "";
        this.lastFetch = 0;
        this.fetchCooldown = 200;
        this.canAdjustVolume = true;

        this.player = new Spotify.Player({
            name: 'Karaoke Machine',
            getOAuthToken: cb => { cb(this.webToken); },
            volume: DEFAULT_VOLUME/100
          });
    
          this.player.addListener('ready', ({ device_id }) => {
            if (DEBUG_MODE) console.log("Spotify web player is ready. Device ID: " + device_id);
            this.deviceId = device_id;
            this.changeDevice()
          });
    
          this.player.connect();
    }

    async changeDevice() {
        const res = await fetch (`https://api.spotify.com/v1/me/player`, {
            method: "PUT",
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.webToken}`
            },
            body: JSON.stringify({
                device_ids: [this.deviceId],
                play: false
            })
        })
        if (res.status === 204) {
            if (DEBUG_MODE) console.log('Device transfer successful');
            this.ready = true;
            SPOTIFY_PLAYER_READY = true;
        }
    }

    async updatePlayerStatus() {
        const currentTimestamp = Date.now();
        if (!this.ready || ((currentTimestamp-this.lastFetch) < this.fetchCooldown)) return

        if (DEBUG_MODE) console.log("Fetching Spotify player status...");
        const res = await fetch ("https://api.spotify.com/v1/me/player", {
            method: "GET",
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.webToken}`,
            }
        })
        if (res.status === 200) {
            if (DEBUG_MODE) console.log("Spotify player status updated!");
            this.playerStatus = await res.json();
        } else {
            if (DEBUG_MODE) console.log("Unable to update player status.");
        }
        this.lastFetch = Date.now();
    }

    async playTrack(trackId, params) {
        const currentTimestamp = Date.now();
        if ((currentTimestamp-this.lastFetch) < this.fetchCooldown) return
        const pos = params?.pos?params.pos:0;

        if (DEBUG_MODE) console.log("Requesting playback for track ID: " + trackId + "...");
        const formattedTrackId = `spotify:track:${trackId}`
    
        const res = await fetch (`https://api.spotify.com/v1/me/player/play`, {
            method: "PUT",
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.webToken}`
            },
            body: JSON.stringify({
                device_id: this.deviceId,
                uris: [formattedTrackId],
                position_ms: pos
            })
        })
        if (res.status === 204) {
            if (DEBUG_MODE) console.log("Playback started. Track ID: " + trackId);
            await asyncDelay(500);
            await this.updatePlayerStatus();
        } else if (DEBUG_MODE) console.log("Unable to fullful track request. Track ID: " + trackId);
        this.lastFetch = Date.now();
    }

    async setVolume(volume) {
        const currentTimestamp = Date.now();
        if ((currentTimestamp-this.lastFetch) < this.fetchCooldown) return
        this.canAdjustVolume = false;

        if (volume <= 1) volume = volume*100;
        if (volume < 0) volume = 0;
        if (volume > 100) volume = 100;
        volume = Math.floor(volume);

        if (DEBUG_MODE) console.log(`Setting volume to ${volume}`);

        const res = await fetch (`https://api.spotify.com/v1/me/player/volume?volume_percent=${volume}`, {
            method: "PUT",
            headers: {
                'Authorization': `Bearer ${this.webToken}`
            }
        })
        if (res.status !== 204) {
            const resp = await res.json();
            if (DEBUG_MODE) console.log('SpotifyPlayer: There was an error setting the volume on track:', resp);
        }
        this.canAdjustVolume = true;
        this.lastFetch = Date.now();
    }

    async getVolume() {
        await this.updatePlayerStatus();
        return this.playerStatus?.device.volume_percent;
    }

    async pause() {
        const currentTimestamp = Date.now();
        if ((currentTimestamp-this.lastFetch) < this.fetchCooldown) return

        const res = await fetch (`https://api.spotify.com/v1/me/player/pause`, {
            method: "PUT",
            headers: {
                'Authorization': `Bearer ${this.webToken}`
            }
        })
        if (res.status !== 200 && res.status !== 204) {
            if (DEBUG_MODE) console.log('SpotifyPlayer: There was an error pausing track: Response status ' + res.status);
        }
        this.lastFetch = Date.now();
    }

    async isPlaying() {
        await this.updatePlayerStatus();
        return this.playerStatus?.is_playing;
    }

    isReady() {
        return this.ready;
    }
}

export async function getTrackInfo(trackId) {
    const res = await fetch (`https://api.spotify.com/v1/tracks/${trackId}`, {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${SPOTIFY_WEB_TOKEN}`
        }
    })
    if (res.status === 200) {
        return await res.json();
    }
    return undefined;
}

export function getArtistsFromMetadata(trackMetadata, delimiter) {
    const delim = delimiter?delimiter:" "

    const artists = trackMetadata.artists.reduce((accumulator, curArtistObj) => {
        if (!accumulator) return curArtistObj.name;
        else return accumulator + delim + curArtistObj.name;
    }, "");
    return artists;
}