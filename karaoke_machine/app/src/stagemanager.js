const { broadcastToAllClients } = require('./socketUtils');
const { getRandomSpotifyTrackFromPlaylist, fetchSpotifyMetadata, getTrackNameFromMetadata } = require('./Spotify');
const { saveSessionCurrentModule, saveSessionModuleParams, getNextKaraokeTrack, getKaraokeQueue, markKaraokeTrackRequestPlaying, markKaraokeTrackRequestPlayed, saveSessionBasePlaylist, generateNextTriviaQuestionId, markKaraokeTrackRequestFallbackAttemptSuccessful, markKaraokeTrackRequestFallbackAttemptFailed, getSpotifyWebToken, markKaraokeTrackRequestFallbackAttempting, getCurrentlyPlayingKaraokeTrack } = require('./SQL');
const { fetchTriviaQuestion, generateRandomIntArray } = require('./utils/triviaUtils');
const { fetchYouTubeKaraokevideoIdFromSearchTerm } = require('./utils/YouTubeUtils');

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

            case 'karaoke':
                //this.currentScene = 'karaoke';
                let canPlayTrack = false;
                let videoId;

                const trackRequest = await getNextKaraokeTrack(this.sessionToken);

                if (trackRequest && trackRequest.status === 'ready') {
                    canPlayTrack = true;
                } else if (trackRequest) { // fallback to youtube karaoke playback
                    console.log(`Attempting fallback karaoke for session '${this.sessionToken}' on track ${trackRequest.trackId}`);
                    await markKaraokeTrackRequestFallbackAttempting(trackRequest.trackId, this.sessionToken, trackRequest.clientId);
                    const authorizationToken = await getSpotifyWebToken(this.sessionToken);
                    const trackMetadata = await fetchSpotifyMetadata(trackRequest.trackId, authorizationToken);
                    const trackName = getTrackNameFromMetadata(trackMetadata);

                    videoId = await fetchYouTubeKaraokevideoIdFromSearchTerm(trackName);
                    if (videoId) {
                        await markKaraokeTrackRequestFallbackAttemptSuccessful(trackRequest.trackId, this.sessionToken, trackRequest.clientId);
                        canPlayTrack = true;
                        console.log(`Fallback attempt for session '${this.sessionToken}' on track '${trackRequest.trackId}' successful.`)
                    } else {
                        await markKaraokeTrackRequestFallbackAttemptFailed(trackRequest.trackId, this.sessionToken, trackRequest.clientId);
                        console.log(`Fallback attempt for session '${this.sessionToken}' on track '${trackRequest.trackId}' failed.`);
                    }
                }

                if (canPlayTrack) {
                    this.currentSceneParams = {};
                    this.currentSceneParams.clientId = trackRequest.clientId;
                    this.currentSceneParams.trackId = trackRequest.trackId;
                    if (videoId) {
                        this.currentSceneParams.videoId = videoId;
                        this.currentScene = 'video_player'; // change the scene to video_player if we are using fallback karaoke method
                    }
                    await markKaraokeTrackRequestPlaying(trackRequest.trackId, this.sessionToken, trackRequest.clientId);
                }

                const karaokeQueue = await getKaraokeQueue(this.sessionToken);
                broadcastToAllClients(this.sessionToken, 'KarokeQueueUpdate', karaokeQueue);

                if (canPlayTrack) break; // put the break in the conditional so we flow into music_trivia_type1 if we can't play the current track (both track request and fallback method failed)
            
            case 'music_trivia_type1':
                this.currentScene = 'music_trivia_type1'; // we have to set this in case we're flowing in from karaoke case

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

            case 'discover_new_music':
                this.currentSceneParams = {};
                this.currentSceneParams.trackId = await getRandomSpotifyTrackFromPlaylist(this.sessionToken, this.basePlaylistId);
                
                if (!this.currentSceneParams.trackId) {
                    this.errorFlag = true;
                    this.errMsg = 'Failed to fetch track. Scene: discover_new_music';
                    this.continueProgramFlag = false;
                }
                break;
            
            case 'video_player':
                //this.currentScene = 'video_player';
                this.currentSceneParams = {};
            break;

            case 'end_of_session':
                //this.currentScene = 'video_player';
                this.currentSceneParams = {};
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
        let nextSceneOverride = '';
        if (this.currentScene === 'karaoke' || this.currentScene === 'video_player') {
            // const trackId = this.currentSceneParams.trackId;
            // const clientId = this.currentSceneParams.clientId;

            const currentTrack = await getCurrentlyPlayingKaraokeTrack(this.sessionToken);
            console.log("getNextScene",currentTrack);
            if (currentTrack.fallbackOverrideFlag && currentTrack.fallbackStatus === 'not attempted') { // if fallback has been requested, go directly to karaoke again, skip trivia
                nextSceneOverride = 'karaoke';
            } else {
                await markKaraokeTrackRequestPlayed(currentTrack.trackId, this.sessionToken, currentTrack.clientId);
            }

            const karaokeQueue = await getKaraokeQueue(this.sessionToken);
            broadcastToAllClients(this.sessionToken, 'KarokeQueueUpdate', karaokeQueue);
        }

        // these scenes should only run once
        if (this.currentScene === '') this.currentScene = 'startup';
        else if (this.currentScene === 'startup') this.currentScene = 'lobby';
        else if (this.currentScene === 'lobby') this.currentScene = 'info_screen';
        else { // these scenes can be run any number of times
            if (nextSceneOverride) this.currentScene = nextSceneOverride;
            else if (this.currentScene === 'info_screen') this.currentScene = 'music_trivia_type1';
            else if (this.currentScene === 'music_trivia_type1') this.currentScene = 'karaoke';
            else if (['karaoke', 'video_player'].includes(this.currentScene)) this.currentScene = 'music_trivia_type1';
            
            // if (this.currentScene === 'karaoke') {
            //     const track = await getNextKaraokeTrack(this.sessionToken);
            //     if (track?.status !== 'ready') this.currentScene = 'music_trivia_type1';
            // }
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

    endSession() {
        this.currentScene = 'end_of_session';
        return this.sceneSelector();
    }

    signalError(errMsg) {
        this.currentScene = 'error';
        this.errMsg = "Internal server error: " + errMsg;
        return this.sceneSelector();
    }
}

module.exports = StageManager;