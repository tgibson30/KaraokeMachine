import { DEBUG_MODE } from "../../shared/settings.js";

const origin = document.location.origin;

export async function getLyrics(trackId) {
    const lyricsURL = `${origin}/karaokemachine/lyrics?trackId=${trackId}`;
    
    if (DEBUG_MODE) console.log(`Fetching lyrics for track '${trackId}'`);
    const res = await fetch (lyricsURL, {
        method: "GET",
        headers: {
            'SessionToken': SESSIONTOKEN,
            'ClientId': CLIENTID
        }
    })
    if (res.status === 200) {
        if (DEBUG_MODE) console.log("Lyrics recieved!");
        const data = await res.json();
        return parseLyrics(data.lyrics);
    } else {
        if (DEBUG_MODE) console.log("Unable to retrieve lyrics");
    }
}

function parseLyrics(rawStr) {
    const lyrics = rawStr.split('\n').map(line => {
        const openBracketNdx = line.indexOf("[");
        const closeBracketNdx = line.indexOf("]");
        const timeStr = line.substring(openBracketNdx+1, closeBracketNdx);
        let lyric
        if (line.charAt(closeBracketNdx+1) === ' ') lyric = line.substring(closeBracketNdx+2);
        else lyric = line.substring(closeBracketNdx+1);
        return {timestamp: convertToMillis(timeStr), lyric: lyric};
    });
    return lyrics;
}

function convertToMillis(time) {
    const min = parseInt(time.substring(0,2))*60000;
    const sec = parseFloat(time.substring(3))*1000;
    return min+sec;
}