import { DEBUG_MODE, FONT, LYRICS_FONT_SIZE } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { LyricsTimingChange } from "../overlays/LyricsTimingChange.js";
import { getLyrics } from "../utilities/getLyrics.js";
import { getArtistsFromMetadata, getTrackInfo } from "../utilities/SpotifyPlayer.js";

//TODO: convert to using LyricsDrawer from lyricsUtils

export class Karaoke_Scene {
    constructor(params) {
        this.sceneType = "Karaoke_Scene";
        this.ctx = params.ctx;
        this.screenWidth = this.ctx.canvas.width;
        this.screenHeight = this.ctx.canvas.height;
        this.finalizeScene = false;
        this.sceneComplete = false;
        this.errFlag = false;
        this.errMsg = "";

        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.endbuffertime = 3000;
        this.ready = false;

        this.sceneAudioType = "LOCAL";
        this.trackId = params.trackId;
        this.lyricsFilePath = params.lyricsFilePath;

        this.trackInfo = undefined;
        
        this.titleFontSize = 10;
        this.artistsFontSize = 4;

        this.lyrics;
        //this.lyricsTimingOffset = 500;
        LYRICS_OFFSET = 0;
        this.prevLyricsTimingOffset = 0;
        this.lyricFontSize = LYRICS_FONT_SIZE;
        this.screenBufferSize = 20;
        this.activeLyricLine = -4;
        this.prevLyricLine = -4
        this.lyricsPhase = 0;
        this.lyricsYPosOffset = 0;
        this.prevLyricsYPosOffset = 0;
        this.lyrcisMaxWidth;
        this.updateLine = false;
        this.activeLyricLine_lastSent = -1;
        this.easeInOutFunc = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

        this.targetOpeningScreenYPos = -this.screenHeight;
        this.openingScreenPhase = 0;

        this.trackStartDelay = 2000;
        this.playbackStarted = false;

        this.maxTimeBetweenClientUpdates = 1000;
        this.clientUpdateCounter = this.maxTimeBetweenClientUpdates;

        this.lyricsTimingChangeOverlay = undefined;
    }

    async update(timestamp, timedelta) {
        if (!this.ready) {
            await this.setupScene(timedelta);
            return;
        }

        await this.setActiveLyric(timedelta);

        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/1000;
        else if (this.fadein) {
            this.fadein = false;
        } else if (this.finalizeScene && this.opacity > 0) {
            this.opacity = Math.max(this.opacity - timedelta/1500, 0);
        }
        
        this.drawScreen(this.opacity, timedelta);

        if (this.trackStartDelay <= 0 && !this.playbackStarted) {
            await AUDIO_MANAGER.play(false);
            this.playbackStarted = true;
        } else {
            this.trackStartDelay -= timedelta;
        }

        if ((await AUDIO_MANAGER.trackComplete() || SKIP_SCENE) && !this.finalizeScene) {
            if (DEBUG_MODE && SKIP_SCENE) console.log("Skip requested detected! Finalizing current scene...");
            else if (DEBUG_MODE) console.log("Track complete. Finalizing current scene...");
            
            if (SKIP_SCENE) AUDIO_MANAGER.setTrack(null, "SILENCE");
            this.finalizeScene = true;
            
        } else if (this.finalizeScene && this.opacity <= 0 && AUDIO_MANAGER.transitionComplete) {
            this.sceneComplete = true;
            SKIP_SCENE = false;
        }
    }

    async setupScene(timedelta) {
        const ctx = this.ctx;

        if (!this.trackInfo) {
            const trackResp = await getTrackInfo(this.trackId);
            this.trackInfo = {
                id: this.trackId,
                title: trackResp.name,
                artists: getArtistsFromMetadata(trackResp, ", "),
                albumArt: new Image(),
                duration: trackResp.duration_ms
            };
            this.trackInfo.titleLines = this.structureTitle(this.trackInfo.title);
            if (DEBUG_MODE) console.log("Title restructured:", this.trackInfo.titleLines);

            this.trackInfo.artistLines = this.breakUpLine(this.trackInfo.artists, this.artistsFontSize);
            if (DEBUG_MODE) console.log("Artists restructured:", this.trackInfo.artistLines);

            this.trackInfo.albumArt.src = trackResp.album.images[0].url;
            AUDIO_MANAGER.setTrack(this.trackId, 'LOCAL', {autoPlay: false});
        }

        if (!this.lyrics) {
            this.lyrics = await getLyrics(this.trackId);
            if (!this.lyrics) {
                this.signalError(`There was an error fetching lyrics for the requested track '${this.trackId}'`)
            } else {
                if (DEBUG_MODE) console.log("Lyrics fetched: ",this.lyrics)
                this.lyrics = this.structureLyrics(this.lyrics);
                if (DEBUG_MODE) console.log("Lyics restructured:", this.lyrics);
            }
        }

        if (AUDIO_MANAGER.ready) this.ready = true;

        if (!USER_INTERACTION_SET) {
            ctx.save();
            ctx.translate(this.screenWidth/2, this.screenHeight/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        }
    }

    drawScreen(alpha, timedelta) {
        const ctx = this.ctx
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);

        ctx.save();
        ctx.translate(this.screenWidth/2, this.screenHeight/2);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.filter = "blur(200px)";
        ctx.drawImage(this.trackInfo.albumArt, -this.screenWidth/2, -this.screenWidth/2, this.screenWidth, this.screenWidth);
        ctx.fillStyle = "rgba(0, 0, 0, " + alpha*0.2 + ")";
        ctx.fillRect(-this.screenWidth/2, -this.screenWidth/2, this.screenWidth, this.screenWidth)
        ctx.restore();

        if (this.openingScreenPhase < 1) this.drawOpeningText(this.opacity, timedelta)
        this.drawLyrics(timedelta, alpha);

        this.detectLyricsTimingOffsetChange(timedelta);

        ctx.restore();
    }

