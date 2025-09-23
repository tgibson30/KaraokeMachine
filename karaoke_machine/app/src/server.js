const config = require('./server_config.json');

const fs = require('fs');
const { app } = require("./Express");
const https = require("https");
const server = https.createServer({
	key: fs.readFileSync(`./${config.cert_key_filename}`),
	cert: fs.readFileSync(`./${config.cert_filename}`)
}, app);
const { Server } = require("socket.io");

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

const { setupExpress } = require("./Express");
const { handleInitializeConnectionRequest, prepareServer, handleQueueKaraokeTrackRequest } = require("./requesthandlers.js");
const { setSpotifyWebToken, setSpotifyRefreshToken, setSessionMaster, saveSocketConnectionId, getStageClientId, getSocketConnectionId, checkClientId, checkSessionToken, getActiveSessions, getSpotifyRefreshToken, updateSessionStatus, getSessionCurrentModule, getSessionModuleParams, getSessionBasePlaylist, getNextRequestedKaraokeTrack2Process, getKaraokeQueue, cachedKaraokeTrackExists, getRequestingSessions, markTrackFailed, advanceKaraokeTrackRequestStatus, SessionMasterExists, saveUserData, getUserData, submitTriviaResponse, getOneTriviaResponse, getAllTriviaQuestionResponses, lockTriviaQuestion, getAllTriviaScores, cachedTrackExists, getKaraokeSessionStats } = require("./SQL");
const { refreshAuthorizationToken, fetchAllTracksFromPlaylist } = require("./Spotify");
const StageManager = require("./stagemanager");

const { fetchLyrics } = require('./lyricsmanager.js');
const { broadcastToAllClients } = require('./socketUtils.js');
const { fetchKaraokeTrack, karaokeizeTrack } = require('./trackmanager.js');
const { getStageManager } = require('./utils/getStageManager.js');

global.io = io;
setupExpress();
setupStageManagers();
initializAactiveTokenRefreshIntervals();
initializeKaraokeQueueProcessingIntervals();

//TODO: periodically check the health of the audio server, signal error to active sessions if status is

io.on("connection", (socket) => {
	console.log("A device has connected. Socked ID:", socket.id);

	socket.emit("ClientCredentials", async (res) => {
		let { clientId, sessionToken } = res;
		const isValidClientId = await checkClientId(clientId);
		const isValidSessionToken = await checkSessionToken(sessionToken);

		if (isValidClientId && isValidSessionToken) {		
			await saveSocketConnectionId(clientId, socket.id);
			console.log(`Credentials from socket (Socket ID: ${socket.id}) match existing client Id: ${clientId}. Socket ID updated!`);
		}
	});
	
	socket.on("InitializeRequest", async (req) => {
		//console.log("Initialize Request:", req);
		console.log("Initialize request rececieved. SocketId:", socket.id);
		const res = await handleInitializeConnectionRequest(req, socket.id);

		//console.log("Initialize Response:", res);
		socket.emit( "InitializeResponse", res);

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

	socket.on("NewSceneRequest", async (req) => {
		//console.log("New Scene Request: ", req);
		const stageManager = getStageManager(req.sessionToken);
		let res = await stageManager.getNextScene();
		//console.log("New Scene Response:", res);
		socket.emit("SceneResponse", res);
		broadcastToAllClients(req.sessionToken, "NewScene", res);
	});

	socket.on("CurrentSceneRequest", async (req) => {
		//console.log("Current Scene Request: ", req);
		const stageManager = getStageManager(req.sessionToken);
		let res = await stageManager.getCurrentScene();
		//console.log("Current Scene Response:", res);
		socket.emit("SceneResponse", res);
	});

	socket.on("StartSession", async (req) => {
		console.log("Session start request received!", req);
		
		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit("StartSession");
	});

	socket.on("RestartSession", (req) => {
		console.log("Restart request received!", req);
		const stageManager = getStageManager(req.sessionToken);
		stageManager.overrideScene("startup");
	})

	socket.on("WebAuthTokens", async (req) => {
		console.log("Spotify web token received!", req);
		const tokens = req.payload;
		await setSpotifyWebToken(req.sessionToken, tokens.access_token);
		await setSpotifyRefreshToken(req.sessionToken, tokens.refresh_token);
		setSessionMaster(req.sessionToken, req.clientId); // if we are getting a token from this client, they are the sessionMaster
		
		const intervalId = setInterval(() => {
			refreshAuthorizationToken(req.sessionToken);
		}, tokens.expires_in*1000*0.9);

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
	global.stageManagers.splice(index, 1);
}

async function initializAactiveTokenRefreshIntervals() {
	global.activeTokenRefreshIntervals = [];

	const activeSessions = (await getActiveSessions()).map(session => session.sessionToken);
	for (let sessionToken of activeSessions) {
		try {
			if(await SessionMasterExists(sessionToken)) {
				const expirationTimeInSeconds = await refreshAuthorizationToken(sessionToken);

				const intervalId = setInterval(() => {
					refreshAuthorizationToken(sessionToken);
				}, expirationTimeInSeconds*1000*0.9);

				global.activeTokenRefreshIntervals.push({sessionToken: sessionToken, intervalId: intervalId});
			}

		} catch (error) {
			console.log(error);

			console.log(`Signaling error to session ${sessionToken}`);
			const stageManager = getStageManager(sessionToken);
			const res = await stageManager.signalError();

			const stageSocketId = await getSocketConnectionId(await getStageClientId(sessionToken));
			io.to(stageSocketId).emit("SceneResponse", res);
			updateSessionStatus("error", sessionToken);

			removeStageManager(sessionToken);
			console.log(`Stage manager for ${sessionToken} removed.`);
		}
	}
}

async function initializeKaraokeQueueProcessingIntervals() {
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

server.listen(config.listening_port, () => {
	console.log(`listening on port: ${config.listening_port}`);
});