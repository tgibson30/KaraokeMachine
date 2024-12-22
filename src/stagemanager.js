const { getRandomSpotifyTrackFromPlaylist } = require("./spotify");
const { setSessionCurrentModule, setSessionNextModule, setSessionModuleParams } = require("./SQLQueries");

class StageManager {
    constructor(sessionToken, params){
        this.sessionToken = sessionToken;
        this.currentModule = params?.currentModule?params.currentModule:"";
        this.nextModule = params?.nextModule?params.nextModule:"startup";
        this.errorFlag = false;
        this.errMsg = undefined;
        this.continueProgramFlag = true;
        this.currentModuleParams = params?.currentModuleParamsStr?JSON.parse(params.currentModuleParamsStr):{};
        this.basePlaylistId = params?.basePlaylistId?params.basePlaylistId:'';
    }

    async getNextModule() {
        switch(this.nextModule) {
            case "startup":
                this.currentModule = "startup";
                this.nextModule = "lobby";
                break;
            case "lobby":
                this.currentModule = "lobby";
                this.nextModule = "info_screen";
                this.currentModuleParams.trackId = await getRandomSpotifyTrackFromPlaylist(this.sessionToken, this.basePlaylistId);

                if (!this.currentModuleParams.trackId) {
                    this.errorFlag = true;
                    this.errMsg = "Failed to fetch track. Module: lobby";
                    this.continueProgramFlag = false;
                }
                break;
            case "info_screen":
                this.currentModule = "info_screen";
                this.nextModule = "discover_new_music";
                break;
            case "discover_new_music":
                this.currentModule = "discover_new_music";
                this.nextModule = "discover_new_music";
                this.currentModuleParams.trackId = await getRandomSpotifyTrackFromPlaylist(this.sessionToken, this.basePlaylistId);
                
                if (!this.currentModuleParams.trackId) {
                    this.errorFlag = true;
                    this.errMsg = "Failed to fetch track. Module: discover_new_music";
                    this.continueProgramFlag = false;
                }
                break;
            case "error":
                this.currentModule = "error";
                this.errMsg = "Internal server error";
                this.nextModule = undefined;
                break;
            default:
                this.currentModule = "error";
                this.errMsg = "Server ran out of things to call next";
            }

        if (this.currentModule === "error") {
            this.errorFlag = true;
            this.continueProgramFlag = false;
        }

        setSessionCurrentModule(this.sessionToken, this.currentModule);
        setSessionNextModule(this.sessionToken, this.nextModule);
        setSessionModuleParams(this.sessionToken, JSON.stringify(this.currentModuleParams));

        return {
            module: this.currentModule,
            params: JSON.stringify(this.currentModuleParams),
            continueProgram: this.continueProgramFlag,
            errFlag: this.errorFlag,
            errMsg: this.errMsg
        }
    }

    getCurrentModule() {
        return {
            module: this.currentModule,
            params: JSON.stringify(this.currentModuleParams),
            continueProgram: this.continueProgramFlag,
            errFlag: this.errorFlag,
            errMsg: this.errMsg
        }
    }

    initialize() {
        this.nextModule = "startup";
        this.errorFlag = false;
        this.errMsg = undefined;
        this.continueProgramFlag = true;
        this.currentModuleParams = {};
    }

    overrideSession(session) {
        this.nextModule = session;
    }
}

module.exports = StageManager;