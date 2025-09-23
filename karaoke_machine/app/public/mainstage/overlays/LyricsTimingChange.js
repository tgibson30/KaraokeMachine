import { FONT } from "../../shared/settings.js";

export class LyricsTimingChange {
    constructor (ctx, pos, curOffset) {
        this.ctx = ctx;
        this.pos = pos;
        this.curOffset = curOffset;

        this.color = "255, 255, 255";
        this.fadeIn = true;
        this.phase = 0;
        this.duration = 1500;
        this.playIconSpacing = 0;
        this.playIconSize = 64;
        this.lyricsTimerIconSize = 84;
        this.font = FONT;
        this.fontSize = 3;

        this.displayText = (curOffset < 0?"-":"+") + Math.abs(curOffset) + "ms";

        this.playIcon = new Image();
        this.playIcon.src = '/assets/mingcute--play-fill.png';
        this.lyricsTimerIcon = new Image();
        this.lyricsTimerIcon.src = '/assets/solar--sort-by-time-outline.png';
        this.alphas = {lt: 1, pi0: 0, pi1: 0, pi2: 0};

        this.animationComplete = false;
    }

    update(timedelta) {
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(this.pos.x, this.pos.y);

        if (this.phase < 1) this.phase = Math.min(this.phase + 2*timedelta/this.duration, 1);

        if (this.phase <= 0.5) this.alphas.lt = this.mapRange(this.phase, 0, 0.5, 0, 1);
        else this.alphas.lt = this.mapRange(this.phase, 0.5, 1, 1, 0);

        // draw time icon and current time offset
        ctx.globalAlpha = this.alphas.lt;
        ctx.drawImage(this.lyricsTimerIcon, -50, 20, this.lyricsTimerIconSize, this.lyricsTimerIconSize);
        ctx.font = this.fontSize + "rem " + this.font;
        ctx.fillStyle = "rgb(" + this.color + ")";
        ctx.fillText(this.displayText, this.lyricsTimerIconSize - 40, this.lyricsTimerIconSize - 5);


        // draw the play icons only if we are at a non zero offset
        if (this.curOffset !== 0) {
            // generate alphas based on where we are in the phase
            if (this.phase > 0.2 && this.phase <= 0.3) this.alphas.pi0 = this.mapRange(this.phase, 0.2, 0.3, 0, 1);
            else if (this.phase > 0.3 && this.phase <= 0.7) this.alphas.pi0 = 1;
            else if (this.phase > 0.7 && this.phase <= 0.8) this.alphas.pi0 = this.mapRange(this.phase, 0.7, 0.8, 1, 0);
            else this.alphas.pi0  = 0;

            if (this.phase > 0.3 && this.phase <= 0.4) this.alphas.pi1 = this.mapRange(this.phase, 0.3, 0.4, 0, 1);
            else if (this.phase > 0.4 && this.phase <= 0.8) this.alphas.pi1 = 1;
            else if (this.phase > 0.8 && this.phase <= 0.9) this.alphas.pi1 = this.mapRange(this.phase, 0.8, 0.9, 1, 0);
            else this.alphas.pi1  = 0;

            if (this.phase > 0.4 && this.phase <= 0.5) this.alphas.pi2 = this.mapRange(this.phase, 0.4, 0.5, 0, 1);
            else if (this.phase > 0.5 && this.phase <= 0.9) this.alphas.pi2 = 1;
            else if (this.phase > 0.9 && this.phase <= 1) this.alphas.pi2 = this.mapRange(this.phase, 0.9, 1, 1, 0);
            else this.alphas.pi2  = 0;

            if (this.curOffset < 0) {
                ctx.scale(-1, 1);
                ctx.translate(-180, 0);
            }

            ctx.globalAlpha = this.reverse?this.alphas.pi2:this.alphas.pi0;
            ctx.drawImage(this.playIcon, 0, 100, this.playIconSize, this.playIconSize);
            ctx.globalAlpha = this.alphas.pi1;
            ctx.drawImage(this.playIcon, this.playIconSize + this.playIconSpacing, 100, this.playIconSize, this.playIconSize);
            ctx.globalAlpha = this.reverse?this.alphas.pi0:this.alphas.pi2;
            ctx.drawImage(this.playIcon, 2*(this.playIconSize + this.playIconSpacing), 100, this.playIconSize, this.playIconSize);
        }

        if (this.phase >= 1) this.animationComplete = true;

        ctx.restore();
    }

    mapRange(value, inMin, inMax, outMin, outMax) {
        // Calculate the percentage of the value within the input range
        const percentage = (value - inMin) / (inMax - inMin);
      
        // Apply that percentage to the output range
        const mappedValue = percentage * (outMax - outMin) + outMin;
      
        return mappedValue;
    }
}