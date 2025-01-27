import { DEBUG_MODE } from "../shared/settings.js";
import { loadSessionVariables } from "../shared/utilities.js";
import { StageServer } from "./stage_server.js";
import { getSceneObj } from "./getSceneObj.js";
import { SpotifyPlayer } from "./utilites/SpotifyPlayer.js";
import { LoadingScreen } from "./overlays/LoadingScreen.js";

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

initializeSession();
const server = new StageServer(document);

let nowPlaying = undefined;
const loadingScreen = new LoadingScreen(ctx);

let lasttime = undefined;
let timedelta = undefined;
let lastTimeScenePlayed = undefined;

async function loop (timestamp) {
    if (!lasttime) lasttime = timestamp;
    timedelta = timestamp - lasttime;

    if (nowPlaying) {
        if ( !nowPlaying.sceneComplete ) {
                await nowPlaying.update(timestamp, timedelta)
            try {
                //await nowPlaying.update(timestamp, timedelta)
            } catch (error) {
                const sceneType = nowPlaying.sceneType;
                nowPlaying = signalError(`${error} Scene: ${sceneType}`);
            }
            if (nowPlaying.errFlag) {
                const sceneType = nowPlaying.sceneType;
                const errMsg = nowPlaying.errMsg;
                nowPlaying = signalError(`${errMsg} Scene: ${sceneType}`);
            }
        } else if (nowPlaying.sceneComplete && server.requestResolved()) {
            if (DEBUG_MODE) console.log("Scene complete: " + nowPlaying.sceneType);
            if (stopRequest) {
                if (DEBUG_MODE) console.log("Program signaled to stop");
                continueLoop = false;
            } else if (!errFlag && !updateModuleFlag) {
                server.requestNextScene();
                updateModuleFlag = true;
            }
        }
    } else if (server.initialized() && initializePending) {
        //if there was a scene saved in session storage, we might have have restarted the browser. In that case check with the server to get current session
        if(server.getCurrentSceneName()) {
            server.requestCurrentScene();
            if (server.getCurrentSceneName() !== "startup") {
                INTERRUPTED_SESSION_FLAG = true;
                if (DEBUG_MODE) console.log("Interrupted session detected!")
            }
        } else {
            server.requestNextScene();
        }
        if (server.error()) nowPlaying = signalError(server.errorMsg());
        updateModuleFlag = true;
        initializePending = false;
    }

    if ((updateModuleFlag || !nowPlaying?.ready) && USER_INTERACTION_SET) {
        if ((timestamp - lastTimeScenePlayed) >= 1000) {
            loadingScreen.update(timedelta);
        }
    } else {
        lastTimeScenePlayed = timestamp;
    }

    if (updateModuleFlag && server.sceneReady() && !errFlag) {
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
                if (server.getCurrentSceneName() === "startup") restartSession();
                nowPlaying = server.getCurrentSceneObj(ctx);
                if (!nowPlaying) nowPlaying = signalError("Server responded with a non-existant scene!");
            }
            updateModuleFlag = false;
            if (DEBUG_MODE && nowPlaying) console.log("Playing scene: " + nowPlaying.sceneType);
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
    const errorScene = getSceneObj("error", {ctx: ctx, errMsg: errMsg})
    stopRequest = true;

    return errorScene;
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
    // if (sessionVars.SPOTIFY_WEB_TOKEN) {
    //     SPOTIFY_WEB_TOKEN = sessionVars.SPOTIFY_WEB_TOKEN;
       
    //     if (WEB_PLAYBACK_SDK_READY) {
    //         SPOTIFY_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
    //     } else {
    //         window.onSpotifyWebPlaybackSDKReady = () => {
    //             SPOTIFY_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
    //         }
    //     }
    // }
}