import { VERSION, FONT } from "../../shared/settings.js";

let ctx;

export class Startup_Module {
    constructor( params ) {
        this.sceneType = "Startup";
        this.params = params;
        ctx = params.ctx;

        this.ready = true;
        this.sceneComplete = false;
        this.fadeout = false;
        this.title_opacity = 0;
        this.peripheral_opacity = 0;
        this.speedmultiplier = 10;
        this.showSessionStatus = false;
        this.statusMessage = {
            opacity: 0,
            current: "",
            new: "",
            pulse: true,
            fadetime: 1000,
            downstroke: false
        };
        this.waveset = [
            {step: 0, wavelen: 1000, amp: 170, speed:300/1000, opacity: 0, plotdensity: 1}
            ,{step: 0, wavelen: 1000, amp: -100, speed:120/1000, opacity: 0, plotdensity: 1}
            ,{step: 0, wavelen: 1000, amp: 100, speed:200/1000, opacity: 0, plotdensity: 0.05}
            ,{step: 0, wavelen: 1000, amp: -50, speed:60/1000, opacity: 0, plotdensity: 1}
            ]
    }

    drawTitle (timedelta) {
        ctx.save();

        let title = "Karaoke Machine"
        ctx.font="10rem " + FONT;
        ctx.shadowColor="black";

        if (!this.fadeout && this.title_opacity < 1) this.title_opacity += (1/1000)*timedelta;
        else if (this.fadeout && this.title_opacity > 0) this.title_opacity -= (1/2000)*timedelta;

        // clear previous text
        const textWidth = ctx.measureText(title).width;
        ctx.globalCompositeOperation = 'xor';
        ctx.fillText(title, -textWidth/2, 0);
        
        ctx.shadowBlur=10;
        ctx.fillStyle = "rgba(255, 255, 255, " + this.title_opacity + ")"; 
        ctx.fillText(title, -textWidth/2, 0);
        ctx.restore();
    }

    drawPeripherals(timedelta) {
        ctx.save();

        if (!this.fadeout && this.peripheral_opacity < 1) this.peripheral_opacity += (1/500)*timedelta;
        else if (this.fadeout && this.peripheral_opacity > 0) this.peripheral_opacity -= (1/2000)*timedelta;

        ctx.font="2rem " + FONT;
        ctx.shadowBlur=0;
        
        const sessionToken = this.params.sessionToken;
        const text = sessionToken + " | " + VERSION;
        const textWidth = ctx.measureText(text).width;
        ctx.fillStyle = "rgba(255, 255, 255, " + this.peripheral_opacity + ")";
        ctx.fillText(text,(ctx.canvas.width/2)-textWidth-50, (ctx.canvas.height/2)-50);

        ctx.fillText("Powered by:", 50-ctx.canvas.width/2, (ctx.canvas.height/2)-50);
        ctx.restore();
    }

    plotSine(xOffset, wavelength, amplitude, opacity) {
        ctx.save();
        let width = ctx.canvas.width;
        let height = ctx.canvas.height;
        let frequency = (2*Math.PI)/wavelength

        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255, 255, 255, " + opacity + ")"; 
        
