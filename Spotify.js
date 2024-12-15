async function fetchSpotifyMetadata (trackId, authorizationToken) {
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
            resolve(spotifyData.album.images[0].url);
        } else if (res.status === 403) {
            // do something if reauthentication is needed
            resolve('');
        } else resolve(''); // might be a good idea to resolve to a default image if there are any issues
        })
    }

  module.exports = { fetchSpotifyMetadata };