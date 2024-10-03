import {DEBUG_MODE} from "../../config.js";
import { StageManager } from "./stage_manager.js";

// set up 
const displayWidth = window.innerWidth;
const displayHeight = window.innerHeight;
const scale = 2;

const canvas = document.getElementById("mainstage");
canvas.style.width = displayWidth + 'px';
canvas.style.height = displayHeight + 'px';
canvas.width = displayWidth * scale;
canvas.height = displayHeight * scale;
const ctx = canvas.getContext("2d");

//document.cookie = "karaokemachine=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";

let stageManager = new StageManager(ctx,document);

let nowPlaying = undefined;

let lasttime = undefined;
function loop (timestamp) {
    if (nowPlaying === undefined) {
        nowPlaying = stageManager.getNextSequence();
        if (DEBUG_MODE && (nowPlaying !== undefined)) console.log("Playing module: " + nowPlaying.moduleType);
    
    } else if (lasttime !== undefined) {
        let timedelta = timestamp - lasttime;
        
        if (nowPlaying.moduleComplete) {
            if (DEBUG_MODE) console.log("Module complete: " + nowPlaying.moduleType);
            //if (nowPlaying.moduleType == "Lobby_Module") users = nowPlaying.users; // get the users list from the lobby module if we just finished playing that one
            nowPlaying = stageManager.getNextSequence();
            if (DEBUG_MODE && !(nowPlaying === undefined)) console.log("Playing module: " + nowPlaying.moduleType);
        }
        else nowPlaying.update(timestamp,timedelta);
    }

    if (stageManager.continueProgram()) window.requestAnimationFrame(loop);
    else if (DEBUG_MODE) console.log("End of code reached");

    lasttime = timestamp;
};

// start the loop with the first iteration
window.requestAnimationFrame(loop);