        let x = 0;
        let y = 0;
        while (x < width) {
            y = amplitude * Math.sin((x+xOffset)*frequency) + height/2.15;
            ctx.lineTo(x, y);
            x++;
        }
        ctx.stroke();
        ctx.restore();
    }

    dotSine(xOffset, wavelength, amplitude, opacity, plotdensity) {
        let width = ctx.canvas.width;
        let height = ctx.canvas.height;
        let frequency = (2*Math.PI)/wavelength

        let x_step = width/(width*plotdensity);
        x_step = 1/plotdensity;
        let x = x_step/2;
        let y = 0;
        while (x < width) {
            y = amplitude * Math.sin((x+xOffset)*frequency) + height/2.15;
            this.drawPoint(x,y,opacity)
            x += x_step;
        }
    }

    drawPoint(x,y,opacity) {    
        ctx.save();        
        var radius = 2.5;
        ctx.beginPath();

        ctx.fillStyle = "rgba(255, 255, 255, " + opacity + ")"; 
        ctx.arc(x, y, radius, 0, 2 * Math.PI);

        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    sinewave(timedelta) {
        ctx.save();
        ctx.translate(-ctx.canvas.width/2, -ctx.canvas.height/2);

        for (let wave of this.waveset) {
            const opac_diff = (1/2000) * timedelta;
            const step_diff = timedelta * wave.speed * this.speedmultiplier;

            wave.step -= step_diff;
            
            if (!this.fadeout && wave.opacity < 1) wave.opacity += opac_diff;
            else if (this.fadeout && wave.opacity > 0) wave.opacity -= opac_diff;

            if (wave.plotdensity > 0.2) this.plotSine(wave.step, wave.wavelen, wave.amp, wave.opacity);
            else this.dotSine(wave.step, wave.wavelen, wave.amp, wave.opacity, wave.plotdensity);
        }
    
        if (!this.fadeout && this.speedmultiplier > 1) this.speedmultiplier = Math.max(1,this.speedmultiplier-timedelta*(10/2500));
        else if (this.fadeout && this.speedmultiplier < 10) this.speedmultiplier = Math.min(10,this.speedmultiplier+timedelta*(10/2500));

        if (this.speedmultiplier <= 1) this.showSessionStatus = true;

        ctx.restore();
    }

    drawStatusSessionStatus(timedelta) {
        if (this.showSessionStatus) {
            ctx.save();

            if (!STAGE_MASTER_JOINED) this.statusMessage.new = "Waiting on stage master to join";
            else if (!WEB_PLAYER_READY) this.statusMessage.new = "Initializing audio player";
            else if (!SERVER_READY) this.statusMessage.new = "Waiting on server";
            else if (!USER_INTERACTION_SET) this.statusMessage.new = "Click to start";

            const faderate = 1/this.statusMessage.fadetime;

            if (this.statusMessage.current !== this.statusMessage.new) {
                if (this.statusMessage.opacity > 0) this.statusMessage.opacity -= (faderate)*timedelta;
                else this.statusMessage.current = this.statusMessage.new;
            } else if (!this.fadeout && this.statusMessage.pulse) {
                if (this.statusMessage.downstroke) {
                    this.statusMessage.opacity -= (faderate)*timedelta;
                    if (this.statusMessage.opacity <= 0) this.statusMessage.downstroke = false;
                } else {
                    this.statusMessage.opacity += (faderate)*timedelta;
                    if (this.statusMessage.opacity >= 1) this.statusMessage.downstroke = true;
                }
            } else if (!this.fadeout && this.statusMessage.opacity < 1) this.statusMessage.opacity += (faderate)*timedelta;
            else if (this.fadeout && this.statusMessage.opacity > 0) this.statusMessage.opacity -= (1/2000)*timedelta;

            ctx.font = "3rem " + FONT;
            ctx.fillStyle = " rgba(255, 255, 255, " + this.statusMessage.opacity + ")"; 
            const textWidth = ctx.measureText(this.statusMessage.current).width;
            ctx.fillText(this.statusMessage.current, -textWidth/2, 400);

            ctx.restore();
        }
    }

    canStartSession() {
        return STAGE_MASTER_JOINED && USER_INTERACTION_SET && SERVER_READY && WEB_PLAYER_READY;
    }

    async update(timestamp, timedelta) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.save();

        ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2);

        if (!this.fadeout && this.title_opacity < 1) this.drawTitle(timedelta);
        else {
            this.drawStatusSessionStatus(timedelta);
            this.drawPeripherals(timedelta);
            this.sinewave(timedelta);
            this.drawTitle(timedelta);
            if (this.canStartSession()) this.fadeout = true;
        }

        if (this.title_opacity <= 0) this.sceneComplete = true;

        ctx.restore();
    };
}