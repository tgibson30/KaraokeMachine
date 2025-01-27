import { DISCOVER_MUSIC_DURATION, FONT } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { AudioFader } from "../utilites/AudioFader.js";
import { getTrackInfo } from "../utilites/SpotifyPlayer.js";

export class DiscoverNewMusic_Module {
    constructor(params) {
        this.sceneType = "DiscoverNewMusic_Module";
        this.ctx = params.ctx;
        this.screenWidth = this.ctx.canvas.width;
        this.screenHeight = this.ctx.canvas.height;

        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.endbuffertime = 3000;
        this.ready = false;

        this.trackId = params.trackId;
        this.trackInfo = undefined;
        this.audioFader = undefined;
        this.canCall_audioFader = true;
        this.playTimeout = DISCOVER_MUSIC_DURATION;

        this.titleScrollText = "";
        this.artistScrollText = "";
        this.titleScrollXPos = 0;
        this.artistScrollXPos = 0;
    }

    async update(timestamp,timedelta) {
        if (!this.ready) {
            await this.setupScene(timedelta);
            return;
        }

        this.updateAudio(timedelta);

        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/1000;
        else if (this.fadein) {
            this.fadein = false;
        } else if (this.finalizeScene && this.opacity > 0) {
            this.opacity = Math.max(this.opacity - timedelta/1500, 0);
        }

        this.drawScreen(this.opacity, timedelta);

        this.playTimeout -= timedelta;
        if (this.playTimeout <= 0 && !this.finalizeScene) {
            this.audioFader = new AudioFader("SILENCE");
            this.finalizeScene = true;
        } else if (this.finalizeScene && this.opacity <= 0 && this.audioFader.complete) {
            this.sceneComplete = true;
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
            const pos = Math.floor(this.trackInfo.duration*0.25);
            if (!this.audioFader) this.audioFader = new AudioFader("SPOTIFY", this.trackId, {pos: pos});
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

    drawScreen (alpha, timedelta) {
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

        this.drawTextParallax(ctx, alpha, timedelta);

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "6rem " + this.font;
        const text = "Discover New Music";
        const textWidth = ctx.measureText(text).width;
        ctx.fillText(text, -textWidth/2, -600);

        this.drawAlbumArt(ctx, alpha);

        ctx.restore();
    }

    drawTextParallax(ctx, alpha, timedelta) {
        ctx.save();
        const scrollFilghtTime = 40000; // contols the speed of the text scroll
        ctx.font = "40rem " + this.font;

        const titleWidth = this.ctx.measureText(this.trackInfo.title + " ").width;
        const artistWidth = this.ctx.measureText(this.trackInfo.artist + " ").width;

        const Ntitle = Math.ceil(this.screenWidth/titleWidth);
        const Nartist = Math.ceil(this.screenWidth/artistWidth);

        // the generation of the scroll text only needs to be done once
        if (!this.titleScrollText || !this.artistScrollText) {
            for (let i = 0; i < (Ntitle * 2) + 1; i++) {
                this.titleScrollText = this.titleScrollText + this.trackInfo.title + " ";
            }
            for (let i = 0; i < (Nartist * 2) + 1; i++) {
                this.artistScrollText = this.artistScrollText + this.trackInfo.artist + " ";
            }

            this.titleScrollXPos = -this.screenWidth/2 - (Ntitle * titleWidth);
            this.artistScrollXPos = -this.screenWidth/2;
        }

        this.titleScrollXPos += (this.screenWidth/scrollFilghtTime)*timedelta;
        if (this.titleScrollXPos >= -this.screenWidth/2) {
            this.titleScrollXPos = -this.screenWidth/2 - (Ntitle * titleWidth);
        }

        this.artistScrollXPos -= (this.screenWidth/scrollFilghtTime)*timedelta;
        if (this.artistScrollXPos <= (-this.screenWidth/2 - (Nartist * artistWidth))) {
            this.artistScrollXPos = -this.screenWidth/2;
        }

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha*0.07 + ")";
        const textMetrics = ctx.measureText(this.titleScrollText);
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        const numRows = (this.screenHeight/textHeight) + 1;

        let line = "TITLE";
        for (let i = 0; i < numRows; i++) {
            if (line === "TITLE") {
                ctx.fillText(this.titleScrollText,this.titleScrollXPos,(((this.screenHeight/numRows)*i)-this.screenHeight/2 )+ textHeight/2);
                line = "ARTIST"
            } else if (line === "ARTIST") {
                ctx.fillText(this.artistScrollText,this.artistScrollXPos,(((this.screenHeight/numRows)*i)-this.screenHeight/2) + textHeight/2);
                line = "TITLE"
            }
        }

        ctx.restore();
    }

    drawAlbumArt(ctx, alpha) {
        const imageSize = 900;
    
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.trackInfo.albumArt, -imageSize/2, -500, imageSize, imageSize);
    
        // title
        ctx.font = "4rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
        //ctx.fillText(this.trackInfo.title, -450, 500);
        ctx.fillText(this.trackInfo.title, -ctx.measureText(this.trackInfo.title).width/2, 500);
        
        // artist
        ctx.font = "2.5rem " + this.font;
        ctx.fillText(this.trackInfo.artist, -ctx.measureText(this.trackInfo.artist).width/2, 560);
    
        ctx.restore();
    }
}