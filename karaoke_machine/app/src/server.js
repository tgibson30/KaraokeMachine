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
const { setSpotifyWebToken, setSpotifyRefreshToken, setSessionMaster, saveSocketConnectionId, getStageClientId, getSocketConnectionId, checkClientId, checkSessionToken, getActiveSessions, getSpotifyRefreshToken, updateSessionStatus, getSessionCurrentModule, getSessionModuleParams, getSessionBasePlaylist, getNextRequestedKaraokeTrack2Process, getKaraokeQueue, cachedKaraokeTrackExists, getRequestingSessions, markTrackFailed, advanceKaraokeTrackRequestStatus, SessionMasterExists, saveUserData, getUserData } = require("./SQL");
const { refreshAuthorizationToken } = require("./Spotify");
const StageManager = require("./stagemanager");

const { fetchLyrics } = require('./lyricsmanager.js');
const { broadcastToAllClients } = require('./socketUtils.js');
const { fetchKaraokeTrack } = require('./trackmanager.js');
const { generateRandomColor } = require('./utils/generateRandomColor.js');

global.io = io;
setupExpress();
setupStageManagers();
initializAactiveTokenRefreshIntervals();
initializeKaraokeQueueProcessingIntervals();

//TODO: periodically check the health of the audio server, signal error to active sessions if status is

io.on("connection", (socket) => {
	console.log("A device has connected. Socked ID:", socket.id);

	socket.emit("ClientCredentials", async (res) => {
		let { clientId, sessionToken, clientType } = res;
		const isValidClientId = await checkClientId(clientId, clientType);
		const isValidSessionToken = await checkSessionToken(sessionToken);

		if (isValidClientId && isValidSessionToken) {
			console.log(`Credentials from socket (Socket ID: ${socket.id}) match existing client Id: ${clientId}. Socket ID updated!`);
			await saveSocketConnectionId(clientId, socket.id);
		}
	});
	
	socket.on("InitializeRequest", async (req) => {
		console.log("Initialize Request:", req);
		const res = await handleInitializeConnectionRequest(req, socket.id);

		console.log("Initialize Response:", res);
		socket.emit( "InitializeResponse", res);

		if (res.clientId && res.sessionToken) {
			await saveSocketConnectionId(res.clientId, socket.id);
		}
	});

	socket.on("UserJoined", async (req) => {
		console.log("User joined request received! Client Id:", req.clientId);
		let userName = (req.payload?.name)?req.payload?.name:'Unknown';
		if (userName.length > 100) userName = userName.substring(0, 99);
		const iconColor = generateRandomColor();

		const stageSocketId = await getSocketConnectionId(await getStageClientId(req.sessionToken));
		io.to(stageSocketId).emit( "UserJoined", {
			clientId: req.clientId,
			sessionToken: req.sessionToken,
			userData: {...req.payload, name: userName, iconColor: iconColor}
		});

		saveUserData(req.clientId, userName, iconColor);
	});

	socket.on("NewSceneRequest", async (req) => {
		console.log("New Scene Request: ", req);
		const stageManager = getStageManager(req.sessionToken);
		let res = await stageManager.getNextScene();
		console.log("New Scene Response:", res);
		socket.emit("SceneResponse", res);
	});

	socket.on("CurrentSceneRequest", async (req) => {
		console.log("Current Scene Request: ", req);
		const stageManager = getStageManager(req.sessionToken);
		let res = await stageManager.getCurrentScene();
		console.log("Current Scene Response:", res);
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
		const res = {
			clientId: clientId,
			name: userData.name,
			iconColor: userData.iconColor
		};
		callback(res);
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

function getStageManager(sessionToken) {
	const index = global.stageManagers.findIndex(stageManager => stageManager.sessionToken === sessionToken);
	return global.stageManagers[index].stageManager;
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
					// if everything around the track has already been cached notify sessions otherwise we'll update the sessions later via Express when we hear back from the audio processing server
					if (await cachedKaraokeTrackExists(trackRequest.trackId)) {
						await advanceKaraokeTrackRequestStatus(trackRequest.trackId);
						await signalSessions(trackRequest.trackId);
					}
				})
				.catch( async (err) => {
					console.error(`Unable to fetch karaoke lyrics for track (trackId: ${trackRequest.trackId}) `, err);
					await handleFailedStatus(trackRequest.trackId);
				})
			})
			.catch( async (err) => {
				console.log(`Unable to fetch karaoke track (trackId: ${trackRequest.trackId}) `, err);
				await handleFailedStatus(trackRequest.trackId);
			});
		
			async function handleFailedStatus(trackId) {
				await markTrackFailed(trackId);
				signalSessions(trackId);
			}

			async function signalSessions(trackId) {
				console.log(`Signaling ready track status for trackId '${trackId}'`);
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