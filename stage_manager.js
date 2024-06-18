import * as config from "./config.js";
import { StartupAnimation } from "./sequences/startup_animation.js"; 

export class StageManager {
    constructor( context ) {
        this.ctx = context;
        this.nextact = "startup";
    }

    getNextSequence() {
        let sequence;

        switch(this.nextact) {
            case "startup":
                sequence = new StartupAnimation(this.ctx);
                this.nextact = "lobby";
                break;
            default:
            }

        return sequence;
    }
 }