import config from "./client_config.json" with { type: 'json' };
let origin;
if (config.dev_mode) origin = config.dev_server;
else origin = document.location.origin;

export async function getLyrics(trackId, sessionToken, clientId) {
    const lyricsURL = `${origin}/karaokemachine/lyrics?trackId=${trackId}`;

    if (config.dev_mode) console.log(`Fetching lyrics for track '${trackId}'`, lyricsURL);
    const res = await fetch (lyricsURL, {
        method: "GET",
        headers: {
            'SessionToken': sessionToken,
            'ClientId': clientId
        }
    })
    if (res.status === 200) {
        const data = await res.json();
        const parsedLyrics = parseLyrics(data.lyrics);
        if (config.dev_mode) console.log("Lyrics recieved!", parsedLyrics);
        return parsedLyrics;
    } else {
        if (config.dev_mode) console.error("Unable to retrieve lyrics");
    }
}

function parseLyrics(rawStr) {
    const lines = rawStr.split('\n');
    const lyrics = [];
    let lyricNum = 0;

    for (const line of lines) {
        const openBracketNdx = line.indexOf("[");
        const closeBracketNdx = line.indexOf("]");
        const timeStr = line.substring(openBracketNdx+1, closeBracketNdx);

        let lyric;
        if (line.charAt(closeBracketNdx+1) === ' ') lyric = line.substring(closeBracketNdx+2);
        else lyric = line.substring(closeBracketNdx+1);

        lyrics.push({lyricNum: lyricNum, timestamp: convertToMillis(timeStr), lyric: lyric?lyric:"♪"});
        lyricNum++;
    }

    return lyrics;
}

// function parseLyrics(rawStr) {
//     const lyrics = rawStr.split('\n').map(line => {
//         const openBracketNdx = line.indexOf("[");
//         const closeBracketNdx = line.indexOf("]");
//         const timeStr = line.substring(openBracketNdx+1, closeBracketNdx);
//         let lyric
//         if (line.charAt(closeBracketNdx+1) === ' ') lyric = line.substring(closeBracketNdx+2);
//         else lyric = line.substring(closeBracketNdx+1);
//         return {timestamp: convertToMillis(timeStr), lyric: lyric};
//     });
//     return lyrics;
// }

function convertToMillis(time) {
    const min = parseInt(time.substring(0,2))*60000;
    const sec = parseFloat(time.substring(3))*1000;
    return min+sec;
}

export function structureTitle(title, ctx, fontSize, screenBufferSize) {

    const titleArr = breakUpLine(title, ctx, fontSize, screenBufferSize);
    let indexOffset = Math.floor(titleArr.length/2) * -1;

    const newTitle = [];
    for (let i = 0; i < titleArr.length; i++) {
        newTitle.push({positioningLine: indexOffset, text: titleArr[i]});
        indexOffset++;
    }

    return newTitle;
}

export function breakUpLine(line, ctx, font, bufferSize, params) {
    ctx.save();
    // const match = /(?<value>\d+\.?\d*)/;
    // ctx.font = ctx.font.replace(match, fontSize);

    ctx.font = font;

    let lineIndex = 0;
    const lineArr = [""];
    const maxWidth = params?.maxWidth?params.maxWidth - (2*bufferSize):ctx.canvas.width - (2*bufferSize);

    // break up single words that on thier own exceed the defined screen width
    const words = line.split(" ");
    const longWordIndicies = getIndicies(words, word => ctx.measureText(word).width > maxWidth);
    if (longWordIndicies.length > 0) {
        for (let i = 0; i < longWordIndicies.length; i++) {
            const word = words[longWordIndicies[i]];
            const splitIndex = Math.floor(word.length/2);
            const wordFrag1 = word.substring(0,splitIndex) + "-";
            const wordFrag2 = word.substring(splitIndex);
            words[longWordIndicies[i]] = wordFrag2;
            words.splice(longWordIndicies[i], 0, wordFrag1);
        }
    }

    for (let i = 0; i < words.length; i++) {
        if (lineArr[lineIndex].length === 0) {
            lineArr[lineIndex] = words[i];
        } else if (ctx.measureText(lineArr[lineIndex] + " " + words[i]).width <= maxWidth && words[i].charAt(0) !== "(") { // <-- makes it so paranthetical statments start on a new line
            lineArr[lineIndex] = lineArr[lineIndex] + " " + words[i];
        } else {
            lineIndex++;
            lineArr[lineIndex] = words[i];  
        }
    }

    ctx.restore();
    return lineArr;
}

function getIndicies(array, callback) {
    const indicies = [];
    for (let i = 0; i < array.length; i++) {
        if (callback(array[i])) indicies.push(i);
    }
    return indicies;
}

