const http = require('http');
const { getSpotifyWebToken, getSpotifyRefreshToken, setSpotifyWebToken, setSpotifyRefreshToken, getSocketConnectionId, getStageClientId } = require("./SQL");

const secrets = require('/run/secrets/km_secrets.json');
const spotifyAppClientSecret = secrets.spotify_client_secret;

const spotifyData = require('./spotify_client_id.json');
const { broadcastToAllClients } = require('./socketUtils');
const spotifyAppClientId = spotifyData.spotify_client_id;

async function fetchSpotifyMetadata(trackId, authorizationToken) {
    return new Promise(async (resolve) => {
        console.log(`Fetching track metadata from Spotify: trackId ${trackId}`);

        const res = await fetch (`https://api.spotify.com/v1/tracks/${trackId}`, {
            method: "GET",
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authorizationToken}`
            }
        })
        if (res.status === 200) {
            console.log('Spotify fetch request successful');
            const spotifyData = await res.json();
            resolve(spotifyData);
        } else if (res.status === 403) {
            // do something if reauthentication is needed
            resolve('');
        } else resolve(''); // might be a good idea to resolve to a default image if there are any issues
    })
}

async function fetchAllTracksFromPlaylist(sessionToken, playlistId) {
    const authorizationToken = await getSpotifyWebToken(sessionToken);

    console.log(`Fetching all tracks from playlist (playlistId: ${playlistId})`);
    const res = await fetch (`https://api.spotify.com/v1/playlists/${playlistId}`, {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${authorizationToken}`
        }
    })
    if (res.status !== 200) {
        const err = await res.json();
        console.log("There was an error retrieving user's playlist tracks", err);
        return [];
    }

    const playlistsData = await res.json();
    let URL = playlistsData.tracks.href;
    const tracks = [];

    console.log("Loading tracks from playlist...")
    const maxFetches = 10;
    let exit = false;
    for (let i = 0; (i < maxFetches && URL !== null && !exit); i++) {
        let trackData = await fetchTracksResults(authorizationToken, URL);
        if (trackData?.items.length > 0) {
            for (const item of trackData.items) {
                tracks.push(item.track);
            }
        } else {
            exit = true;
        }
        URL = trackData.next; // get the URL for the next set of results
    }
    console.log(`${tracks.length} loaded!`);

    tracks.sort((a, b) => {
        const trackA = a.id.toUpperCase(); // ignore upper and lowercase
        const trackB = b.id.toUpperCase(); // ignore upper and lowercase
        if (trackA < trackB) return -1;
        if (trackA > trackB) return 1;
        return 0;
      });

    return tracks;
}

async function getRandomSpotifyTrackFromPlaylist(sessionToken, playlistId) {
    const tracks = await fetchAllTracksFromPlaylist(sessionToken, playlistId);

    if (tracks.length > 0) {
        const max = tracks.length;
        const index = Math.floor(Math.random() * max);
        const randTrackId = tracks[index].id;
        
        console.log(tracks.length + ' track Ids loaded. Random track selected: ' + randTrackId);
        return randTrackId;
    } else {
        console.log("Unable to generate random track. No tracks loaded from base playlist.");
        return '';
    }
}

async function fetchTracksResults(authorizationToken, fetchURL) {
    const res = await fetch (fetchURL, {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${authorizationToken}`
        }
    })
    if (res.status !== 200) {
        console.log("There was an error retrieving track results");
        return '';
    }

    const trackData = await res.json();
    return trackData;
}

async function getUserId(authorizationToken) {
    const res = await fetch (`https://api.spotify.com/v1/me`, {
        method: "GET",
        headers: {
            'Authorization': `Bearer ${authorizationToken}`
        }
    })
    if (res.status === 200) {
        const spotifyData = await res.json();
        return spotifyData.id;
    } else {
        return ''; // might be a good idea to resolve to a default image if there are any issues
    }
}

function getTrackIdFromMetadata(trackMetadata) {
    return trackMetadata.id;
}

function getArtistsFromMetadata(trackMetadata, delimiter) {
    const delim = delimiter?delimiter:" "

    const artists = trackMetadata.artists.reduce((accumulator, curArtistObj) => {
        if (!accumulator) return curArtistObj.name;
        else return accumulator + delim + curArtistObj.name;
    }, "");
    return artists;
}

function getTrackNameFromMetadata(trackMetadata) {
    return trackMetadata.name;
}

async function refreshAuthorizationToken(sessionToken) {
    return new Promise(async (resolve, reject) => {
        console.log(`Refreshing authorization token for session ${sessionToken}...`);
        const refresh_token = await getSpotifyRefreshToken(sessionToken);

        const res = await fetch (`https://accounts.spotify.com/api/token`, {
            method: "POST",
            headers: {
                'content-type': 'application/x-www-form-urlencoded',
                'Authorization': 'Basic ' + (new Buffer.from(spotifyAppClientId + ':' + spotifyAppClientSecret).toString('base64'))
            },
            body: new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: refresh_token,
                client_id: spotifyAppClientId
            })
        });

        if (res.status === 200) {
            const body = await res.json();
            const access_token = body.access_token;
            const new_refresh_token = body.refresh_token?body.refresh_token:refresh_token;

            await setSpotifyWebToken(sessionToken, access_token);
            await setSpotifyRefreshToken(sessionToken, new_refresh_token);
            console.log(`Token refresh for session ${sessionToken} successful!`);

            // const stageSocketId = await getSocketConnectionId(await getStageClientId(sessionToken));
            // global.io.to(stageSocketId).emit("WebAuthTokenRefresh", {
            //     spotifyWebToken: access_token
            // });

            broadcastToAllClients(sessionToken, "WebAuthTokenRefresh", {spotifyWebToken: access_token});

            resolve(body.expires_in);
        } else {
            reject(`Token refresh for session ${sessionToken} failed`);
        }
    })
}

module.exports = {
    fetchSpotifyMetadata,
    fetchAllTracksFromPlaylist,
    getRandomSpotifyTrackFromPlaylist,
    getArtistsFromMetadata,
    getTrackNameFromMetadata,
    getTrackIdFromMetadata,
    refreshAuthorizationToken
};