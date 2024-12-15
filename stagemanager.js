let CURRENTMODULE = ""
let NEXTMODULE = "startup"
let ERRORFLAG = false;
let ERRMSG = undefined;
let CONTINUEPROGRAMFLAG = true;

class StageManager {
    constructor(){}

    getNextModule() {
        switch(NEXTMODULE) {
            case "startup":
                CURRENTMODULE = "startup";
                NEXTMODULE = "lobby";
                break;
            case "lobby":
                CURRENTMODULE = "lobby";
                NEXTMODULE = "info_screen";
                break;
            case "info_screen":
                CURRENTMODULE = "info_screen";
                NEXTMODULE = "discover_new_music";
                break;
            case "discover_new_music":
                CURRENTMODULE = "discover_new_music";
                NEXTMODULE = "startup";
                break;
            case "error":
                CURRENTMODULE = "error";
                ERRMSG = "Internal server error";
                NEXTMODULE = undefined;
                break;
            default:
                CURRENTMODULE = "error";
                ERRMSG = "Server ran out of things to call next";
            }

        if (CURRENTMODULE === "error") {
            ERRORFLAG = true;
            CONTINUEPROGRAMFLAG = false;
        }

        return {
            module: CURRENTMODULE,
            continueProgram: CONTINUEPROGRAMFLAG,
            errFlag: ERRORFLAG,
            errMsg: ERRMSG
        }
    }

    getCurrentModule() {
        return {
            module: CURRENTMODULE,
            continueProgram: CONTINUEPROGRAMFLAG,
            errFlag: ERRORFLAG,
            errMsg: ERRMSG
        }
    }

    initialize() {
        NEXTMODULE = "startup"
        ERRORFLAG = false;
        ERRMSG = undefined;
        CONTINUEPROGRAMFLAG = true;
    }

    overrideSession(session) {
        NEXTMODULE = session;
    }
}

module.exports = StageManager;