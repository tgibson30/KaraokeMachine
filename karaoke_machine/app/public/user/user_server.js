import { loadSessionVariables, saveSessionVariables } from "../shared/utilities.js";
import { DEBUG_MODE } from "../shared/settings.js";
import { getSessionTokenFromHTML } from "./getSessionTokenFromHTML.js";

let CLIENTID = "";
let SESSIONTOKEN = "";
let REQUESTSTATUS = "";
let CURRENTMODULE = "";
let ERRFLAG = false;
let ERRMSG = undefined;
let CONTINUEPROGRAM = true;
let MODULEREADY = false;
let INITIALIZED = false;

export class UserServer {
    constructor(userData) {
        this.socket = io();
        this.clientType = "user";
        CURRENTMODULE = sessionStorage.getItem("currentModule");

        this.userData = userData;

        this.initializeServerConnection();
        this.setupSockets();
    }

    async initializeServerConnection() {
        REQUESTSTATUS = "requested";

        const docSessionToken = getSessionTokenFromHTML();
        if (DEBUG_MODE) console.log("HTML Session Token: " + docSessionToken);

        // or if the user entered session token manually (coming in as a userData param use that)
        const formSessionToken = this.userData.sessionToken;

        // get the sessionToken from the browser session if there is one
        const savedSessionVars = loadSessionVariables();
        const clientId = savedSessionVars.clientId;
        const savedSessionToken = savedSessionVars.sessionToken;

        // figure out which sessionToken variable to use in te request
        let sessionToken = ""
        if (docSessionToken) sessionToken = docSessionToken;
        else if (formSessionToken) sessionToken = formSessionToken;
        else sessionToken = savedSessionToken;

        if (DEBUG_MODE) console.log("Active Session Token: " + sessionToken);

        let req = {
            clientId: clientId?clientId:"",
            sessionToken: sessionToken, // sessionToken from HTML or manual takes priority over saved var
            clientType: this.clientType
        };

        this.socket.emit( 'InitializeRequest', req );

        req = {
            clientId: clientId?clientId:"",
            sessionToken: sessionToken, // sessionToken from HTML or manual takes priority over saved var
            clientType: this.clientType,
            payload: {name: this.userData.name}
        };

        this.socket.emit( 'UserJoined', req );

        if (DEBUG_MODE) console.log("Initialize request sent:", req);
    }

    requestNextModule() {
        REQUESTSTATUS = "requested";
        MODULEREADY = false;

        let req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.getClientType()
        }
        this.socket.emit('ModuleRequest', req);
        if (DEBUG_MODE) console.log("Module request sent:", req);
    }

    setupSockets() {
        this.socket.on('InitializeResponse', function (res) {
            if (DEBUG_MODE) console.log("Initialize response received!", res);
            CLIENTID = res.clientId;
            SESSIONTOKEN = res.sessionToken;
            console.log("clientId:" + CLIENTID);
            saveSessionVariables({clientId:res.clientId, sessionToken:res.sessionToken})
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

        this.socket.on("ClientCredentials", (callback) => {
            const res = {
                clientId: CLIENTID,
                clientType: "user",
                sessionToken: SESSIONTOKEN
            }
            callback(res);
        });

        this.socket.on('ModuleResponse', function (res) {
            if (DEBUG_MODE) console.log("Module response received!", res);
            CURRENTMODULE = res.module;
            saveSessionVariables({currentModule:res.module});
            CONTINUEPROGRAM = res.continueProgram;
            ERRFLAG = res.errFlag;
            ERRMSG = res.errMsg;
            MODULEREADY = true;
            REQUESTSTATUS = "resolved";
        });

        this.socket.on('KarokeQueueUpdate', res => {
            if (DEBUG_MODE) console.log("Update to karaoke queue detected!", res)
        });
    }

    sendRequest(requestType, payload) {
        let req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.getClientType(),
            payload: payload
        }
        this.socket.emit(requestType, req);
        if (DEBUG_MODE) {
            if (requestType === "SpotifyWebTokens") console.log("Request sent:", requestType, "[Private]");
            else console.log("Request sent:", requestType, req);
        }
    }

    getRequestStatus() {
        return REQUESTSTATUS;
    }

    getClientType() {
        return this.clientType;
    }

    getModule() {
        return CURRENTMODULE;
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

    moduleReady() {
        return MODULEREADY;
    }

    initialized() {
        return INITIALIZED;
    }

    stopProgram() {
        return !CONTINUEPROGRAM;
    }
};