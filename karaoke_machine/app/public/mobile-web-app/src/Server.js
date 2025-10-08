import config from "../../shared/client_config.json" with { type: 'json' };
import { io } from 'socket.io-client';
import { loadSessionVariables, saveSessionVariables } from "../../shared/sessionVariableUtils";

export class Server {
    constructor(sessionToken, clientId, connectionStatusCallback) {
        this.clientId = clientId?clientId:'';
        this.sessionToken = sessionToken?sessionToken:'';
        this.connected = false;
        this.errFlag = false;
        this.errMsg = '';
        this.connectionStatusCallback = connectionStatusCallback;
        this.webAuthToken = '';
        this.sessionMasterData = undefined;
        this.currentScene = undefined;

        const savedSessionVars = loadSessionVariables();
        this.setSessionConfigInfo(savedSessionVars.sessionMasterData);
        console.log(savedSessionVars);

        this.socket = undefined;
        if (config.dev_mode) this.socket = io("https://thebigdonut.ddns.net:25565");
        else this.socket = io();

        this.socket.on('InitializeResponse', (res) => {        
            if (config.dev_mode) console.log("Initialize response received!", res);

            this.webAuthToken = res.spotifyWebToken; // do not save this to session storage
            saveSessionVariables({karaokeQueue: res.karaokeQueue});
            this.currentScene = res.currentScene;
            
            if (res.clientId && res.sessionToken) {
                this.setConnectionStatus(true, res.sessionToken, res.clientId);
                saveSessionVariables({sessionMasterId: res.sessionMasterId});
                if (res.sessionMasterId) saveSessionVariables({sessionMasterEnrollmentStatus: 'unneccessary'}); // if we're getting a session master ID from the server that mean's one has already been enrolled, skip SM enrollmnet stages
            } else {
                this.setConnectionStatus(false, '', '');
            }
        });

        this.socket.on("WebAuthTokenRefresh", async (res) => {
            if (config.dev_mode) console.log("Web authentication refreshed!");
            this.webAuthToken = res.spotifyWebToken;
        });

        this.socket.on("ClientCredentials", (callback) => {
            const res = {
                clientId: this.clientId,
                clientType: 'user',
                sessionToken: this.sessionToken
            }
            callback(res);
        });

        this.socket.on('NewScene', (res) => {
            if (config.dev_mode) console.log("New scene response received!", res);
            this.currentScene = res;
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
            //if (requestType === "WebAuthTokens") console.log("Request sent:", requestType, "[Private]");
            //else console.log("Request sent:", requestType, req);
            console.log("Request sent:", requestType, req);
        }
    }

    setSessionConfigInfo(data) {
        const oldSessionMasterData = this.sessionMasterData;

        this.sessionMasterData = {
            tokens: data?.tokens?data.tokens:oldSessionMasterData?.tokens,
            playlistId: data?.playlistId?data.playlistId:oldSessionMasterData?.playlistId
        }

        this.webAuthToken = this.sessionMasterData?.tokens?.access_token;

        //TODO: Is this needed?
        saveSessionVariables({sessionMasterData: this.sessionMasterData});
    }

    sendSessionConfigInfo() {
        const req = {
            clientId: this.clientId,
            sessionToken: this.sessionToken,
            clientType: 'user',
            payload: this.sessionMasterData
        }
        if (config.dev_mode) console.log("Sending session config data to server.");
        return new Promise(async (resolve, reject) => {
            this.socket.emit("SessionConfigInfo", req, (res) => {
                if (res.status === 200) resolve();
                else reject(res.message);
            });
        });
    }

    requestUserData(clientId) {
        return new Promise(async (resolve) => {
            this.socket.emit("FetchUserData", clientId, (res) => {
                resolve(res);
            });
        });
    }

    requestTrackSuggestion() {
        return new Promise(async (resolve) => {
            this.socket.emit("GetTrackSuggestion", this.sessionToken, (res) => {
                resolve(res);
            });
        });
    }

    getUserTriviaResponse(triviaQuestionId) {
        return new Promise(async (resolve) => {
            this.socket.emit("GetOneTriviaResponse", triviaQuestionId, this.sessionToken, this.clientId, (res) => {
                resolve(res);
            });
        });
    }

    getKaraokeSessionStats() {
        return new Promise(async (resolve) => {
            this.socket.emit("GetKaraokeSessionStats", this.sessionToken, (res) => {
                resolve(res);
            });
        });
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

    setupKaraokeQueueEvent(callback) {
        this.socket.on('KarokeQueueUpdate', res => {
            if (config.dev_mode) console.log("Update to karaoke queue detected!", res);
            callback(res);
        });
    }

    setupTrackPositionUpdateEvent(callback) {
        this.socket.on('PlayingTrackPosition', (res) => {
            callback(res);
        });
        if (config.dev_mode) console.log("PlayingTrackPosition listener set");
    }

    removeTrackPositionUpdateEvent() {
        this.socket.off('PlayingTrackPosition');
        if (config.dev_mode) console.log("PlayingTrackPosition listener cleared");
    }
};