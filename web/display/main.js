import {DEBUG_MODE} from "./config.js";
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
if (DEBUG_MODE) console.log("Playing module: " + nowPlaying.moduleType);
let users;

let lasttime;

function loop (timestamp) {
    if(!(lasttime === undefined)) {
        let timedelta = timestamp - lasttime;
        
        if (nowPlaying.moduleComplete) {
            if (DEBUG_MODE) console.log("Module complete: " + nowPlaying.moduleType);
            if (nowPlaying.moduleType == "Lobby_Module") users = nowPlaying.users; // get the users list from the lobby module if we just finished playing that one
            nowPlaying = stageManager.getNextSequence();
            if (DEBUG_MODE && !(nowPlaying === undefined)) console.log("Playing module: " + nowPlaying.moduleType);
        }
        else nowPlaying.update(timestamp,timedelta);
    }


    lasttime = timestamp;
    if (!(nowPlaying === undefined)) window.requestAnimationFrame(loop);
    else if (DEBUG_MODE) console.log("End of code reached");
};

// start the loop with the first iteration
window.requestAnimationFrame(loop);