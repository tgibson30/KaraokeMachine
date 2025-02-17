import config from "../../shared/client_config.json" with { type: 'json' };
import { io } from 'socket.io-client';
import { saveSessionVariables } from "../../shared/sessionVariableUtils";

export class Server {
    constructor(sessionToken, clientId, connectionStatusCallback) {
        this.clientId = clientId?clientId:'';
        this.sessionToken = sessionToken?sessionToken:'';
        this.connected = false;
        this.errFlag = false;
        this.errMsg = '';
        this.connectionStatusCallback = connectionStatusCallback;

        this.socket = undefined;
        if (config.dev_mode) this.socket = io("https://thebigdonut.ddns.net:25565");
        else this.socket = io();

        this.socket.on('InitializeResponse', (res) => {        
            if (config.dev_mode) console.log("Initialize response received!", res);

            saveSessionVariables({sessionMasterJoined: res.sessionMasterJoined});
    
            if (res.clientId && res.sessionToken) {
                this.setConnectionStatus(true, res.sessionToken, res.clientId);
            } else {
                this.setConnectionStatus(false, '', '');
            }
        });

        this.socket.on("ClientCredentials", (callback) => {
            const res = {
                clientId: this.clientId,
                clientType: 'user',
                sessionToken: this.sessionToken
            }
            callback(res);
        });

        // if a sessionToken as been passed in automatically attempt to connect passing along the clientId if we have one
        if (this.sessionToken) this.connect(this.sessionToken, this.clientId);
    }

    async connect(sessionToken, clientId) {
        const req = {
            clientId: clientId?clientId:'',
            sessionToken: sessionToken,
            clientType: 'user'
        };

        this.socket.emit('InitializeRequest', req);
        if (config.dev_mode) console.log("Initialize request sent:", req);
    }

    sendRequest(requestType, payload) {
        let req = {
            clientId: this.clientId,
            sessionToken: this.sessionToken,
            clientType: 'user',
            payload: payload
        }
        this.socket.emit(requestType, req);
        if (config.dev_mode) {
            if (requestType === "SpotifyWebTokens") console.log("Request sent:", requestType, "[Private]");
            else console.log("Request sent:", requestType, req);
        }
    }

    setConnectionStatus(status, sessionToken, clientId) {
        this.connected = status;

        if (this.connected) {
            this.sessionToken = sessionToken;
            this.clientId = clientId;
            saveSessionVariables({clientId:clientId, sessionToken:sessionToken});
            this.setErrorStatus(false, '');
            if (config.dev_mode) console.log("Successfully connected to server. ClientId:", this.clientId);
        } else {
            const errMsg = 'Unable to initiate session with the server.';
            this.setErrorStatus(true, errMsg);
            if (config.dev_mode) console.log(errMsg);
        }

        this.connectionStatusCallback(this.connected);
    }

    setErrorStatus(errFlag, errMessage) {
        this.errFlag = errFlag;
        this.errMsg = errMessage;
    }

    setupSocketEvents() {
        this.socket.on('NewScene', function (res) {
            if (config.dev_mode) console.log("New scene response received!", res);
        });
    
        this.socket.on('KarokeQueueUpdate', res => {
            if (globalVars.devMode) console.log("Update to karaoke queue detected!", res);
        });
    }
};