export class LyricsDrawer {
    constructor(lyrics, ctx, params) {
        this.ctx = ctx,
        this.fontSize = params?.fontSize?params.fontSize:12;
        this.screenBufferSize = params?.screenBufferSize?params.screenBufferSize:20;
        this.startingOffset = params?.startingOffset?params.startingOffset:0; //ctx.canvas.width
        this.globalYPositionOffset = params?.globalYPositionOffset?params.globalYPositionOffset:0;
        this.lyrics = this.structureLyrics(lyrics, ctx, this.fontSize, this.screenBufferSize, this.startingOffset);
        this.prevLyricLine = 0;
        this.updateLine = false;
        this.lyricsPhase = 0;
        this.prevLyricsYPosOffset = 0;
        this.easeInOutFunc = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }
    
    draw(trackTime, timedelta, alpha) {
        const ctx = this.ctx;

        const lyricPosData = this.calcuateActiveLine(this.lyrics, trackTime);
        const activeLyricLine = lyricPosData.activeLyricLine;
        const lyricsYPosOffset = this.lyrics[lyricPosData.firstActiveLineIndex].ypos;

        ctx.save();
        ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2);

        const match = /(?<value>\d+\.?\d*)/;
        ctx.font = ctx.font.replace(match, this.fontSize);
        const activeColor = "rgba(255, 255, 255, " + alpha + ")";
        const inactiveColor = "rgba(255, 255, 255, " + alpha*0.25 + ")";

        if (this.prevLyricLine !== activeLyricLine && !this.updateLine) {
            this.lyricsPhase = 0;
            this.updateLine = true;
        } else if (this.lyricsPhase >= 1) {
            this.prevLyricLine = activeLyricLine;
            this.prevLyricsYPosOffset = lyricsYPosOffset;
            this.updateLine = false;
        }

        this.lyricsPhase = Math.min(this.lyricsPhase + timedelta/500, 1);
        const u = this.easeInOutFunc(this.lyricsPhase);

        const yPosOffset = (1-u) * this.prevLyricsYPosOffset + u * lyricsYPosOffset;

        for (let i = 0; i < this.lyrics.length; i++) {
            const lyric = this.lyrics[i].lyric;
            const textWidth = ctx.measureText(lyric).width;
            ctx.fillStyle = (this.lyrics[i].lineGroup === activeLyricLine)?activeColor:inactiveColor;
            ctx.fillText(lyric?lyric:"♪", -textWidth/2, this.lyrics[i].ypos - yPosOffset + this.globalYPositionOffset);
        }

        ctx.restore();
    }

    structureLyrics(lyrics, ctx, font, screenBufferSize, startingOffset) {
        ctx.save();
    
        let newLyrics = [];
        const maxWidth = ctx.canvas.width - (2*screenBufferSize);
    
        for (let i = 0; i < lyrics.length; i++) {
            const lineWidth = ctx.measureText(lyrics[i].lyric).width;
            if (lineWidth > maxWidth) {
                const brokenLyrics = breakUpLine(lyrics[i].lyric, ctx, font, screenBufferSize);
                for (let j = 0; j < brokenLyrics.length; j++) {
                    newLyrics.push({ lineGroup: i, timestamp: lyrics[i].timestamp, lyric: brokenLyrics[j] })
                }
    
            } else {
                newLyrics.push({ lineGroup: i, timestamp: lyrics[i].timestamp, lyric: lyrics[i].lyric });
            }
        }
    
        const textMetrics = ctx.measureText("example text");
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        const spacing = 2*textHeight;
        let ypos = startingOffset; // lyrics start just below the screen
        newLyrics[0].ypos = ypos;
        for (let i = 1; i < newLyrics.length; i++) {
            const offset = (newLyrics[i].lineGroup === newLyrics[i-1].lineGroup)?spacing/2:spacing;
            ypos += offset;
            newLyrics[i].ypos = ypos;
        }
    
        ctx.restore();
        return newLyrics;
    }

    calcuateActiveLine(lyrics, trackTime) {
        if (trackTime < 0) return {activeLyricLine:-1, firstActiveLineIndex:0}

        let activeLineGroup = 0;
        let firstActiveLineIndex = 0;
        let activeLyricLine = 0;
        for (let i = 0; i < lyrics.length; i++) {
            if (trackTime > lyrics[i].timestamp) {
                activeLyricLine = lyrics[i].lineGroup;
                if (lyrics[i].lineGroup > activeLineGroup) {
                    firstActiveLineIndex = i;
                    activeLineGroup = lyrics[i].lineGroup;
                }
            }
        }
    
        return {activeLyricLine:activeLyricLine, firstActiveLineIndex:firstActiveLineIndex}
    }
}

export function findActiveLyricNum(lyrics, trackTime) {
    if (trackTime < 0) return -1;
    else return lyrics.findLastIndex(lyric => trackTime >= lyric.timestamp);
}