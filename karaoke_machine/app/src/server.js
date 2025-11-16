const config = require('./server_config.json');
const fs = require('fs');
const { app } = require("./Express");
const https = require("https");
const server = https.createServer({
	key: fs.readFileSync(`./${config.cert_key_filename}`),
	cert: fs.readFileSync(`./${config.cert_filename}`)
}, app);
const { Server } = require("socket.io");

const { setupExpress } = require("./Express");
const { handleInitializeConnectionRequest, prepareServer, handleQueueKaraokeTrackRequest } = require("./requesthandlers.js");
const { setSpotifyWebToken, setSpotifyRefreshToken, setSessionMaster, saveSocketConnectionId, getStageClientId, getSocketConnectionId, checkClientId, checkSessionToken, getActiveSessions, getSpotifyRefreshToken, updateSessionStatus, getSessionCurrentModule, getSessionModuleParams, getSessionBasePlaylist, getNextRequestedKaraokeTrack2Process, getKaraokeQueue, cachedKaraokeTrackExists, getRequestingSessions, markTrackFailed, advanceKaraokeTrackRequestStatus, sessionMasterExists, saveUserData, getUserData, submitTriviaResponse, getOneTriviaResponse, getAllTriviaQuestionResponses, lockTriviaQuestion, getAllTriviaScores, cachedTrackExists, getKaraokeSessionStats, deleteUserData, getCurrentlyPlayingKaraokeTrack, setKaraokeTrackRequestFallbackOverrideFlag, getClientIdFromSocketId, isStageClientId, getSessionTokenFromClientId, clearSpotifyTokens, updateClientConnectionStatus } = require("./SQL");
const { refreshAuthorizationToken, fetchAllTracksFromPlaylist } = require("./Spotify");
const StageManager = require("./stagemanager");

const { setupLyricsManager, fetchLyrics } = require('./lyricsmanager.js');
const { broadcastToAllClients } = require('./socketUtils.js');
const { setupTrackManager, fetchKaraokeTrack, karaokeizeTrack } = require('./trackmanager.js');
const { getStageManager } = require('./utils/getStageManager.js');

const DEV_MODE = process.env.DEV_MODE.toUpperCase().replaceAll('"','') === 'TRUE';
let io
if(DEV_MODE) {
	console.log("**** Dev Mode Enabled ****");
	io = new Server(server, {
		cors: {
		  origin: "http://192.168.4.75:5173"
		}
	});
} else {
	io = new Server(server);
}

async function initialize() {
	global.io = io;
	global.disconnectedSessionCleanupTimeouts = [];
	setupExpress();
	await setupTrackManager();
	await setupLyricsManager();
	setupStageManagers();
	initializeActiveTokenRefreshIntervals();
	initializeKaraokeQueueProcessingIntervals();

	const response = await checkProcessingServerHealth();
	if (response.healthy) "Audio processing server connection test: SUCCESSFUL"
	else console.error("Audio processing server connection test: FAILED - Error Message:",response.errMsg)

	server.listen(config.listening_port, () => {
		console.log(`Karaoke server ready! Listening on port: ${config.listening_port}`);
	});
}

//TODO: periodically check the health of the audio server, signal error to active sessions if status is
//TODO: update client connection status

