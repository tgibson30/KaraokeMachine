import config from "../../shared/client_config.json" with { type: 'json' };
import { BACKGROUND_COLOR, DEBUG_MODE, FONT } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";

export class VideoPlayer_Scene {
    constructor(params) {
        this.sceneType = "video_player";
        this.ctx = params.ctx;
        this.errFlag = false;
        this.errMsg = undefined;

        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 1;
        this.endbuffertime = 3000;
        this.ready = false;

        YOUTUBEIFRAMEPLAYER.loadVideoById(params.videoId);
        AUDIO_MANAGER.setTrack(null, "SILENCE");
    }

    async update(timestamp, timedelta) {
        if (!this.ready) {
            await this.setupScene(timestamp, timedelta);
            return;
        }

        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/1000;
        else if (this.fadein) {
            this.showVideoPlayer();
            this.fadein = false;
        } else if (this.finalizeScene && this.opacity > 0) {
            this.opacity = Math.max(this.opacity - timedelta/1500, 0);
        }

        // this.timer = Math.max(this.timer - timedelta,0);
        // console.log(this.timer);
        // if (this.timer <= 0 && !this.videoUpdated) {
        //     this.changeVideo();
        //     this.videoUpdated = true;
        // }

        this.drawScreen(this.opacity, timedelta);

        if ((this.videoEnded() || SKIP_SCENE) && !this.finalizeScene) {
            // handle exiting video player
            this.finalizeScene = true;
            YOUTUBEIFRAMEPLAYER.stopVideo();
            this.hideVideoPlayer();
        } else if (this.finalizeScene && this.opacity <= 0) {
            this.sceneComplete = true;
            SKIP_SCENE = false;
        }
    }

    async setupScene(timestamp, timedelta) {
        const ctx = this.ctx;

        if (!USER_INTERACTION_SET) {
            ctx.save();
            ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        } else if (YOUTUBEIFRAMEPLAYERREADY && AUDIO_MANAGER.transitionComplete) {
            this.ready = true;
            this.showVideoPlayer();
            YOUTUBEIFRAMEPLAYER.playVideo();
        }
    }

    drawScreen (alpha, timedelta) {
        const ctx = this.ctx
        ctx.clearRect(0,0,ctx.canvas.width, ctx.canvas.height);

        ctx.save();
        ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2);
        ctx.globalAlpha = alpha;

        this.drawBackgroundElements();

        ctx.restore();
    }

    drawBackgroundElements() {
        const ctx = this.ctx;
        ctx.save();

        const dot1 = {x: 0, y: 0, r: ctx.canvas.height*0.8};

        const gradient1 = ctx.createRadialGradient(dot1.x, dot1.y, 25, dot1.x, dot1.y, dot1.r);
        gradient1.addColorStop(0, "rgba(0, 255, 208, 0.5)");
        gradient1.addColorStop(1, BACKGROUND_COLOR);

        ctx.beginPath();
        ctx.arc(dot1.x, dot1.y,dot1.r,0,2*Math.PI);
        ctx.fillStyle = gradient1;
        ctx.fill();

        ctx.restore();
    }

    showVideoPlayer() {
        document.getElementById("player").style.display = "inline";
    }
    hideVideoPlayer() {
        document.getElementById("player").style.display = "none";
    }
    videoEnded() {
        if (YOUTUBEIFRAMEPLAYER) return YOUTUBEIFRAMEPLAYERSTATUS === 0; // 0 = ended
        else return false;
    }
}