    drawOpeningText(alpha, timedelta) {
        const ctx = this.ctx;
        ctx.save();

        let u;
        if (this.activeLyricLine >= 0) {
            this.openingScreenPhase = Math.min(this.openingScreenPhase + timedelta/500, 1);
            u = this.easeInOutFunc(this.openingScreenPhase);
        } else {
            u = 0;
        }

        // title
        ctx.font = this.titleFontSize + "rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
        const titleTextMetrics = ctx.measureText("example text");
        const titleTextHeight = titleTextMetrics.fontBoundingBoxAscent + titleTextMetrics.fontBoundingBoxDescent;
        const titleSpacing = titleTextHeight;

        for (let i = 0; i < this.trackInfo.titleLines.length; i++) {
            const titleYpos = u * this.targetOpeningScreenYPos + (this.trackInfo.titleLines[i].positioningLine * titleSpacing);
            ctx.fillText(this.trackInfo.titleLines[i].text, -ctx.measureText(this.trackInfo.titleLines[i].text).width/2, titleYpos);
        }

        // artist
        ctx.font = this.artistsFontSize + "rem " + this.font;
        const offset = Math.ceil(this.trackInfo.titleLines.length/2) * titleSpacing - (titleSpacing/2);
        const artistYpos = u * this.targetOpeningScreenYPos + offset;
        const artistTextMetrics = ctx.measureText("example text");
        const artistTextHeight = artistTextMetrics.fontBoundingBoxAscent + artistTextMetrics.fontBoundingBoxDescent;
        const artistSpacing = artistTextHeight;
        for (let i = 0; i < this.trackInfo.artistLines.length; i++) {
            ctx.fillText(this.trackInfo.artistLines[i], -ctx.measureText(this.trackInfo.artistLines[i]).width/2, artistYpos + (artistSpacing * i));   
        }

        ctx.restore();
    }

    drawLyrics(timedelta, alpha) {
        const ctx = this.ctx;
        ctx.save();

        ctx.font = this.lyricFontSize + "rem " + this.font;
        const activeColor = "rgba(255, 255, 255, " + alpha + ")";
        const inactiveColor = "rgba(255, 255, 255, " + alpha*0.25 + ")";

        if (this.prevLyricLine !== this.activeLyricLine && !this.updateLine) {
            this.lyricsPhase = 0;
            this.updateLine = true;
        } else if (this.lyricsPhase >= 1) {
            this.prevLyricLine = this.activeLyricLine;
            this.prevLyricsYPosOffset = this.lyricsYPosOffset;
            this.updateLine = false;
        }
        this.lyricsPhase = Math.min(this.lyricsPhase + timedelta/500, 1);
        const u = this.easeInOutFunc(this.lyricsPhase);

        const yPosOffset = (1-u) * this.prevLyricsYPosOffset + u * this.lyricsYPosOffset;

        for (let i = 0; i < this.lyrics.length; i++) {
            const lyric = this.lyrics[i].lyric;
            const textWidth = ctx.measureText(lyric).width;
            ctx.fillStyle = (this.lyrics[i].lineGroup === this.activeLyricLine)?activeColor:inactiveColor;
            ctx.fillText(lyric?lyric:"♪", -textWidth/2, this.lyrics[i].ypos - yPosOffset);
        }

        ctx.restore();
    }