io.on("connection", (socket) => {
	console.log("A device has connected. Socked ID:", socket.id);

	socket.emit("ClientCredentials", async (res) => {
		let { clientId, sessionToken } = res;
		const isValidClientId = await checkClientId(clientId);
		const isValidSessionToken = await checkSessionToken(sessionToken);

		if (isValidClientId && isValidSessionToken) {		
			await saveSocketConnectionId(clientId, socket.id);
			console.log(`Credentials from socket (Socket ID: ${socket.id}) match existing client Id: ${clientId}. Socket ID updated!`);
			updateClientConnectionStatus(clientId, 'connected');
			if (await isStageClientId(clientId)) cancelDisconnectedSessionCleanupTimeout(sessionToken);
		}
	});
	
	socket.on("InitializeRequest", async (req) => {
		//console.log("Initialize Request:", req);
		console.log("Initialize request rececieved. SocketId:", socket.id);
		const res = await handleInitializeConnectionRequest(req, socket.id);

		//console.log("Initialize Response:", res);
		socket.emit("InitializeResponse", res);

		if (res.clientId && res.sessionToken) {
			await saveSocketConnectionId(res.clientId, socket.id);
		}
	});

	socket.on("UserJoined", async (req) => {
		console.log("User joined request received! Client Id:", req.clientId);

		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit( "UserJoined", {
			clientId: req.clientId,
			sessionToken: req.sessionToken,
			userData: req.payload
		});

		await saveUserData(req.clientId, {...req.payload});
	});

	socket.on("RemoveUser", async (req) => {
		console.log("User remove request received. Client Id:", req.clientId);
		await deleteUserData(req.clientId);
	});

	socket.on("NewSceneRequest", async (req) => {
		const isValidSessionToken = await checkSessionToken(req.sessionToken);
		if (!isValidSessionToken) return;
		
		const stageManager = getStageManager(req.sessionToken);
		let res = await stageManager.getNextScene();
		socket.emit("SceneResponse", res);
		broadcastToAllClients(req.sessionToken, "NewScene", res);
	});

	socket.on("CurrentSceneRequest", async (req) => {
		const isValidSessionToken = await checkSessionToken(req.sessionToken);
		if (!isValidSessionToken) return;

		const stageManager = getStageManager(req.sessionToken);
		let res = await stageManager.getCurrentScene();
		socket.emit("SceneResponse", res);
	});

	socket.on("StartSession", async (req) => {
		console.log("Session start request received!", req);
		
		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit("StartSession");
	});

	socket.on("RestartSession", async (req) => {
		const isValidSessionToken = await checkSessionToken(req.sessionToken);
		if (!isValidSessionToken) return;

		console.log("Restart request received!", req);
		const stageManager = getStageManager(req.sessionToken);
		stageManager.overrideScene("startup");
	})

	socket.on("SessionConfigInfo", async (req, callback) => {
		const sessionConfigInfo = req?.payload;
		if (req?.sessionToken === undefined || req?.clientId === undefined || sessionConfigInfo?.tokens === undefined || sessionConfigInfo?.playlistId === undefined) {
			console.log(`Error: Bad request - Recieved from client ${req.clientId}`);
			callback({status: 400, message: "Bad request"});
			return;
		}
		
		if (await sessionMasterExists(req.sessionToken)) {
			console.log(`Error: Session config info already set for session ${req.sessionToken} - Recieved from client ${req.clientId}`);
			callback({status: 400, message: "Error: Session config info already exists for this session"});
			return;
		}

		console.log(`Session config info received for session ${req.sessionToken}`);
		await setSpotifyWebToken(req.sessionToken, sessionConfigInfo.tokens.access_token);
		await setSpotifyRefreshToken(req.sessionToken, sessionConfigInfo.tokens.refresh_token);
		await setSessionMaster(req.sessionToken, req.clientId); // if we are getting a token from this client, they are the sessionMaster
		
		const refreshTimeInterval = Math.max(sessionConfigInfo.tokens.expires_in*1000*0.9, 300*1000*0.9);
		const intervalId = setInterval(() => {
			refreshAuthorizationToken(req.sessionToken)
			.catch((errMsg) => {
				handlefailedRefresh(req.sessionToken, errMsg);
			});
		}, refreshTimeInterval);

		const refreshIntervalExists = global.activeTokenRefreshIntervals.some(interval => interval.sessionToken === req.sessionToken);
		if (!refreshIntervalExists) {
			global.activeTokenRefreshIntervals.push({sessionToken: req.sessionToken, intervalId: intervalId});
		
		} else {
			const index = global.activeTokenRefreshIntervals.findIndex(interval => interval.sessionToken === req.sessionToken);
			const oldInterval = global.activeTokenRefreshIntervals[index].intervalId;
			clearInterval(oldInterval);
			global.activeTokenRefreshIntervals[index].intervalId = intervalId;
		}
		console.log("Token refresh interval set for session", req.sessionToken);

		const stageManager = getStageManager(req.sessionToken);
		stageManager.setBasePlaylist(sessionConfigInfo.playlistId);

		callback({status: 200, message: "Session config info saved successfully. Session master acknowledged!"});

		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit("MasterJoined");

		prepareServer(req.sessionToken);
	})

	socket.on("QueueKaraokeTrack", async (req) => {
		if (req.payload) handleQueueKaraokeTrackRequest(req, socket);
	})

	socket.on("SkipScene", async (req) => {
		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit("SkipScene");
	})

	socket.on("Server: IncreaseLyricOffset", async (req) => {
		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit("Stage: IncreaseLyricOffset", {value: req.payload});
		
	})

	socket.on("Server: DecreaseLyricOffset", async (req) => {
		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit("Stage: DecreaseLyricOffset", {value: req.payload});
	})

	socket.on("FetchUserData", async (clientId, callback) => {
		const userData = await getUserData(clientId);
		callback(userData);
	});

	socket.on("FallbackKaraokeSong", async (req) => {
		const currentTrack = await getCurrentlyPlayingKaraokeTrack(req.sessionToken);
		console.log(`Fallback request received from session '${req.sessionToken}' for track '${currentTrack.trackId}'`);
		await markTrackFailed(currentTrack.trackId);
		await setKaraokeTrackRequestFallbackOverrideFlag(currentTrack.trackId, req.sessionToken, currentTrack.clientId);
		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit("SkipScene");
	})

	socket.on("GetTrackSuggestion", async (sessionToken, callback) => {
		const karaokeQueue = await getKaraokeQueue(sessionToken);
		const tracksIdsToExlude = karaokeQueue.map((reqItem) => reqItem.trackId) // don't reccomend songs that are already on the Karaoke Queue!
		const playlistTracks = await fetchAllTracksFromPlaylist(sessionToken, await getSessionBasePlaylist(sessionToken));
		const suggestableTracks = playlistTracks.filter((track) => !tracksIdsToExlude.includes(track.id));

		if (suggestableTracks.length > 0) {
			const max = suggestableTracks.length;
        	const index = Math.floor(Math.random() * max);
        	const randTrack = suggestableTracks[index];
			callback(randTrack);
		} else {
			callback({});
		}
	});

	socket.on("Broadcast", async (req) => {
		await broadcastToAllClients(req.sessionToken, req.message, req.payload);
	});
	
	socket.on("ErrorSignal", async (req) => {
		const isValidSessionToken = await checkSessionToken(req.sessionToken);
		if (!isValidSessionToken) return;

		console.log(`Error signal received from session ${req.sessionToken}! Ending session.`);
		broadcastToAllClients(req.sessionToken, "ErrorSignal", req.payload);
		updateSessionStatus("error", req.sessionToken);
		removeStageManager(req.sessionToken);
		clearSpotifyTokens(req.sessionToken);
	});

	socket.on("SubmitTriviaResponse", async (req) => {
		console.log(`Trivia response received!. SessionToken: ${req.sessionToken}, QuestionId: ${req.payload.triviaQuestionId}, ClientId: ${req.clientId}, ResponseCode: ${req.payload.responseCode}`);
		await submitTriviaResponse(req.payload.triviaQuestionId, req.sessionToken, req.clientId, req.payload.responseCode);
	});

	socket.on("LockTriviaQuestion", async (triviaQuestionId, sessionToken, callback) => {
		console.log(`Locking trivia question. SessionToken: ${sessionToken}, QuestionId: ${triviaQuestionId}`);
		await lockTriviaQuestion(triviaQuestionId, sessionToken);
		
		const stageManager = getStageManager(sessionToken);
		stageManager.updateCurrentSceneParams('locked',true);
		const res = await stageManager.getCurrentScene();
		broadcastToAllClients(sessionToken, "NewScene", res);
		callback({status: 200});
	});

	socket.on("GetOneTriviaResponse", async (triviaQuestionId, sessionToken, clientId, callback) => {
		const userResponse = await getOneTriviaResponse(triviaQuestionId, sessionToken, clientId);
		callback(userResponse);
	});

	socket.on("GetAllTriviaQuestionResponses", async (triviaQuestionId, sessionToken, callback) => {
		const allResponses = await getAllTriviaQuestionResponses(triviaQuestionId, sessionToken);
		callback(allResponses);
	});

	socket.on("GetAllTriviaScores", async (sessionToken, callback) => {
		const allScores = await getAllTriviaScores(sessionToken);
		callback(allScores);
	});

	socket.on("GetKaraokeSessionStats", async (sessionToken, callback) => {
		const sessionStats = await getKaraokeSessionStats(sessionToken);
		callback(sessionStats);
	});

	socket.on("disconnect", async () => {
		console.log("A device has disconntected from the server. Socked ID:", socket.id);
		const clientId = await getClientIdFromSocketId(socket.id);
		updateClientConnectionStatus(clientId, 'disconnected');

		if (await isStageClientId(clientId)) {
			const sessionToken = await getSessionTokenFromClientId(clientId);
			console.log(`Stage client (clientId: ${clientId}) for session '${sessionToken}' was disconnected. Session is scheduled to be deactivated in 10 seconds if stage does not reconnect.`);
	
			const timeoutId = setTimeout(async () => {
				await endSession(sessionToken);
				const index = global.disconnectedSessionCleanupTimeouts.findIndex(timeout => timeout.sessionToken === sessionToken);
				if (index >= 0) global.disconnectedSessionCleanupTimeouts.splice(index, 1);
			}, 10000);
	
			global.disconnectedSessionCleanupTimeouts.push({sessionToken: sessionToken, timeoutId: timeoutId});
		}
	});
});

