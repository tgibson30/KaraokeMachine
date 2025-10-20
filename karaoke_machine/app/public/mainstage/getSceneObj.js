import { Startup_Module } from "./scenes/Startup.js";
import { Lobby_Module } from "./scenes/Lobby.js";
import { GettingStartedInfo_Module } from "./scenes/GettingStartedInfo.js";
import { DiscoverNewMusic_Module } from "./scenes/DiscoverNewMusic.js";
import { Error_Module } from "./scenes/Error.js";
import { Karaoke_Scene } from "./scenes/Karaoke.js";
import { MusicTriviaType1_Scene } from "./scenes/MusicTriviaType1.js";
import { VideoPlayer_Scene } from "./scenes/VideoPlayer.js";

export function getSceneObj(moduleStr, params) {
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
        case "discover_new_music":
            moduleObj = new DiscoverNewMusic_Module(params);
            break;
        case "karaoke":
            moduleObj = new Karaoke_Scene(params);
            break;
        case "music_trivia_type1":
            moduleObj = new MusicTriviaType1_Scene(params);
            break;
        case "video_player":
            moduleObj = new VideoPlayer_Scene(params);
            break;
        case "error":
            moduleObj = new Error_Module(params);
            break;
        default:
            moduleObj = undefined;
        }

    return moduleObj;
}