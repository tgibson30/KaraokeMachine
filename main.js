import * as config from "./config.js";
import { StageManager } from "./stage_manager.js";

// set up 
var displayWidth = window.innerWidth;
var displayHeight = window.innerHeight;
var canvas = document.getElementById("mainstage");
var scale = 2;
canvas.style.width = displayWidth + 'px';
canvas.style.height = displayHeight + 'px';
canvas.width = displayWidth * scale;
canvas.height = displayHeight * scale;
let context = canvas.getContext("2d");

let stageManager = new StageManager(context);
let nowPlaying = stageManager.getNextSequence();

function loop (timestamp) {
    if (nowPlaying.animationComplete) nowPlaying = stageManager.getNextSequence();

    if (!(nowPlaying === undefined)) window.requestAnimationFrame(loop);
    else if (config.DEBUG_MODE) console.log("End of code reached");
};

// start the loop with the first iteration
window.requestAnimationFrame(loop);