async function setupStageManagers() {
	global.stageManagers = [];

	const activeSessions = (await getActiveSessions()).map(session => session.sessionToken);
	for (let sessionToken of activeSessions) {
		console.log(`Setting up stage manager for session ${sessionToken}`);

		const currentScene = await getSessionCurrentModule(sessionToken);
		const currentSceneParamsStr = await getSessionModuleParams(sessionToken);
		const basePlaylistId = await getSessionBasePlaylist(sessionToken);
		const stageManager = new StageManager(sessionToken, {currentScene: currentScene, currentSceneParamsStr: currentSceneParamsStr, basePlaylistId: basePlaylistId});
		
		global.stageManagers.push({sessionToken: sessionToken, stageManager: stageManager});
	}
}

function removeStageManager(sessionToken) {
	const index = global.stageManagers.findIndex(stageManager => stageManager.sessionToken === sessionToken);
	if (index < 0) return;

	global.stageManagers.splice(index, 1);
	console.log(`Stage manager for ${sessionToken} deinstantiated.`);
}

function clearWebTokenRefreshInterval(sessionToken) {
	const index = global.activeTokenRefreshIntervals.findIndex(interval => interval.sessionToken === sessionToken);
	if (index < 0) return;

	const intervalId = global.activeTokenRefreshIntervals[index].intervalId;
	clearInterval(intervalId);
	global.activeTokenRefreshIntervals.splice(index, 1);
	console.log(`Web token refresh interval for ${sessionToken} cleared.`);
}

