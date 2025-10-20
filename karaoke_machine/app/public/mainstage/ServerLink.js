import { loadSessionVariables } from "../shared/sessionVariableUtils.js";
import { DEBUG_MODE } from "../shared/settings.js";
import { setupSocketEvents } from "./SocketIOEvents.js";
import { getSceneObj } from "./getSceneObj.js";

export class ServerLink {
    constructor() {
        this.socket = io();
        this.clientType = "display";


        const sessionVars = loadSessionVariables();
        CURRENTSCENE = sessionVars.CURRENTSCENE;
        USERLIST = sessionVars.USERLIST?sessionVars.USERLIST:[];
        RUNSESSION = sessionVars.RUNSESSION?sessionVars.RUNSESSION:false;

        setupSocketEvents(this.socket);
        this.initializeServerConnection();
    }

    async initializeServerConnection() {
        REQUESTSTATUS = "requested";

        // get the sessionToken from the browser session if there is one
        const {clientId, sessionToken} = loadSessionVariables();
        if (DEBUG_MODE) console.log("Saved Session Token: " + sessionToken);
        
        let req = {
            clientId: clientId,
            sessionToken: sessionToken,
            clientType: this.clientType
        };
        this.socket.emit( 'InitializeRequest', req );
        if (DEBUG_MODE) console.log("Initialize request sent:", req);
    }

    requestNextScene() {
        REQUESTSTATUS = "requested";
        SCENE_READY = false;

        let req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.getClientType()
        }
        this.socket.emit('NewSceneRequest', req);
        if (DEBUG_MODE) console.log("New scene request sent:", req);
    }

    requestCurrentScene() {
        REQUESTSTATUS = "requested";
        SCENE_READY = false;

        let req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.getClientType()
        }
        this.socket.emit('CurrentSceneRequest', req);
        if (DEBUG_MODE) console.log("Current scene request sent:", req);
    }

    sendRequest(requestType, payload) {
        let req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.clientType,
            payload: payload
        }
        this.socket.emit(requestType, req);
        if (DEBUG_MODE) console.log("Request sent:", requestType, req);
    }

    signalErrorToServer(errMsg) {
        if (!SESSIONTOKEN || !CLIENTID) return;

        let req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.clientType,
            payload: errMsg
        }
        this.socket.emit("ErrorSignal", req);
        if (DEBUG_MODE) console.log("Signaled error to server:", req);
    }

    broadcastToAllUsers(message, payload) {
        const req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.clientType,
            message: message,
            payload: payload
        };
        this.socket.emit('Broadcast', req);
    }

    lockTriviaQuestion(triviaQuestionId) {
        return new Promise(async (resolve) => {
            this.socket.emit("LockTriviaQuestion", triviaQuestionId, SESSIONTOKEN, (res) => {
                resolve(res);
            });
        });
    }

    requestAllTriviaQuestionResponses(triviaQuestionId) {
        return new Promise(async (resolve) => {
            this.socket.emit("GetAllTriviaQuestionResponses", triviaQuestionId, SESSIONTOKEN, (res) => {
                resolve(res);
            });
        });
    }

    requestAllTriviaScores() {
        return new Promise(async (resolve) => {
            this.socket.emit("GetAllTriviaScores", SESSIONTOKEN, (res) => {
                resolve(res);
            });
        });
    }

    getSessionToken() {
        return SESSIONTOKEN;
    }

    getRequestStatus() {
        return REQUESTSTATUS;
    }

    getClientType() {
        return this.clientType;
    }

    getCurrentSceneName() {
        return CURRENTSCENE;
    }

    getCurrentSceneObj(ctx) {
        const params = MODULEPARAMS;
        params.ctx = ctx;
        params.sessionToken = SESSIONTOKEN;
        const scene = getSceneObj(CURRENTSCENE, params);
        return scene;
    }

    error() {
        return ERRFLAG;
    }

    errorMsg() {
        return ERRMSG;
    }

    requestResolved() {
        return (REQUESTSTATUS === "resolved")
    }

    sceneReady() {
        return SCENE_READY;
    }

    initialized() {
        return INITIALIZED;
    }

    stopProgram() {
        return !CONTINUEPROGRAM;
    }
};