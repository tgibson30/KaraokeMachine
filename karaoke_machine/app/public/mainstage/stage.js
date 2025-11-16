import { DEBUG_MODE } from "../shared/settings.js";
import { loadSessionVariables } from "../shared/sessionVariableUtils.js";
import { ServerLink } from "./ServerLink.js";
import { getSceneObj } from "./getSceneObj.js";
import { LoadingScreen } from "./overlays/LoadingScreen.js";
import { AudioManager } from "./utilities/AudioManager.js";

function  handleClick() {
    USER_INTERACTION_SET = true;
    window.removeEventListener("click",handleClick);
    if (DEBUG_MODE) console.log("User interaction set!");
}
window.addEventListener("click", handleClick); // Chrome gets mad if we try to play stuff without the user clicking on something first

const canvas = document.getElementById("root");
const ctx = canvas.getContext("2d");

// canvas set up 
function handleWindowResize() {
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;
    canvas.style.width = displayWidth + 'px';
    canvas.style.height = displayHeight + 'px';
    const pixelCount = displayWidth*displayHeight
    const scale = 1.5
    canvas.width = displayWidth * scale;
    canvas.height = displayHeight * scale;
}
handleWindowResize();
window.addEventListener("resize", handleWindowResize);

// canvas set up 
function handleWindowClose(event) {
    // let response = window.confirm("Are you sure you want to leave the page? This will end the session.");
    // if (response) console.log("I will close the page");
    // else console.log("I won't close the page");

    event.preventDefault();
    event.returnValue = true;
}
//window.addEventListener("click", handleWindowClose);
window.addEventListener("beforeunload", handleWindowClose);

let initializePending = true;
let updateModuleFlag = false;
let continueLoop = true;
let stopRequest = false;
let errFlag = false;

initializeSession();
const server = new ServerLink(document);
SERVER = server;

let nowPlaying = undefined;
const loadingScreen = new LoadingScreen(ctx);

let lasttime = undefined;
let timedelta = undefined;
let lastTimeScenePlayed = undefined;
let canCallAudioManager = true;
let canUpdateNowPlaying = true;

async function loop (timestamp) {
    if (!lasttime) lasttime = timestamp;
    timedelta = timestamp - lasttime;

    if (WEB_PLAYER_READY && AUDIO_MANAGER === undefined) {
        AUDIO_MANAGER = new AudioManager();
    } else if (AUDIO_MANAGER) {
        if (!AUDIO_MANAGER.transitionComplete && canCallAudioManager) {
            AUDIO_MANAGER.update(timedelta).then(() => canCallAudioManager = true);
            canCallAudioManager = false;
        }
    }

    if (nowPlaying) {
        if ( !nowPlaying.sceneComplete ) {
                //await nowPlaying.update(timestamp, timedelta);
                if (canUpdateNowPlaying) {
                    canUpdateNowPlaying = false;
                    nowPlaying.update(timestamp, timedelta)
                    .then(() => canUpdateNowPlaying = true)
                    .catch((errMsg) => {
                        const sceneType = nowPlaying.sceneType;
                        if (DEBUG_MODE) console.log(errMsg);
                        else nowPlaying = signalError(`${errMsg} Scene: ${sceneType}`);
                        canUpdateNowPlaying = true;
                    });
                }
            // try {
            //     //await nowPlaying.update(timestamp, timedelta)
            // } catch (error) {
            //     const sceneType = nowPlaying.sceneType;
            //     nowPlaying = signalError(`${error} Scene: ${sceneType}`);
            // }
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
        if ((timestamp - lastTimeScenePlayed) >= 2000) {
            loadingScreen.update(timedelta);
        }
    } else {
        lastTimeScenePlayed = timestamp;
    }

    if (updateModuleFlag && server.sceneReady() && !errFlag) {
        if (INTERRUPTED_SESSION_FLAG && (!WEB_PLAYER_READY || !YOUTUBEIFRAMEAPIREADY)) { // if browser was restarted, it's annoying to handle initializing players in the modules, let them finish before going back into them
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
            if (INTERRUPTED_SESSION_FLAG) INTERRUPTED_SESSION_FLAG = false;
            if (DEBUG_MODE && nowPlaying) console.log("Playing scene: " + nowPlaying.sceneType);
        }
    }

    if (continueLoop) {
        window.requestAnimationFrame(loop);
    } else {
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
    server.signalErrorToServer();
    stopRequest = true;

    document.getElementById("player").style.display = "none";
    if (YOUTUBEIFRAMEPLAYER) {
        try {
            YOUTUBEIFRAMEPLAYER.stopVideo();
        } catch {}
    }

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
}