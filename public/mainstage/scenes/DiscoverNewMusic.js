import { DISCOVER_MUSIC_DURATION, FONT } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { AudioTransitioner } from "../utilites/AudioTransitioner.js";
import { getTrackInfo } from "../utilites/SpotifyPlayer.js";

export class DiscoverNewMusic_Module {
    constructor(params) {
        this.moduleType = "DiscoverNewMusic_Module";
        this.ctx = params.ctx;
        this.screenWidth = this.ctx.canvas.width;
        this.screenHeight = this.ctx.canvas.height;

        this.finalizeModule = false;
        this.moduleComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.endbuffertime = 3000;
        this.ready = false;

        this.playAttemptsRemaining = 10;
        this.autoPlayPending = true;

        this.trackId = "6KfoDhO4XUWSbnyKjNp9c4";
        this.trackInfo = undefined;
        this.audioTranistioner = undefined;
        this.canCall_audioTranistioner = true;
        this.playDuration = DISCOVER_MUSIC_DURATION;
    }

    async update(timestamp,timedelta) {
        let ctx = this.ctx;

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
            if (!this.audioTranistioner) this.audioTranistioner = new AudioTransitioner("SPOTIFY", this.trackId, {pos: pos});
        }

        if (this.audioTranistioner) {
            if (!this.audioTranistioner.complete && this.canCall_audioTranistioner) {
                this.audioTranistioner.update(timedelta).then(() => this.canCall_audioTranistioner = true);
                this.canCall_audioTranistioner = false;
            }
        }

        if (AUDIO_NOW_PLAYING?.id === this.trackId ) {
            this.ready = true;
        }

        if (this.ready && USER_INTERACTION_SET) {
            if (this.opacity < 1 && this.fadein) this.opacity += timedelta/1000;
            else if (this.fadein) this.fadein = false;
            this.drawScreen(ctx, this.opacity);
        } else if (!USER_INTERACTION_SET) {
            ctx.save();
            ctx.translate(this.screenWidth/2, this.screenHeight/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        }
    }

    drawScreen(ctx, alpha) {
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);

        ctx.save();
        ctx.translate(this.screenWidth/2, this.screenHeight/2);

        let textWidth;

        ctx.fillStyle = " rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4rem " + this.font;
        const text = "Discover New Music";
        textWidth = ctx.measureText(text).width;
        ctx.fillText(text, -textWidth/2, -600);

        this.drawAlbum(ctx, alpha);

        ctx.restore();
    }

    drawAlbum(ctx, alpha) {
        const imageSize = 900;
    
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.trackInfo.albumArt, -imageSize/2, -500, imageSize, imageSize);
    
        // title
        ctx.font = "3rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
        ctx.fillText(this.trackInfo.title, -450, 500);
        
        // artist
        ctx.font = "2rem " + this.font;
        ctx.fillText(this.trackInfo.artist, -450, 550);
    
        ctx.restore();
    }
}