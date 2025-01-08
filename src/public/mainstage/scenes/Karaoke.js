import { DEBUG_MODE, FONT, MAX_LYRICS_FONT_SIZE } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { AudioFader } from "../utilites/AudioFader.js";
import { getLyrics } from "../utilites/getLyrics.js";
import { getTrackInfo } from "../utilites/SpotifyPlayer.js";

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

        this.sceneAudioType = "FILE";
        this.trackId = params.trackId;
        this.lyricsFilePath = params.lyricsFilePath;

        this.trackInfo = undefined;
        this.audioFader = undefined;
        this.canCall_audioFader = true;

        this.lyrics;
        LYRICS_OFFSET = 500;
        this.lyricFontSize = 7 //MAX_LYRICS_FONT_SIZE;
        this.lyricsScreenBufferSize = 20;
        this.activeLyricLine = -4;
        this.prevLyricLine = -4
        this.lyricsPhase = 0;
        this.lyrcisMaxWidth;
        this.updateLine = false;
        this.easeInOutFunc = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

        this.ctx.save();
        this.ctx.font = "10rem " + this.font;
        const textMetrics = this.ctx.measureText("example text");
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        this.targetOpeningScreenYPos = -this.screenHeight/2 - (2*textHeight);
        this.openingScreenPhase = 0;
        this.ctx.restore();

        this.trackStartDelay = 2000;
        this.playbackStarted = false;
    }

    async update(timestamp, timedelta) {
        if (!this.ready) {
            await this.setupScene(timedelta);
            return;
        }

        this.updateAudio(timedelta);
        await this.setActiveLyricLine();

        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/1000;
        else if (this.fadein) {
            this.fadein = false;
        } else if (this.finalizeScene && this.opacity > 0) {
            this.opacity = Math.max(this.opacity - timedelta/1500, 0);
        }
        
        this.drawScreen(this.opacity, timedelta);

        if (this.trackStartDelay <= 0 && !this.playbackStarted) {
            await this.audioFader.playAudio();
            this.playbackStarted = true;
        } else {
            this.trackStartDelay -= timedelta;
        }

        if ((await this.audioFader.trackComplete() || SKIP_SCENE) && !this.finalizeScene) {
            if (DEBUG_MODE && SKIP_SCENE) console.log("Skip requested detected! Finalizing current scene...");
            else if (DEBUG_MODE) console.log("Track complete. Finalizing current scene...");
            
            if (SKIP_SCENE) this.audioFader = new AudioFader("SILENCE");
            this.finalizeScene = true;
            
        } else if (this.finalizeScene && this.opacity <= 0 && this.audioFader.complete) {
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
                artist: trackResp.artists[0].name,
                albumArt: new Image(),
                duration: trackResp.duration_ms
            };
            this.trackInfo.albumArt.src = trackResp.album.images[0].url;
            if (!this.audioFader) this.audioFader = new AudioFader(this.sceneAudioType, this.trackId, {autoPlay: false});
        }

        if (!this.lyrics) {
            this.lyrics = await getLyrics(this.trackId);
            if (!this.lyrics) {
                this.signalError("There was an error fetching lyrics for the requested track (trackId: " + this.trackId)
            } else {
                if (DEBUG_MODE) console.log("Lyrics fetched: ",this.lyrics)
                //this.resizeLyrics();
                this.lyrics = this.restructureLyrics(this.lyrics);
                if (DEBUG_MODE) console.log("Lyics restructured:", this.lyrics);
            }
        }

        if (this.audioFader?.nowPlaying?.id === this.trackId) {
            this.ready = true;
        }

        if (USER_INTERACTION_SET) this.updateAudio(timedelta);
        else {
            ctx.save();
            ctx.translate(this.screenWidth/2, this.screenHeight/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        }
    }

    updateAudio(timedelta) {
        if (!this.audioFader.complete && this.canCall_audioFader) {
            this.audioFader.update(timedelta).then(() => this.canCall_audioFader = true);
            this.canCall_audioFader = false;
        }
    }

    drawScreen(alpha, timedelta) {
        const ctx = this.ctx
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);

        ctx.save();
        ctx.translate(this.screenWidth/2, this.screenHeight/2);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.filter = "blur(20px)";
        ctx.drawImage(this.trackInfo.albumArt, -this.screenWidth/2, -this.screenWidth/2, this.screenWidth, this.screenWidth);
        ctx.fillStyle = "rgba(0, 0, 0, " + alpha*0.5 + ")";
        ctx.fillRect(-this.screenWidth/2, -this.screenWidth/2, this.screenWidth, this.screenWidth)
        ctx.restore();

        if (this.openingScreenPhase < 1) this.drawOpeningScreen(this.opacity, timedelta)
        this.drawLyrics(timedelta, alpha);

        ctx.restore();
    }

    drawOpeningScreen(alpha, timedelta) {
        const ctx = this.ctx;
        ctx.save();

        let u;
        if (this.activeLyricLine >= 0) {
            this.openingScreenPhase = Math.min(this.openingScreenPhase + timedelta/500, 1);
            u = this.easeInOutFunc(this.openingScreenPhase);
        } else {
            u = 0;
        }

        const ypos = u * this.targetOpeningScreenYPos;

        // title
        ctx.font = "10rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
        ctx.fillText(this.trackInfo.title, -ctx.measureText(this.trackInfo.title).width/2, ypos);
        
        // artist
        ctx.font = "4rem " + this.font;
        ctx.fillText(this.trackInfo.artist, -ctx.measureText(this.trackInfo.artist).width/2, ypos+100);
    
        ctx.restore();
    }

    drawLyrics(timedelta, alpha) {
        const ctx = this.ctx;
        ctx.save();

        ctx.font = this.lyricFontSize + "rem " + this.font;
        const activeColor = "rgba(255, 255, 255, " + alpha + ")";
        const inactiveColor = "rgba(255, 255, 255, " + alpha*0.25 + ")";

        const textMetrics = ctx.measureText("example text");
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;

        if (this.prevLyricLine !== this.activeLyricLine && !this.updateLine) {
            this.lyricsPhase = 0;
            this.updateLine = true;
        } else if (this.lyricsPhase >= 1) {
            this.prevLyricLine = this.activeLyricLine;
            this.updateLine = false;
        }
        this.lyricsPhase = Math.min(this.lyricsPhase + timedelta/500, 1);
        const u = this.easeInOutFunc(this.lyricsPhase);

        const spacing = 2*textHeight;
        for (let i = 0; i < this.lyrics.length; i++) {
            const lyric = this.lyrics[i].lyric;
            const textWidth = ctx.measureText(lyric).width;
            const ypos = ((1-u) * (i - this.prevLyricLine) * spacing) + (u * (i - this.activeLyricLine) * spacing);
            ctx.fillStyle = (this.lyrics[i].positioningLine === this.activeLyricLine)?activeColor:inactiveColor;
            ctx.fillText(lyric, -textWidth/2, ypos);
        }

        ctx.restore();
    }

    // updateLyricTimestamps(timedelta) {
    //     for (let line = 0; line < this.lyrics.length; line++) {
    //         this.lyrics[line].timestamp -= timedelta;
    //         if (this.lyrics[line].timestamp <= 0 && line > this.activeLyricLine) {
    //             this.activeLyricLine = line;
    //         }
    //     }
    // }

    async setActiveLyricLine() {
        if (!this.playbackStarted) return;
        const trackTime = await this.audioFader.getPlaybackTimeMillis() + LYRICS_OFFSET;

        for (let i = 0; i < this.lyrics.length; i++) {
            if (trackTime > this.lyrics[i].timestamp) {
                this.activeLyricLine = this.lyrics[i].positioningLine;
            }
        }
    }

    // in case there are any lines in the lyrics that out run off the screen, srink the overall size
    // of lyics to fit
    // resizeLyrics() {
    //     const ctx = this.ctx;
    //     ctx.save();

    //     ctx.font = this.lyricFontSize + "rem " + this.font;
        
    //     let maxLyricWidth = 0;
    //     for (let line = 0; line < this.lyrics.length; line++) {
    //         const curLineWidth = ctx.measureText(this.lyrics[line].lyric).width;
    //         maxLyricWidth = Math.max(maxLyricWidth, curLineWidth);
    //     }

    //     const maxAllowedWidth = this.screenWidth-50;
    //     if (maxLyricWidth > this.screenWidth+20) {
    //         const srinkRatio = maxAllowedWidth/maxLyricWidth;
    //         this.lyricFontSize = parseFloat((this.lyricFontSize*srinkRatio).toFixed(1));
    //     }
        
    //     this.ctx.restore();
    // }

    restructureLyrics(oldLyrics) {
        const ctx = this.ctx;
        ctx.save();
        ctx.font = this.lyricFontSize + "rem " + this.font;

        let newLyrics = [];
        const maxWidth = this.screenWidth - (2*this.lyricsScreenBufferSize);

        for (let i = 0; i < oldLyrics.length; i++) {
            const lineWidth = ctx.measureText(oldLyrics[i].lyric).width;
            if (lineWidth > maxWidth) {
                const brokenLyrics = this.breakUpLyric(oldLyrics[i].lyric);
                for (let j = 0; j < brokenLyrics.length; j++) {
                    newLyrics.push({ lineGroup: i, timestamp: oldLyrics[i].timestamp, lyric: brokenLyrics[j] })
                }

            } else {
                newLyrics.push({ lineGroup: i, timestamp: oldLyrics[i].timestamp, lyric: oldLyrics[i].lyric });
            }
        }

        for (let i = 0; i < oldLyrics.length; i++) {
            const lyricGroupIndicies = [];
            for (let j = 0; j < newLyrics.length; j++) {
                if (newLyrics[j].lineGroup === i) {
                    lyricGroupIndicies.push(j);
                }
            }

            const positioningLine = lyricGroupIndicies[Math.floor((lyricGroupIndicies.length-1)/2)];
            newLyrics = newLyrics.map(lyric => {
                if (lyric.lineGroup === i) return {...lyric, positioningLine: positioningLine};
                else return lyric
            })
        }

        ctx.restore();
        return newLyrics;
    }

    breakUpLyric(lyric) {
        const ctx = this.ctx;
        ctx.save();
        ctx.font = this.lyricFontSize + "rem " + this.font;

        const lyricsArr = [""];
        const maxWidth = this.screenWidth - (2*this.lyricsScreenBufferSize);
        let line = 0;

        const words = lyric.split(" ");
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
            if (lyricsArr[line].length === 0) {
                lyricsArr[line] = words[i];
            } else if (ctx.measureText(lyricsArr[line] + " " + words[i]).width <= maxWidth) {
                lyricsArr[line] = lyricsArr[line] + " " + words[i];
            } else {
                line++;
                lyricsArr[line] = words[i];  
            }
        }

         

        ctx.restore();
        return lyricsArr;
    }

    getIndicies(array, callback) {
        const indicies = [];
        for (let i = 0; i < array.length; i++) {
            if (callback(array[i])) indicies.push(i);
        }
        return indicies;
    }

    // calculateLyricOffset() {
    //     const lastLineTimestamp = this.lyrics[this.lyrics.length-1].timestamp;
    //     const trackDurationMillis = this.audioFader.targetAudioPlayer.duration * 1000;
    //     const offset = (trackDurationMillis - lastLineTimestamp);
    //     console.log("Track duration:", trackDurationMillis);
    //     console.log("Calcuated offset:", offset);
    //     for (let line = 0; line < this.lyrics.length; line++) {
    //         //this.lyrics[line].timestamp -= offset; 
    //     }
    // }

    signalError(errMsg) {
        this.errFlag = true;
        this.errMsg = errMsg;
        if (this.audioFader) this.audioFader.pauseAudio();
    }
}