    async setActiveLyric(timedelta) {
        if (!this.playbackStarted) return;
        const trackTime = await AUDIO_MANAGER.getPlaybackTimeMillis() + LYRICS_OFFSET;

        let lyricsActive = false;
        let activeLineGroup = 0;
        let firstActiveLineIndex = 0;
        for (let i = 0; i < this.lyrics.length; i++) {
            if (trackTime > this.lyrics[i].timestamp) {
                lyricsActive = true;
                this.activeLyricLine = this.lyrics[i].lineGroup;
                if (this.lyrics[i].lineGroup > activeLineGroup) {
                    firstActiveLineIndex = i;
                    activeLineGroup = this.lyrics[i].lineGroup;
                }
            }
        }

        if (lyricsActive) {
            this.lyricsYPosOffset = this.lyrics[firstActiveLineIndex].ypos;

            // update the clients on track position
            this.clientUpdateTimer -= timedelta;
            if (this.activeLyricLine !== this.activeLyricLine_lastSent || this.clientUpdateTimer <= 0) {
                this.updateClients({trackTime:trackTime});
                this.activeLyricLine_lastSent = this.activeLyricLine;
                this.clientUpdateTimer = this.maxTimeBetweenClientUpdates;
            }
        }
    }

    structureTitle(title) {
        const titleArr  = this.breakUpLine(title, this.titleFontSize);
        let indexOffset = Math.floor(titleArr.length/2) * -1;

        const newTitle = [];
        for (let i = 0; i < titleArr.length; i++) {
            newTitle.push({positioningLine: indexOffset, text: titleArr[i]});
            indexOffset++;
        }

        return newTitle;
    }

    structureLyrics(oldLyrics) {
        const ctx = this.ctx;
        ctx.save();
        ctx.font = this.lyricFontSize + "rem " + this.font;

        let newLyrics = [];
        const maxWidth = this.screenWidth - (2*this.screenBufferSize);

        for (let i = 0; i < oldLyrics.length; i++) {
            const lineWidth = ctx.measureText(oldLyrics[i].lyric).width;
            if (lineWidth > maxWidth) {
                const brokenLyrics = this.breakUpLine(oldLyrics[i].lyric, this.lyricFontSize);
                for (let j = 0; j < brokenLyrics.length; j++) {
                    newLyrics.push({ lineGroup: i, timestamp: oldLyrics[i].timestamp, lyric: brokenLyrics[j] })
                }

            } else {
                newLyrics.push({ lineGroup: i, timestamp: oldLyrics[i].timestamp, lyric: oldLyrics[i].lyric });
            }
        }

        const textMetrics = ctx.measureText("example text");
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        const spacing = 2*textHeight;
        let ypos = this.screenWidth; // lyrics start just below the screen
        newLyrics[0].ypos = ypos;
        for (let i = 1; i < newLyrics.length; i++) {
            const offset = (newLyrics[i].lineGroup === newLyrics[i-1].lineGroup)?spacing/2:spacing;
            ypos += offset;
            newLyrics[i].ypos = ypos;
        }

        ctx.restore();
        return newLyrics;
    }

    breakUpLine(line, fontSize) {
        const ctx = this.ctx;
        ctx.save();
        ctx.font = fontSize + "rem " + this.font;

        let lineIndex = 0;
        const lineArr = [""];
        const maxWidth = this.screenWidth - (2*this.screenBufferSize);

        const words = line.split(" ");
        const longWordIndicies = this.getIndicies(words, word => ctx.measureText(word).width > maxWidth);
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

    getIndicies(array, callback) {
        const indicies = [];
        for (let i = 0; i < array.length; i++) {
            if (callback(array[i])) indicies.push(i);
        }
        return indicies;
    }

    updateClients(trackPosData) {
        SERVER.broadcastToAllUsers("PlayingTrackPosition", {...trackPosData});
    }

    signalError(errMsg) {
        this.errFlag = true;
        this.errMsg = errMsg;
        try {
            AUDIO_MANAGER.pause();
        } catch (err) {
            console.error(err);
        }
    }

    detectLyricsTimingOffsetChange(timedelta) {
        if (this.prevLyricsTimingOffset !== LYRICS_OFFSET && this.lyricsTimingChangeOverlay === undefined) {
            this.lyricsTimingChangeOverlay = new LyricsTimingChange(this.ctx, {x: (this.ctx.canvas.width/2)-275, y: (this.ctx.canvas.height/2)-275}, LYRICS_OFFSET);
            this.prevLyricsTimingOffset = LYRICS_OFFSET;
        
        } else if (this.lyricsTimingChangeOverlay !== undefined) {
            this.lyricsTimingChangeOverlay.update(timedelta);
            // if the animation is done clear the object
            if (this.lyricsTimingChangeOverlay.animationComplete) this.lyricsTimingChangeOverlay = undefined;
        }
    }
}