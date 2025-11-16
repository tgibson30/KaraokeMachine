import { loadSessionVariables, saveSessionVariables } from "../shared/sessionVariableUtils.js";
import { DEBUG_MODE } from "../shared/settings.js";
import { SpotifyPlayer } from "./utilities/SpotifyPlayer.js";

export function setupSocketEvents(socket) {

    socket.on('InitializeResponse', res => {
        if (DEBUG_MODE) console.log("Initialize response received!", res);
        CLIENTID = res.clientId;
        SESSIONTOKEN = res.sessionToken;
        SPOTIFY_WEB_TOKEN = res.spotifyWebToken?res.spotifyWebToken:"";
        saveSessionVariables({clientId:res.clientId, sessionToken:res.sessionToken});
        REQUESTSTATUS = "resolved";
        INITIALIZED = true;
        
        if (CLIENTID && SESSIONTOKEN) {
            if (DEBUG_MODE) console.log("Session initialized successfully!");

            if (SPOTIFY_WEB_TOKEN) {
                if (WEB_PLAYBACK_SDK_READY) {
                    WEB_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
                } else {
                    window.onSpotifyWebPlaybackSDKReady = () => {
                        WEB_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
                    }
                }
            }

        } else {
            ERRFLAG = true;
            ERRMSG = "Unable to initiate session with the server.";
            if (DEBUG_MODE) console.log(ERRMSG);
        }
    });

    socket.on("ClientCredentials", (callback) => {
        const sessionVars = loadSessionVariables();
        // pass back the saved clientId and sessionToken if we haven't set the global vars yet
        const clientId = CLIENTID?CLIENTID:sessionVars.clientId;
        const sessionToken = SESSIONTOKEN?SESSIONTOKEN:sessionVars.sessionToken;

        const res = {
            clientId: clientId,
            clientType: "display",
            sessionToken: sessionToken
        }
        callback(res);
    });

    socket.on('SceneResponse', res => {
        if (DEBUG_MODE) console.log("Scene response received!", res);
        CURRENTSCENE = res.scene;
        saveSessionVariables({CURRENTSCENE:res.scene});

        CONTINUEPROGRAM = res.continueProgram;
        ERRFLAG = res.errFlag;
        ERRMSG = res.errMsg;
        MODULEPARAMS = JSON.parse(res.params);
        SCENE_READY = true;
        REQUESTSTATUS = "resolved";
    });

    socket.on('UserJoined', res => {
        if (!USERLIST.some(user => user.clientId === res.clientId)) {
            if (DEBUG_MODE) console.log("A user joined the room! clientId: ", res.clientId);
            const userData = JSON.parse(JSON.stringify(res.userData));
            USERLIST.push({
                clientId: res.clientId,
                userData: userData
            });
        }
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
        if (DEBUG_MODE) console.log("ServerReady response received!", res);

        SERVER_READY = true;
        SPOTIFY_WEB_TOKEN = res.spotifyWebToken;

        if (WEB_PLAYBACK_SDK_READY) {
            WEB_PLAYER = new SpotifyPlayer(SPOTIFY_WEB_TOKEN);
        }

        saveSessionVariables({
            SERVER_READY: SERVER_READY,
            //SPOTIFY_WEB_TOKEN: res.spotifyWebToken
        });
    });

    socket.on("SkipScene", () => {
        SKIP_SCENE = true;
    });

    socket.on("KarokeQueueUpdate", res => {
        if (DEBUG_MODE) console.log("Update to karaoke queue detected!", res)
    });

    socket.on("Stage: IncreaseLyricOffset", async (res) => {
        LYRICS_OFFSET += res.value;
        if (DEBUG_MODE) console.log("Increasing lyrics offset. New value:", LYRICS_OFFSET);
	  })

    socket.on("Stage: DecreaseLyricOffset", async (res) => {
        LYRICS_OFFSET -= res.value;
        if (DEBUG_MODE) console.log("Decreasing lyrics offset. New value:", LYRICS_OFFSET);
    })

    socket.on("WebAuthTokenRefresh", async (res) => {
        if (DEBUG_MODE) console.log("Spotify authentication refreshed!");
        SPOTIFY_WEB_TOKEN = res.spotifyWebToken;
        saveSessionVariables({
            SPOTIFY_WEB_TOKEN: res.spotifyWebToken
        });
    })
}