const { broadcastToAllClients } = require('./socketUtils');
const { getRandomSpotifyTrackFromPlaylist } = require('./Spotify');
const { saveSessionCurrentModule, saveSessionModuleParams, getNextKaraokeTrack, getKaraokeQueue, markKaraokeTrackRequestPlaying, markKaraokeTrackRequestPlayed, saveSessionBasePlaylist, generateNextTriviaQuestionId } = require('./SQL');
const { fetchTriviaQuestion, generateRandomIntArray } = require('./utils/triviaUtils');

class StageManager {
    constructor(sessionToken, params){
        this.sessionToken = sessionToken;
        this.currentScene = params?.currentScene?params.currentScene:'';
        this.errorFlag = false;
        this.errMsg = undefined;
        this.continueProgramFlag = true;
        this.currentSceneParams = params?.currentSceneParamsStr?JSON.parse(params.currentSceneParamsStr):{};
        this.basePlaylistId = params?.basePlaylistId?params.basePlaylistId:'';
    }

    async sceneSelector() {
        switch(this.currentScene) {
            case 'startup':
                break;

            case 'lobby':
                this.currentSceneParams = {};
                this.currentSceneParams.trackId = await getRandomSpotifyTrackFromPlaylist(this.sessionToken, this.basePlaylistId);

                if (!this.currentSceneParams.trackId) {
                    this.errorFlag = true;
                    this.errMsg = 'Failed to fetch track. Scene: lobby';
                    this.continueProgramFlag = false;
                }
                break;

            case 'info_screen':
                break;

            case 'discover_new_music':

                this.currentSceneParams = {};
                this.currentSceneParams.trackId = await getRandomSpotifyTrackFromPlaylist(this.sessionToken, this.basePlaylistId);
                
                if (!this.currentSceneParams.trackId) {
                    this.errorFlag = true;
                    this.errMsg = 'Failed to fetch track. Scene: discover_new_music';
                    this.continueProgramFlag = false;
                }
                break;

            case 'karaoke':
                this.currentScene = 'karaoke';

                const trackRequest = (await getNextKaraokeTrack(this.sessionToken));
                this.currentSceneParams = {};
                this.currentSceneParams.clientId = trackRequest.clientId;
                this.currentSceneParams.trackId = trackRequest.trackId;

                await markKaraokeTrackRequestPlaying(trackRequest.trackId, this.sessionToken, trackRequest.clientId);
                const karaokeQueue = await getKaraokeQueue(this.sessionToken);
                broadcastToAllClients(this.sessionToken, 'KarokeQueueUpdate', karaokeQueue);

                break;
            
            case 'music_trivia_type1':
                this.currentScene = 'music_trivia_type1';

                this.currentSceneParams = {};
                this.currentSceneParams.triviaQuestionId = await generateNextTriviaQuestionId(this.sessionToken);
                this.currentSceneParams.trackId = await getRandomSpotifyTrackFromPlaylist(this.sessionToken, this.basePlaylistId);
                this.currentSceneParams.triviaQuestion = await fetchTriviaQuestion();
                this.currentSceneParams.answerOrder = generateRandomIntArray(4);
                this.currentSceneParams.locked = false;
                
                if (!this.currentSceneParams.trackId) {
                    this.errorFlag = true;
                    this.errMsg = 'Failed to fetch track. Scene: music_trivia_type1';
                    this.continueProgramFlag = false;
                }

                if (!this.currentSceneParams.triviaQuestion) {
                    this.errorFlag = true;
                    this.errMsg = 'Failed to fetch trivia question. Scene: music_trivia_type1';
                    this.continueProgramFlag = false;
                }
                break;

            case 'error':
                this.currentScene = 'error';
                this.errMsg?this.errMsg:'Internal server error';
                break;

            default:
                this.currentScene = 'error';
                this.errMsg = 'Server ran out of things to call next!';
            }

        if (this.currentScene === 'error') {
            this.errorFlag = true;
            this.continueProgramFlag = false;
        }

        saveSessionCurrentModule(this.sessionToken, this.currentScene);
        saveSessionModuleParams(this.sessionToken, JSON.stringify(this.currentSceneParams));

        return {
            scene: this.currentScene,
            params: JSON.stringify(this.currentSceneParams),
            continueProgram: this.continueProgramFlag,
            errFlag: this.errorFlag,
            errMsg: this.errMsg
        }
    }

    getCurrentScene() {
        return {
            scene: this.currentScene,
            params: JSON.stringify(this.currentSceneParams),
            continueProgram: this.continueProgramFlag,
            errFlag: this.errorFlag,
            errMsg: this.errMsg
        }
    }

    updateCurrentSceneParams(attribute, value) {
        this.currentSceneParams[attribute] = value;
        saveSessionModuleParams(this.sessionToken, JSON.stringify(this.currentSceneParams));
    }

    async getNextScene() {
        if (this.currentScene === 'karaoke') {
            const trackId = this.currentSceneParams.trackId;
            const clientId = this.currentSceneParams.clientId;

            await markKaraokeTrackRequestPlayed(trackId, this.sessionToken, clientId);
            const karaokeQueue = await getKaraokeQueue(this.sessionToken);
            broadcastToAllClients(this.sessionToken, 'KarokeQueueUpdate', karaokeQueue);
        }

        // these scenes should only run once
        if (this.currentScene === '') this.currentScene = 'startup';
        else if (this.currentScene === 'startup') this.currentScene = 'info_screen';
        else if (this.currentScene === 'info_screen') this.currentScene = 'lobby';
        else { // these scenes can be run any number of times
            if (this.currentScene === 'lobby') this.currentScene = 'music_trivia_type1';
            //else if (this.currentScene === 'discover_new_music') this.currentScene = 'music_trivia_type1';
            else if (this.currentScene === 'music_trivia_type1') this.currentScene = 'karaoke';
            else if (this.currentScene === 'karaoke') this.currentScene = 'music_trivia_type1';

            if (this.currentScene === 'karaoke') {
                const track = await getNextKaraokeTrack(this.sessionToken);
                if (track?.status !== 'ready') this.currentScene = 'music_trivia_type1';
            }
        }

        return this.sceneSelector();
    }

    initialize() {
        this.currentScene = '';
        this.errorFlag = false;
        this.errMsg = undefined;
        this.continueProgramFlag = true;
        this.currentSceneParams = {};
        saveSessionCurrentModule(this.sessionToken, this.currentScene);
        saveSessionModuleParams(this.sessionToken, JSON.stringify(this.currentSceneParams));
    }

    setBasePlaylist(playlistId) {
        this.basePlaylistId = playlistId;
        saveSessionBasePlaylist(this.sessionToken, playlistId);
    }

    overrideScene(sceneName) {
        this.currentScene = sceneName;
        if (sceneName === 'startup') initialize();
    }

    signalError(errMsg) {
        this.currentScene = 'error';
        this.errMsg = "Internal server error: " + errMsg;
        return this.sceneSelector();
    }
}

module.exports = StageManager;