function cancelDisconnectedSessionCleanupTimeout(sessionToken) {
	const index = global.disconnectedSessionCleanupTimeouts.findIndex(timeout => timeout.sessionToken === sessionToken);
	if (index < 0) return;
	
	const timeoutId = global.disconnectedSessionCleanupTimeouts[index].timeoutId;
	clearTimeout(timeoutId);
	global.disconnectedSessionCleanupTimeouts.splice(index, 1);
	console.log(`Disconnected session cleanup for ${sessionToken} has been canceled.`);
}

async function initializeActiveTokenRefreshIntervals() {
	console.log("Rebuilding active token refresh intervals...");
	global.activeTokenRefreshIntervals = [];

	const activeSessions = (await getActiveSessions()).map(session => session.sessionToken);
	for (let sessionToken of activeSessions) {
		try {
			if(await sessionMasterExists(sessionToken)) {
				const expirationTimeInSeconds = await refreshAuthorizationToken(sessionToken);
				const refreshTimeInterval = Math.max(expirationTimeInSeconds*1000*0.9, 300*1000*0.9);

				const intervalId = setInterval(() => {
					refreshAuthorizationToken(sessionToken)
					.catch((errMsg) => {
						handlefailedRefresh(sessionToken, errMsg);
					});
				}, refreshTimeInterval);

				global.activeTokenRefreshIntervals.push({sessionToken: sessionToken, intervalId: intervalId});
				console.log(`Token refresh interval set for session '${sessionToken}'`);
			}

		} catch (errMsg) {
			handlefailedRefresh(sessionToken, errMsg);
		}
	}
}

