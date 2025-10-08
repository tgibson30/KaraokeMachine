import config from "./client_config.json" with { type: 'json' };
import json_data from "./spotify_client_id.json" with { type: 'json' };
const spotifyAppClientId = json_data.spotify_client_id;

const origin = document.location.origin;

export async function authenticateSpotifyUser() {
    await redirectToAuthCodeFlow(spotifyAppClientId);
}

export async function getSpotifyWebToken() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");

    if (code) {
        const tokens = await getTokens(spotifyAppClientId, code);
        return tokens;
    }

    return "";
}

export async function redirectToAuthCodeFlow(clientId) {
    const verifier = generateCodeVerifier(128);
    const challenge = await generateCodeChallenge(verifier);

    localStorage.setItem("verifier", verifier);

    const params = new URLSearchParams();
    params.append("client_id", clientId);
    params.append("response_type", "code");
    params.append("redirect_uri", `${origin}/karaokemachine/callback`);
    params.append("scope", "user-read-private user-read-email streaming user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative");
    params.append("code_challenge_method", "S256");
    params.append("code_challenge", challenge);

    document.location = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

function generateCodeVerifier(length) {
    let text = '';
    let possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

    for (let i = 0; i < length; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}

async function generateCodeChallenge(codeVerifier) {
    const data = new TextEncoder().encode(codeVerifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode.apply(null, [...new Uint8Array(digest)]))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

export async function getTokens(clientId, code) {
    const verifier = localStorage.getItem("verifier");

    const params = new URLSearchParams();
    params.append("client_id", clientId);
    params.append("grant_type", "authorization_code");
    params.append("code", code);
    params.append("redirect_uri", `${origin}/karaokemachine/callback`);
    params.append("code_verifier", verifier);

    const result = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params
    });

    const tokens = await result.json();
    return tokens;
}

export async function getTrackInfo(trackId, webAuthToken) {
    const res = await fetch (`https://api.spotify.com/v1/tracks/${trackId}`, {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${webAuthToken}`
        }
    })
    if (res.status === 200) {
        return await res.json();
    }
    return undefined;
}

export async function queryTracks(searchText, webAuthToken) {
    const query = encodeURIComponent(searchText);

    const res = await fetch (`https://api.spotify.com/v1/search?q=${query}&type=track`, {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${webAuthToken}`
        }
    })
    if (res.status === 200) {
        const searchResults = await res.json();
        return searchResults.tracks.items;
    } else {
        const err = await res.json();
        if (config.dev_mode) console.log("There was an error searching for tracks", err);
        return [];
    }
}

export async function queryPlaylists(webAuthToken) {
    const userId = await getUserId(webAuthToken);

    const res = await fetch (`https://api.spotify.com/v1/users/${userId}/playlists`, {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${webAuthToken}`
        }
    })
    if (res.status === 200) {
        const userPlaylists = await res.json();
        return userPlaylists.items;
    } else {
        const err = await res.json();
        if (config.dev_mode) console.log("There was an error fetching user playlists", err);
        return [];
    }
}

export async function getUserId(webAuthToken) {
    const res = await fetch ('https://api.spotify.com/v1/me', {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${webAuthToken}`
        }
    })
    if (res.status === 200) {
        const userInfo = await res.json();
        return userInfo.id;
    } else {
        const err = await res.json();
        if (config.dev_mode) console.log("There was an error fetching user ID from Spotify", err);
        return [];
    }
}

export function getArtistsFromMetadata(trackMetadata, delimiter) {
    const delim = delimiter?delimiter:" "

    const artists = trackMetadata.artists.reduce((accumulator, curArtistObj) => {
        if (!accumulator) return curArtistObj.name;
        else return accumulator + delim + curArtistObj.name;
    }, "");
    return artists;
}

export function getTrackIdFromMetadata(trackMetadata) {
    return trackMetadata?.id?trackMetadata.id:'';
}

export function getTitleFromMetadata(trackMetadata) {
    return trackMetadata?.name?trackMetadata.name:'';
}

export function getAlbumArtURLFromMetadata(trackMetadata) {
    return trackMetadata?.album.images[0].url?trackMetadata.album.images[0].url:'';
}

export function getPlaylistNameFromMetadata(playlistMetadata) {
    return playlistMetadata?.name?playlistMetadata?.name:'';
}

export function getPlaylistAlbumArtURLFromMetadata(playlistMetadata) {
    return playlistMetadata?.images[0].url?playlistMetadata.images[0].url:'';
}

export function getPlaylistTrackCountFromMetadata(playlistMetadata) {
    return playlistMetadata?.tracks.total?playlistMetadata.tracks.total:0;
}

export function getPlaylistIdFromMetadata(playlistMetadata) {
    return playlistMetadata?.id?playlistMetadata.id:'';
}