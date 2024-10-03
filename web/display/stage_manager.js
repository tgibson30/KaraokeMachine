import { DEBUG_MODE } from "../../config.js";
import { ServerRequestHandler } from "./utilites/ServerRequestHandler.js";
import { Startup_Module } from "./modules/startup.js";
import { Lobby_Module } from "./modules/lobby.js"; 
import { Error_Module } from "./modules/error.js"; 
import { GettingStartedInfo_Module } from "./modules/gettingstartedinfo.js"; 

// based on the status of the application
export class StageManager {
     constructor(context, document) {
        this.ctx = context;
        this.serverRequestHandler = new ServerRequestHandler(document,"display");
        this.continueProgramFlag = true;
        this.errorMsg = "";
        this.nextact = "startup";
    }

    getNextSequence() {
        // let the serverRequestHandler finish resolving before we do anything
        if (this.serverRequestHandler.getStatus() === "pending") return undefined;

        let sequence;
        switch(this.nextact) {
            case "startup":
                sequence = new Startup_Module(this.ctx);
                if (this.serverRequestHandler.error()) {
                    this.errorMsg = this.serverRequestHandler.error();
                    this.nextact = "error";
                } else if ((this.serverRequestHandler.getClientId() === "") || (this.serverRequestHandler.getSessionToken() === "")) {
                    this.errorMsg = "Unable to initiate session with the server.";
                    this.nextact = "error";
                } else {
                    this.nextact = "lobby"
                }
                break;
            case "lobby":
                sequence = new Lobby_Module(this.ctx, this.serverRequestHandler);
                this.nextact = "info_screen";
                break;
            case "info_screen":
                sequence = new GettingStartedInfo_Module(this.ctx);
                this.nextact = undefined;
                break;
            case "error":
                sequence = new Error_Module(this.ctx, this.errorMsg);
                this.nextact = undefined;
                break;
            default:
                sequence = undefined;
            }

        if (sequence === undefined) this.continueProgramFlag = false;
        return sequence;
    }

    continueProgram() {
        return this.continueProgramFlag;
    }
}