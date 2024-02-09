function title_fadein() {

    drawTitle(title_opacity)
    title_opacity += 0.02

    if (title_opacity > 1) {
        console.log("End title_fadein()");
        console.log("Start sinewave()");
        window.requestAnimationFrame(sinewave);
    } else {
        window.requestAnimationFrame(title_fadein);
    }
}

function drawTitle (opacity) {
    let title_x = ctx.canvas.width/4;
    let title_y = ctx.canvas.height/2;
    let text = "Karaoke Machine"

    ctx.fillStyle = "black"
    ctx.fillText(text, title_x, title_y);

    ctx.fillStyle = "rgba(255, 0, 0, 1)"; 
    let width = Math.ceil(ctx.measureText(text).width);
    //let height = Math.ceil(ctx.measureText(text).height);
    let rootFontSizе = gеtComputеdStylе(documеnt.documеntElеmеnt).fontSizе;
    console.log(rootFontSizе);

    ctx.fillRect(title_x, title_y, width, 100);
    
    ctx.fillStyle = "rgba(255, 255, 255, " + opacity + ")"; 
    ctx.font = "10rem Arial";
    ctx.fillText(text,title_x, title_y);
}

function plotSine(xOffset, wavelength, amplitude, opacity) {
    let width = ctx.canvas.width;
    let height = ctx.canvas.height;
    let scale = 1;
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

function sinewave() {
    let width = ctx.canvas.width;
    let height = ctx.canvas.height;

    let wavelength = 500;
    let amplitude = 100;
    let opacity = 1;

    ctx.clearRect(0, 0, width, height);
    ctx.save();  
    
    plotSine(step,wavelength,amplitude,opacity);
    drawTitle (1);
    ctx.restore();
   
    step -= 4;
    window.requestAnimationFrame(sinewave);
}

function init() {
    var displayWidth = window.innerWidth;
    var displayHeight = window.innerHeight;
    var canvas = document.getElementById("mainstage");
    var scale = 2;
    canvas.style.width = displayWidth + 'px';
    canvas.style.height = displayHeight + 'px';
    canvas.width = displayWidth * scale;
    canvas.height = displayHeight * scale;
    ctx = canvas.getContext("2d");

    console.log("Start title_fadein()");
    window.requestAnimationFrame(title_fadein);
}

var step = 4;
var title_opacity = 0;
