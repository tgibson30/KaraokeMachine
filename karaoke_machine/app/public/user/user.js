import { loadSessionVariables, saveSessionVariables, clearSessionVariables } from "../shared/utilities.js";
import { DEBUG_MODE } from "../shared/settings.js";
import { authenticateSpotifyUser, getSpotifyWebToken } from "./Spotify.js";
import { UserServer } from "./user_server.js";
import { getSessionTokenFromHTML } from "./getSessionTokenFromHTML.js";

const origin = document.location.origin;

let server;
let initializePending = true;
let continueLoop = true;
let stopRequest = false;
let errFlag = false;
let errMsg = "";

const sessionVars = loadSessionVariables();

const rootElem = document.getElementById("root");
const headerElem = document.createElement("H1");
headerElem.innerText = "Karaoke Machine Client";
rootElem.appendChild(headerElem);

const form = document.createElement("form");
const nameLabel = document.createElement("label");
nameLabel.setAttribute("for","name");
nameLabel.innerText = "Name "
form.appendChild(nameLabel);
const nameInput = document.createElement("input");
nameInput.setAttribute("id","name");
nameInput.setAttribute("type","text");
form.appendChild(nameInput);

const sessionLabel = document.createElement("label");
sessionLabel.setAttribute("for","session");
sessionLabel.innerText = " Session Code "
form.appendChild(sessionLabel);
const sessionInput = document.createElement("input");
sessionInput.setAttribute("id","session");
sessionInput.setAttribute("type","text");
form.appendChild(sessionInput);
rootElem.appendChild(form);

const connectButton = document.createElement("button");
connectButton.innerText = "Connect!";
connectButton.addEventListener("click", (e) => {
    const name = nameInput.value;
    const sessionToken = sessionInput.value;
    saveSessionVariables({name:name, sessionToken:sessionToken});
    server = new UserServer({name:name, sessionToken:sessionToken});

    connectButton.disabled = true;
    connectButton.innerText = "Connected!";
    trackIdInput.disabled = false;
    add2queue.disabled = false;

    // start the loop with the first iteration
    window.requestAnimationFrame(loop);
})
rootElem.appendChild(connectButton);

const startButton = document.createElement("button");
startButton.innerText = "Start!";
startButton.disabled = true;
startButton.addEventListener("click", (e) => {
     server?.sendRequest("StartSession");
 })
rootElem.appendChild(startButton);

const masterButton = document.createElement("button");
masterButton.innerText = "Stage Master";
if (sessionVars.master) {
    masterButton.innerText = "You're Master!";
    masterButton.disabled = true;
}
masterButton.addEventListener("click", (e) => {
    saveSessionVariables({master:true});
    startButton.disabled = false;
    if (!sessionVars.spotifyRequestToken) authenticateSpotifyUser();
    //masterButton.innerText = "You're Master!";
    //masterButton.disabled = true;
 })
rootElem.appendChild(masterButton);

const clearSessionStorage = document.createElement("button");
clearSessionStorage.innerText = "Clear Session Storage";
clearSessionStorage.addEventListener("click", (e) => {
    clearSessionVariables();
 })
rootElem.appendChild(clearSessionStorage);

rootElem.appendChild(document.createElement("br"));
rootElem.appendChild(document.createElement("br"));
const trackRequestField = document.createElement("div3");
const trackIdLabel = document.createElement("label");
trackIdLabel.setAttribute("for","trackid");
trackIdLabel.innerText = "Track ID "
trackRequestField.appendChild(trackIdLabel);
const trackIdInput = document.createElement("input");
trackIdInput.setAttribute("id","trackid");
trackIdInput.setAttribute("type","text");
trackIdInput.disabled = true;
trackRequestField.appendChild(trackIdInput)

const add2queue = document.createElement("button");
add2queue.innerText = "Add Track to Queue";
add2queue.addEventListener("click", (e) => {
    server.sendRequest("QueueKaraokeTrack", trackIdInput.value);
    //trackIdInput.value = '';
})
add2queue.disabled = true;
trackRequestField.appendChild(add2queue);

trackRequestField.appendChild(document.createElement("br"));
const skipScene = document.createElement("button");
skipScene.innerText = "Skip to Next Scene";
skipScene.addEventListener("click", (e) => {
    server.sendRequest("SkipScene");
})
trackRequestField.appendChild(skipScene);

const decreaseLyricsOffset = document.createElement("button");
decreaseLyricsOffset.innerText = "- Lyric Offset";
decreaseLyricsOffset.addEventListener("click", (e) => {
    server.sendRequest("Server: DecreaseLyricOffset",1000);
})
trackRequestField.appendChild(decreaseLyricsOffset);

const increaseLyricsOffset = document.createElement("button");
increaseLyricsOffset.innerText = "+ Lyric Offset";
increaseLyricsOffset.addEventListener("click", (e) => {
    server.sendRequest("Server: IncreaseLyricOffset",1000);
})
trackRequestField.appendChild(increaseLyricsOffset);

rootElem.appendChild(trackRequestField)

// check session variables 
if (sessionVars.clientId && sessionVars.sessionToken) { // if we already have a session vars saved, reconnect using saved session info
    if (DEBUG_MODE) console.log("An existing session detected on this client. Saved session information reloaded.")
    server = new UserServer({name:sessionVars.name})
    
    connectButton.disabled = true;
    connectButton.innerText = "Connected!";
    trackIdInput.disabled = false;
    add2queue.disabled = false;
    
    nameInput.value = sessionVars.name;
    nameInput.disabled = true;
    sessionInput.value = sessionVars.sessionToken;
    sessionInput.disabled = true;

    if (sessionVars.master) {
        startButton.disabled = false;
        //if(!sessionVars.spotifyRequestToken) spotifyConnect.disabled = false;
    };

    // if we are landing on this page from the Spotify authentication page, check the code in the URL. Request and send the token to the server
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("code")) {
        const tokens = await getSpotifyWebToken();
        if (tokens?.access_token && tokens?.refresh_token) {
            if (DEBUG_MODE) console.log("Spotify web token successfully generated and sent to server");
            server.sendRequest("SpotifyWebTokens",tokens);
        } else {
            if (DEBUG_MODE) console.log("There was an issue generating the web token");
        }
        //document.location = `${origin}/KaraokeMachine`;
    }
    //window.requestAnimationFrame(loop);
} else if (getSessionTokenFromHTML()) {
    sessionInput.value = getSessionTokenFromHTML();
    sessionInput.disabled = true;
}


let lasttime;
let timedelta;

function loop (timestamp) {
    if (!lasttime) lasttime = timestamp;

    if (server.initialized() && initializePending) {
       // nowPlaying = server.requestNextModule();
        if (server.error()) signalError(server.errorMsg());
        initializePending = false;
        //continueLoop = false;
    }

    if (server.error()) {
        signalError(server.errorMsg());
        if (DEBUG_MODE) console.log("Error detected from server! ",server.errorMsg());
    } else if (server.stopProgram()) {
        stopRequest = true;
        if (DEBUG_MODE) console.log("Stop signal detected from server!");
    }

    if (continueLoop) window.requestAnimationFrame(loop);
    else {
        // document.cookie = "karaokemachine=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        // if (DEBUG_MODE) console.log("Cookies Cleared");
        if (DEBUG_MODE) console.log("End of code reached");
    };

    lasttime = timestamp;
}

function signalError(errMsg) {
    errFlag = true;
    if (DEBUG_MODE) console.log( "Error:", errMsg );
    stopRequest = true;
    continueLoop = false;
}