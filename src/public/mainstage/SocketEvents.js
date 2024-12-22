import { saveSessionVariables } from "../shared/utilities.js";
import { DEBUG_MODE, DEFAULT_VOLUME } from "../shared/settings.js";
import { SpotifyPlayer } from "./utilites/SpotifyPlayer.js";

export function setupSocketEvents(socket) {

    socket.on('InitializeResponse', res => {
        if (DEBUG_MODE) console.log("Initialize response received!", res);
        CLIENTID = res.clientId;
        SESSIONTOKEN = res.sessionToken;
        saveSessionVariables({clientId:res.clientId, sessionToken:res.sessionToken});
        REQUESTSTATUS = "resolved";
        INITIALIZED = true;
        
        if (CLIENTID && SESSIONTOKEN) {
            if (DEBUG_MODE) console.log("Session initialized successfully!");
        } else {
            ERRFLAG = true;
            ERRMSG = "Unable to initiate session with the server.";
            if (DEBUG_MODE) console.log(ERRMSG);
        }
    });

    socket.on('ModuleResponse', res => {
        if (DEBUG_MODE) console.log("Module response received!", res);
        CURRENTMODULE = res.module;
        saveSessionVariables({CURRENTMODULE:res.module});

        CONTINUEPROGRAM = res.continueProgram;
        ERRFLAG = res.errFlag;
        ERRMSG = res.errMsg;
        MODULEPARAMS = JSON.parse(res.params);
        MODULEREADY = true;
        REQUESTSTATUS = "resolved";
    });

    socket.on('UserConnected', res => {
        if (DEBUG_MODE) console.log("A user connected! clientId: ", res.clientId);
        if (!USERLIST.some(user => user.clientId === res.clientId)) USERLIST.push({
            clientId: res.clientId,
            userData:JSON.parse(JSON.stringify(res.userData))
        });
        saveSessionVariables({USERLIST:USERLIST});
    });

    socket.on("StartSession", res => {
        if (DEBUG_MODE) console.log("Start session request recieved");
        RUNSESSION = true;
        saveSessionVariables({RUNSESSION:RUNSESSION});
    });

    socket.on("MasterJoined", res => {
        if (DEBUG_MODE) console.log("Stage master joined");
        STAGE_MASTER_JOINED = true;
        saveSessionVariables({STAGE_MASTER_JOINED:STAGE_MASTER_JOINED});
    });

    socket.on("ServerReady", res => {
        if (DEBUG_MODE) console.log("ServerReady response received!");
        if (DEBUG_MODE) console.log(res);

        SERVER_READY = true;
        // AUDIO_NOW_PLAYING = {
        //     trackId: res.trackId,
        //     albumArtURL: res.albumArtURL,
        //     title: res.title,
        //     author: res.author
        // };
        SPOTIFY_WEB_TOKEN = res.spotifyWebToken;

        if (WEB_PLAYBACK_SDK_READY) {
            SPOTIFY_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
        }

        saveSessionVariables({
            SERVER_READY: SERVER_READY,
            //AUDIO_NOW_PLAYING: JSON.stringify(AUDIO_NOW_PLAYING),
            SPOTIFY_WEB_TOKEN: res.spotifyWebToken
        });
    });
}