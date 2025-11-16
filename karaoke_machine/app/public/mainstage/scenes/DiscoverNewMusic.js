import { DISCOVER_MUSIC_DURATION, FONT } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { getTrackInfo } from "../utilities/SpotifyPlayer.js";

export class DiscoverNewMusic_Module {
    constructor(params) {
        this.sceneType = "DiscoverNewMusic";
        this.ctx = params.ctx;

        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadeinPhase = true;
        this.fadeout = (params?.fadeout !== undefined)?params.fadeout:true;
        this.opacity = 0;
        this.flyoutPhase = 0;
        this.ready = false;

        this.trackId = params.trackId;
        this.trackInfo = undefined;
        this.playTimeout = DISCOVER_MUSIC_DURATION;

        this.titleScrollText = "";
        this.artistScrollText = "";
        this.titleScrollXPos = 0;
        this.artistScrollXPos = 0;

        this.easeInOutFunc = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    async update(timestamp, timedelta) {
        if (!this.ready) {
            await this.setupScene(timestamp, timedelta);
            return;
        }

        if (this.opacity < 1 && this.fadeinPhase) this.opacity += timedelta/1500;
        else if (this.fadeinPhase) {
            this.fadeinPhase = false;
        } else if (this.finalizeScene && !this.fadeout && this.flyoutPhase < 1) {
            this.flyoutPhase += timedelta/1000;
        } else if (this.finalizeScene && this.fadeout && this.opacity > 0) {
            this.opacity = Math.max(this.opacity - timedelta/1500, 0);
        }

        this.drawScreen(this.opacity, timedelta);

        this.playTimeout -= timedelta;
        if (this.playTimeout <= 0 && !this.finalizeScene) {
            this.finalizeScene = true;
        } else if (this.finalizeScene && ((!this.fadeout && this.flyoutPhase >= 1) || (this.fadeout && this.opacity <= 0))) {
            this.sceneComplete = true;
        }
    }

    async setupScene(timestamp, timedelta) {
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
            const startPos = Math.floor(this.trackInfo.duration*0.25);
            AUDIO_MANAGER.setTrack(this.trackId, "WEB_PLAYER", {startPos: startPos, fadeTime:0});
        }

        if (AUDIO_MANAGER.ready && AUDIO_MANAGER.volume >= 0.25) this.ready = true;

        if (!USER_INTERACTION_SET) {
            ctx.save();
            ctx.translate(this.ctx.canvas.width/2, this.ctx.canvas.height/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        }
    }

    drawScreen (alpha, timedelta) {
        const ctx = this.ctx
        ctx.save();

        if (!this.fadeout) {
            const u = this.easeInOutFunc(this.flyoutPhase);
            const offset = Math.max(this.ctx.canvas.width, this.ctx.canvas.height) * u;
            ctx.translate(0, -offset);
        }

        ctx.clearRect(0,0,this.ctx.canvas.width,this.ctx.canvas.height);
        ctx.translate(this.ctx.canvas.width/2, this.ctx.canvas.height/2);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.filter = "blur(200px)";
        ctx.drawImage(this.trackInfo.albumArt, -this.ctx.canvas.width/2, -this.ctx.canvas.width/2, this.ctx.canvas.width, this.ctx.canvas.width);
        ctx.fillStyle = "rgba(0, 0, 0, " + alpha*0.10 + ")";
        ctx.fillRect(-this.ctx.canvas.width/2, -this.ctx.canvas.width/2, this.ctx.canvas.width, this.ctx.canvas.width)
        ctx.restore();

        this.drawTextParallax(ctx, alpha, timedelta);

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "6rem " + this.font;
        //const text = "Discover New Music";
        const text = "Reconnect With Your Music";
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

        const Ntitle = Math.ceil(this.ctx.canvas.width/titleWidth);
        const Nartist = Math.ceil(this.ctx.canvas.width/artistWidth);

        // the generation of the scroll text only needs to be done once
        if (!this.titleScrollText || !this.artistScrollText) {
            for (let i = 0; i < (Ntitle * 2) + 1; i++) {
                this.titleScrollText = this.titleScrollText + this.trackInfo.title + " ";
            }
            for (let i = 0; i < (Nartist * 2) + 1; i++) {
                this.artistScrollText = this.artistScrollText + this.trackInfo.artist + " ";
            }

            this.titleScrollXPos = -this.ctx.canvas.width/2 - (Ntitle * titleWidth);
            this.artistScrollXPos = -this.ctx.canvas.width/2;
        }

        this.titleScrollXPos += (this.ctx.canvas.width/scrollFilghtTime)*timedelta;
        if (this.titleScrollXPos >= -this.ctx.canvas.width/2) {
            this.titleScrollXPos = -this.ctx.canvas.width/2 - (Ntitle * titleWidth);
        }

        this.artistScrollXPos -= (this.ctx.canvas.width/scrollFilghtTime)*timedelta;
        if (this.artistScrollXPos <= (-this.ctx.canvas.width/2 - (Nartist * artistWidth))) {
            this.artistScrollXPos = -this.ctx.canvas.width/2;
        }

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha*0.07 + ")";
        ctx.strokeStyle = "rgba(255, 255, 255, " + alpha*0.07 + ")";
        ctx.lineWidth = 15;
        const textMetrics = ctx.measureText(this.titleScrollText);
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        const numRows = (this.ctx.canvas.height/textHeight) + 1;

        let line = "TITLE";
        for (let i = 0; i < numRows; i++) {
            if (line === "TITLE") {
                ctx.fillText(this.titleScrollText,this.titleScrollXPos,(((this.ctx.canvas.height/numRows)*i)-this.ctx.canvas.height/2 )+ textHeight/2);
                line = "ARTIST"
            } else if (line === "ARTIST") {
                ctx.strokeText(this.artistScrollText,this.artistScrollXPos,(((this.ctx.canvas.height/numRows)*i)-this.ctx.canvas.height/2) + textHeight/2);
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
        ctx.fillText(this.trackInfo.title, -ctx.measureText(this.trackInfo.title).width/2, 500);
        
        // artist
        ctx.font = "2.5rem " + this.font;
        ctx.fillText(this.trackInfo.artist, -ctx.measureText(this.trackInfo.artist).width/2, 560);
    
        ctx.restore();
    }
}