async function handlefailedRefresh(sessionToken, errMsg) {
	console.log(`Signaling server error to session ${sessionToken}. Error:`, errMsg);
	const stageManager = getStageManager(sessionToken);
	const res = await stageManager.signalError(errMsg);
	const stageSocketId = await getSocketConnectionId(await getStageClientId(sessionToken));
	io.to(stageSocketId).emit("SceneResponse", res);
	updateSessionStatus("error", sessionToken);
	removeStageManager(sessionToken);
	clearWebTokenRefreshInterval(sessionToken);
	clearSpotifyTokens(sessionToken);
}

async function endSession(sessionToken) {
	console.log(`Signaling end of session for sessionToken '${sessionToken}'.`);
	const stageManager = getStageManager(sessionToken);
	if (!stageManager) return;

	const res = await stageManager.endSession();
	broadcastToAllClients(sessionToken,'SceneResponse', res);
	updateSessionStatus("ended", sessionToken);
	removeStageManager(sessionToken);
	clearWebTokenRefreshInterval(sessionToken);
	clearSpotifyTokens(sessionToken);
}

async function initializeKaraokeQueueProcessingIntervals() {
	console.log("Initializing karaoke queue processing intervals...");
	setInterval(async () => {
		const trackRequest = await getNextRequestedKaraokeTrack2Process();

		if (trackRequest?.status === 'requested') {
			console.log(`TrackId '${trackRequest.trackId}' submitted for processing`)

			await advanceKaraokeTrackRequestStatus(trackRequest.trackId);
			signalSessions(trackRequest.trackId);

			fetchKaraokeTrack(trackRequest.trackId)
			.then( async () => {
				fetchLyrics(trackRequest.trackId, trackRequest.sessionToken)
				.then( async () => {
					// if everything around the track has already been cached notify sessions
					// otherwise we'll send the track and update the sessions later via Express when we hear back from the audio processing server
					if (await cachedKaraokeTrackExists(trackRequest.trackId)) {
						await advanceKaraokeTrackRequestStatus(trackRequest.trackId);
						await signalSessions(trackRequest.trackId);
					
					} else if (await cachedTrackExists(trackRequest.trackId)) {
						try {
							await karaokeizeTrack(trackRequest.trackId);
						} catch (err) {
							const errMsg = `There was an error processing requested track (trackId: ${trackRequest.trackId}). ` + err;
							console.error(errMsg);
							await handleFailedStatus(trackRequest.trackId, errMsg);
						}
					} else {
						const errMsg = `There was an error processing requested track (trackId: ${trackRequest.trackId}). Track is not cached.`;
						console.error(errMsg);
						await handleFailedStatus(trackRequest.trackId, errMsg);
					}
				})
				.catch( async (err) => {
					const errMsg = `Unable to fetch karaoke lyrics for track (trackId: ${trackRequest.trackId}). ` + err;
					console.error(errMsg);
					await handleFailedStatus(trackRequest.trackId, errMsg);
				})
			})
			.catch( async (err) => {
				const errMsg = `Unable to download track (trackId: ${trackRequest.trackId}). ` + err;
				console.log(errMsg);
				await handleFailedStatus(trackRequest.trackId, errMsg);
			});
		
			async function handleFailedStatus(trackId, errorMessage) {
				await markTrackFailed(trackId, errorMessage);
				signalSessions(trackId, errorMessage);
			}

			async function signalSessions(trackId) {
				console.log(`Signaling updated track status for trackId '${trackId}'`);
				const sessions = await getRequestingSessions(trackId);
			
				for (sessionToken of sessions) {
					const karaokeQueue = await getKaraokeQueue(sessionToken);
					broadcastToAllClients(sessionToken,'KarokeQueueUpdate', karaokeQueue);
				}
			}
		}
	}, 10000);
}

async function checkProcessingServerHealth() {
	return new Promise(async (resolve) => {
		const hostname = config.km_audio_processor_host;
      	const port = config.km_audio_processor_port;

		const URL = `http://${hostname}:${port}/KMAudioSeparator/healthcheck`;
		fetch (URL, {method: "GET"})
		.then(async res => {
			if (res.status === 200) resolve({healthy: true, errMsg: ""});
			else {
				const errMsg = await res.json();
				resolve({healthy: false, errMsg: errMsg});
			}
		})
		.catch(() => {
			resolve({healthy: false, errMsg: "Unable to reach server"})
		})
	})
}

initialize();