let ctx;
let lasttime;
let title_opacity = 0;
let speedmultiplier = 10;
let waveset = [
{step: 0, wavelen: 1000, amp: 170, speed:300/1000, opacity: 0, plotdensity: 1}
,{step: 0, wavelen: 1000, amp: 100, speed:120/1000, opacity: 0, plotdensity: 1}
,{step: 0, wavelen: 1000, amp: 100, speed:200/1000, opacity: 0, plotdensity: 0.9}
,{step: 0, wavelen: 1000, amp: 50, speed:60/1000, opacity: 0, plotdensity: 1}
]
let title_fadein_request;

function startup_animation(context) {
    ctx = context;
    title_fadein_request = window.requestAnimationFrame(title_fadein);
}

function title_fadein(timestamp) {
    if (!(lasttime === undefined)) {
        let diff = (timestamp-lasttime)/1000;

        title_opacity += diff;
        drawTitle(title_opacity)
    }
    lasttime = timestamp;
   
    if (title_opacity > 1) {
        window.cancelAnimationFrame(title_fadein_request);
        window.requestAnimationFrame(sinewave);
    } else {
        window.requestAnimationFrame(title_fadein);
    }
}

function drawTitle (opacity) {
    let x = ctx.canvas.width/4;
    let y = ctx.canvas.height/2;
    let text = "Karaoke Machine"
    ctx.font="10rem Arial";
    ctx.shadowColor="black";

    // clear previous text
    ctx.fillStyle="black"
    ctx.fillText(text, x, y);

    //ctx.fillStyle = "rgba(255, 0, 0, 1)"; 
    //let width = Math.ceil(ctx.measureText(text).width);
    //let height = Math.ceil(ctx.measureText(text).height);
    //let rootFontSize = getComputedStyle(document.documentElement).fontSize;
    //console.log(rootFontSize);

    //ctx.fillRect(x, y, width, 100);
    
    ctx.shadowBlur=10;
    ctx.strokeText(text,x, y);
    ctx.fillStyle = "rgba(255, 255, 255, " + opacity + ")"; 
    ctx.fillText(text,x, y);
}

function plotSine(xOffset, wavelength, amplitude, opacity) {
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
}

function dotSine(xOffset, wavelength, amplitude, opacity,plotdensity) {
    let width = ctx.canvas.width;
    let height = ctx.canvas.height;
    let frequency = (2*Math.PI)/wavelength

    x_step = width/(plotdensity*100)
    let x = x_step/2;
    let y = 0;
    while (x < width) {
        y = amplitude * Math.sin((x+xOffset)*frequency) + height/2.15;
        drawPoint(x,y,opacity)
        x += x_step;
    }
}

function drawPoint(x,y,opacity) {            
    console.log("drawing point at" + x + ", " + y)
    var radius = 2.5;
    ctx.beginPath();

    ctx.fillStyle = "rgba(255, 255, 255, " + opacity + ")"; 
    ctx.arc(x, y, radius, 0, 2 * Math.PI);

    ctx.fill();
    ctx.stroke();
}

function sinewave(timestamp) {
    let width = ctx.canvas.width;
    let height = ctx.canvas.height;

    ctx.clearRect(0, 0, width, height);
    
    let timediff = timestamp - lasttime;

    for (let wave of waveset) {
        let opac_diff = timediff/2500;
        let step_diff = timediff * wave.speed * speedmultiplier;
        
        wave.step -= step_diff;
        wave.opacity += opac_diff;

        //plotSine(wave.step,wave.wavelen,wave.amp,wave.opacity);
        if (wave.plotdensity == 1) plotSine(wave.step,wave.wavelen,wave.amp,wave.opacity);
        else dotSine(wave.step,wave.wavelen,wave.amp,wave.opacity,wave.plotdensity);
    }
    drawTitle (1);
   
    if (speedmultiplier > 1) speedmultiplier -= timediff*(10/2500);
    else speedmultiplier = 1;

    lasttime = timestamp;
    window.requestAnimationFrame(sinewave);
}
