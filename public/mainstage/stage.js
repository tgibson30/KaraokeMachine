import { DEBUG_MODE } from "../shared/settings.js";
import { loadSessionVariables } from "../shared/utilities.js";
import { StageServer } from "./stage_server.js";
import { getModuleObj } from "./getModuleObj.js";
import { SpotifyPlayer } from "./utilites/SpotifyPlayer.js";

function  handleClick() {
    USER_INTERACTION_SET = true;
    window.removeEventListener("click",handleClick);
    if (DEBUG_MODE) console.log("User interaction set!");
}
window.addEventListener("click", handleClick); // Chrome gets mad if we try to play stuff without the user clicking on something first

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

initializeSession();
const server = new StageServer(document);

let nowPlaying = undefined;
let lasttime = undefined;
let timedelta = undefined;

async function loop (timestamp) {
    if (!lasttime) lasttime = timestamp;

    if (nowPlaying) {
        if ( !nowPlaying.moduleComplete ) {
            timedelta = timestamp - lasttime;
            await nowPlaying.update(timestamp, timedelta);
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
        if(server.getModule()) {
            server.requestCurrentModule();
            if (server.getModule() !== "startup") {
                INTERRUPTED_SESSION_FLAG = true;
                if (DEBUG_MODE) console.log("Interrupted session detected!")
            }
        } else server.requestNextModule();
        if (server.error()) nowPlaying = signalError(server.errorMsg());

        updateModuleFlag = true;
        initializePending = false;
    }

    if (updateModuleFlag && server.moduleReady() && !errFlag) {
        if (INTERRUPTED_SESSION_FLAG && !SPOTIFY_PLAYER_READY) { // if browser was restarted, it's annoying to handle initializing players in the modules, let them finish before going back into them
            // do nothing
        } else {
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
    }

    if (continueLoop) window.requestAnimationFrame(loop);
    else {
        if (DEBUG_MODE) console.log("End of code reached");
    };

    lasttime = timestamp;
}
// start the loop with the first iteration
window.requestAnimationFrame(loop);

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

function initializeSession() {
    const sessionVars = loadSessionVariables();
    if (sessionVars.RUNSESSION) RUNSESSION = sessionVars.RUNSESSION;
    if (sessionVars.SERVER_READY) SERVER_READY = sessionVars.SERVER_READY;
    if (sessionVars.STAGE_MASTER_JOINED) STAGE_MASTER_JOINED = sessionVars.STAGE_MASTER_JOINED;
    if (sessionVars.AUDIO_NOW_PLAYING) {
        AUDIO_NOW_PLAYING = JSON.parse(sessionVars.AUDIO_NOW_PLAYING);
    }
    if (sessionVars.SPOTIFY_WEB_TOKEN) {
        SPOTIFY_WEB_TOKEN = sessionVars.SPOTIFY_WEB_TOKEN;
       
        if (WEB_PLAYBACK_SDK_READY) {
            SPOTIFY_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
        } else {
            window.onSpotifyWebPlaybackSDKReady = () => {
                SPOTIFY_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
            }
        }
    }
}