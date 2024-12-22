import { loadSessionVariables } from "../shared/utilities.js";
import { DEBUG_MODE, BASE_PLAYLIST_ID } from "../shared/settings.js";
import { setupSocketEvents } from "./SocketEvents.js";

export class StageServer {
    constructor() {
        this.socket = io();
        this.clientType = "display";

        const sessionVars = loadSessionVariables();
        CURRENTMODULE = sessionVars.CURRENTMODULE;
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
            clientType: this.clientType,
            basePlaylistId: BASE_PLAYLIST_ID
        };
        this.socket.emit( 'InitializeRequest', req );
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
        this.socket.emit('NewModuleRequest', req);
        if (DEBUG_MODE) console.log("New module request sent:", req);
    }

    requestCurrentModule() {
        REQUESTSTATUS = "requested";
        MODULEREADY = false;

        let req = {
            clientId: CLIENTID,
            sessionToken: SESSIONTOKEN,
            clientType: this.getClientType()
        }
        this.socket.emit('CurrentModuleRequest', req);
        if (DEBUG_MODE) console.log("Current module request sent:", req);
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