import { VERSION, DEBUG_MODE, FONT } from "../../../config.js";

var self;
let ctx;
let font = FONT;
let lasttime;
let timer = 0;
let phase = "fade_in";
let peripherals_lasttime;
let title_opacity = 0;
let peripheral_opacity = 0;
let speedmultiplier = 10;
let title_fadein_request;
let peripheralsdrawn = false;
let waveset = [
    {step: 0, wavelen: 1000, amp: 170, speed:300/1000, opacity: 0, plotdensity: 1}
    ,{step: 0, wavelen: 1000, amp: -100, speed:120/1000, opacity: 0, plotdensity: 1}
    ,{step: 0, wavelen: 1000, amp: 100, speed:200/1000, opacity: 0, plotdensity: 0.05}
    ,{step: 0, wavelen: 1000, amp: -50, speed:60/1000, opacity: 0, plotdensity: 1}
    ]

export class Startup_Module {
    constructor( context ) {
        this.moduleType = "Startup_Module";
        //if (DEBUG_MODE) console.log("Playing module: " + this.moduleType);

        ctx = context;
        self = this;
        title_fadein_request = window.requestAnimationFrame(self.title_fadein);
        this.moduleComplete = false;
    }

    title_fadein(timestamp) {
        if (!(lasttime === undefined)) {
            let diff = (timestamp-lasttime)/1000;

            title_opacity += diff;
            self.drawTitle(title_opacity)
        }
        lasttime = timestamp;
    
        if (title_opacity > 1) {
            window.cancelAnimationFrame(title_fadein_request);
            //sinewave_playback_request = window.requestAnimationFrame(self.sinewave);
            window.requestAnimationFrame(self.sinewave);
        } else {
            window.requestAnimationFrame(self.title_fadein);
        }
    }

    drawTitle (opacity) {
        ctx.save();
        let text = "Karaoke Machine"
        let x = ctx.canvas.width/4;
        let y = ctx.canvas.height/2;
        ctx.font="10rem "+font;
        ctx.shadowColor="black";

        // clear previous text
        ctx.fillStyle="black"
        ctx.fillText(text, x, y);
        
        ctx.shadowBlur=10;
        ctx.fillStyle = "rgba(255, 255, 255, " + opacity + ")"; 
        ctx.fillText(text,x, y);
        ctx.restore();
    }

    peripherals_fadein(timestamp) {
        if (!(peripherals_lasttime === undefined)) {
            let diff = timestamp - lasttime;

            peripheral_opacity += diff/500;
            self.drawPeripherals(peripheral_opacity);

            if (peripheral_opacity == 1) peripheralsdrawn = true;
        }
        peripherals_lasttime = timestamp;
    }

    drawPeripherals(opacity) {
        ctx.save();
        ctx.font="2rem "+font;
        ctx.shadowBlur=0;

        // clear previous text
        ctx.fillStyle="black"
        ctx.fillText(VERSION,ctx.canvas.width-150, ctx.canvas.height-50);
        ctx.fillText("Powered by:",(ctx.canvas.width/2)-50, ctx.canvas.height-50);
        
        ctx.fillStyle = "rgba(255, 255, 255, " + opacity + ")";
        ctx.fillText(VERSION,ctx.canvas.width-150, ctx.canvas.height-50);

        ctx.fillText("Powered by:",ctx.canvas.width/3, ctx.canvas.height-50);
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
            self.drawPoint(x,y,opacity)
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

    sinewave(timestamp) {
        let width = ctx.canvas.width;
        let height = ctx.canvas.height;

        ctx.clearRect(0, 0, width, height);
        
        let timediff = timestamp - lasttime;
        timer += timediff;

        for (let wave of waveset) {
            let opac_diff = timediff/2000;
            let step_diff = timediff * wave.speed * speedmultiplier;

            wave.step -= step_diff;
            
            if (phase == "fade_in" && wave.opacity < 1) wave.opacity += opac_diff;
            else if (phase == "fade_out" && wave.opacity > 0) wave.opacity -= opac_diff;

            if (wave.plotdensity > 0.2) self.plotSine(wave.step,wave.wavelen,wave.amp,wave.opacity);
            else self.dotSine(wave.step,wave.wavelen,wave.amp,wave.opacity,wave.plotdensity);
        }
        
        if (phase == "fade_in") self.drawTitle(1);
        else if (phase == "fade_out") {
            let diff = timediff/2000;
            title_opacity -= diff;
            self.drawTitle(title_opacity);
            if (title_opacity <= 0) {
                self.moduleComplete = true;
                //if (DEBUG_MODE) console.log("Module complete: Startup");
            }
        }
    
        if (speedmultiplier > 1) speedmultiplier -= timediff*(10/2500);
        else speedmultiplier = 1;

        if (speedmultiplier == 1 && phase == "fade_in" && !peripheralsdrawn) self.peripherals_fadein(timestamp);
        else if (speedmultiplier == 1 && phase == "fade_in") self.drawPeripherals(1);
        else if (speedmultiplier == 1 && phase == "fade_out") self.drawPeripherals(title_opacity);

        lasttime = timestamp;
        
        if (timer >= 5000 && phase == "fade_in") phase = "fade_out";
        
        if (!self.moduleComplete) window.requestAnimationFrame(self.sinewave);
        //if (DEBUG_MODE && self.moduleComplete) console.log("Module complete: Startup");
    }

    update() {};
}