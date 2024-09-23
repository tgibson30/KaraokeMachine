import * as config from "./config.js";
import { Startup_Module } from "./modules/startup.js";
import { Lobby_Module } from "./modules/lobby.js"; 
import { GettingStartedInfo_Module } from "./modules/gettingstartedinfo.js"; 

// based on the status of the application
export class StageManager {
    constructor( context ) {
        this.ctx = context;
        this.nextact = "startup";
    }

    getNextSequence() {
        let sequence;

        switch(this.nextact) {
            case "startup":
                sequence = new Startup_Module(this.ctx);
                this.nextact = "lobby";
                break;
            case "lobby":
                sequence = new Lobby_Module(this.ctx);
                this.nextact = "info_screen";
                break;
            case "info_screen":
                sequence = new GettingStartedInfo_Module(this.ctx);
                this.nextact = undefined;
                break;
            default:
                sequence = undefined;
            }

        return sequence;
    }

}