import { DEBUG_MODE } from "../shared/settings.js";
import { StageServer } from "./stage_server.js";
import { getModuleObj } from "./utilites/getModuleObj.js";

// canvas set up 
const displayWidth = window.innerWidth;
const displayHeight = window.innerHeight;
const canvas = document.getElementById("root");
canvas.style.width = displayWidth + 'px';
canvas.style.height = displayHeight + 'px';
const scale = 2;
canvas.width = displayWidth * scale;
canvas.height = displayHeight * scale;
const ctx = canvas.getContext("2d");

let initializePending = true;
let updateModuleFlag = false;
let continueLoop = true;
let stopRequest = false;
let errFlag = false;
let errMsg = "";

const params = {
    ctx: ctx
}

const server = new StageServer(document);

let nowPlaying = undefined;
let lasttime = undefined;
let timedelta = undefined;

function loop (timestamp) {
    if (!lasttime) lasttime = timestamp;

    if (nowPlaying) {
        if ( !nowPlaying.moduleComplete ) {
            timedelta = timestamp - lasttime;
            nowPlaying.update(timestamp, timedelta);
        } else if (nowPlaying.moduleComplete && server.requestResolved()) {
            if (DEBUG_MODE) console.log("Module complete: " + nowPlaying.moduleType);
            if (stopRequest) {
                if (DEBUG_MODE) console.log("Program signaled to stop");
                continueLoop = false;
            } else if (!errFlag && !updateModuleFlag) {
                server.requestNextModule();
                updateModuleFlag = true;
            }
        }
    } else if (server.initialized() && initializePending) {
        params.sessionToken = server.getSessionToken();

        //if there was a module saved in session storage, we might have have restarted the browser. In that case check with the server to get current session
        if(server.getModule()) server.requestCurrentModule();
        else server.requestNextModule();
        if (server.error()) nowPlaying = signalError(server.errorMsg());

        updateModuleFlag = true;
        initializePending = false;
    }

    if (updateModuleFlag && server.moduleReady() && !errFlag) {
        if (server.error()) {
            nowPlaying = signalError(server.errorMsg());
            if (DEBUG_MODE) console.log("Error detected from server!",server.error());
        } else if (server.stopProgram()) {
            stopRequest = true;
            if (DEBUG_MODE) console.log("Stop signal detected from server!");
        } else {
            if (server.getModule() === "startup") restartSession();
            nowPlaying = getModuleObj(server.getModule(), params);
            if (!nowPlaying) nowPlaying = signalError("Server responded with a non-existant module");
        }
        updateModuleFlag = false;
        if (DEBUG_MODE && nowPlaying) console.log("Playing module: " + nowPlaying.moduleType);
    }

    if (continueLoop) window.requestAnimationFrame(loop);
    else {
        // if (DEBUG_MODE) document.cookie = "karaokeMachine_clientId=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        // if (DEBUG_MODE) document.cookie = "karaokeMachine_sessionToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        // if (DEBUG_MODE) console.log("Cookies Cleared");
        if (DEBUG_MODE) console.log("End of code reached");
    };

    lasttime = timestamp;
}

function signalError(errMsg) {
    errFlag = true;
    if (DEBUG_MODE) console.log("Error:", errMsg);
    params.errMsg = errMsg;
    const errorModule = getModuleObj("error", params)
    stopRequest = true;

    return errorModule;
}

function restartSession() {
    RUNSESSION = false;
    sessionStorage.setItem("RUNSESSION",JSON.stringify(RUNSESSION));
}

// start the loop with the first iteration
window.requestAnimationFrame(loop);
