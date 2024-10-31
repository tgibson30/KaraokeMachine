import { Startup_Module } from "../scenes/startup.js";
import { Lobby_Module } from "../scenes/lobby.js";
import { GettingStartedInfo_Module } from "../scenes/gettingstartedinfo.js";
import { Error_Module } from "../scenes/error.js";

export function getModuleObj(moduleStr, params) {
    let moduleObj = undefined;

    switch(moduleStr) {
        case "startup":
            moduleObj = new Startup_Module(params);
            break;
        case "lobby":
            moduleObj = new Lobby_Module(params);
            break;
        case "info_screen":
            moduleObj = new GettingStartedInfo_Module(params);
            break;
        case "error":
            moduleObj = new Error_Module(params);
            break;
        default:
            moduleObj = undefined;
        }

    return moduleObj;
}