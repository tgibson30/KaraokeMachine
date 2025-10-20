const http = require('http');

const secrets = require('/run/secrets/km_secrets.json');
const youtubeAppAPIKey = secrets.youtube_API_key;

// // use this to avoid returning channels have video permissions set that prevent playback of videos outside of YouTube
// const karaokeChannelsToExclude = [
//     'Sing King'
// ]

// let videoId = '';
// for (const result of searchResults)  {
//     const isFromExludedChannel = karaokeChannelsToExclude.includes(result.snippet.channelTitle);
//     if (!isFromExludedChannel && !videoId) videoId = result.id.videoId;
// }

async function fetchYouTubeKaraokevideoIdFromSearchTerm(searchTerm) {
    return new Promise(async (resolve) => {
        const searchString = searchTerm + " karaoke";
        const query = encodeURIComponent(searchString);
        const url = `https://youtube.googleapis.com/youtube/v3/search?part=snippet&maxResults=10&order=relevance&q=${query}&type=video&videoEmbeddable=true&key=${youtubeAppAPIKey}`;

        console.log(`Searching for YouTube videos matching search term "${searchString} - URL: ${url}"`);

        const res = await fetch (url, {
            method: "GET",
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (res.status === 200) {
            console.log('YouTube fetch request successful.');
            const youtubeResponse = await res.json();
            const searchResults = youtubeResponse.items;

            if (searchResults.length > 0) {
                const videoId = searchResults[0].id.videoId;
                console.log(`WideoId '${videoId}' selected for search term '${searchString}.'`);
                resolve(videoId);
            } else {
                console.log(`Embeddable videoId for search term '${searchString}' not found.`);
                resolve('');
            }
        } else {
            console.log(`There was an error fetching results for search term '${searchString}'.`);
            resolve('');
        } 
    })
}


module.exports = {
    fetchYouTubeKaraokevideoIdFromSearchTerm
};