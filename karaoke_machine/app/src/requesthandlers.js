const config = require('./server_config.json');
const StageManager = require('./stagemanager');
const { fetchKaraokeTrack } = require('./trackmanager');
const { startNewSession, checkSessionToken, assignClientId, checkClientId, retrieveSessionToken, getSpotifyWebToken, addTrack2KaraokeQueue, getKaraokeQueue, markTrackFailed, getSocketConnectionId, getStageClientId, cachedKaraokeTrackExists, sessionMasterExists, getSessionMasterId, getActiveSessionCount } = require('./SQL');
const { fetchLyrics } = require('./lyricsmanager');
const { broadcastToAllClients } = require('./socketUtils');
const { getStageManager } = require('./utils/getStageManager');

async function handleInitializeConnectionRequest(req) {
	let { clientId, sessionToken, clientType } = req;

	const isValidClientId = await checkClientId(clientId);

	if (isValidClientId) {
		console.log("An existing client reconnected. clientId: " + clientId);

		if (clientType === 'display') {
			sessionToken = await retrieveSessionToken(clientId);
			const activeSessionCount = await getActiveSessionCount();

			if (activeSessionCount < config.max_concurrent_sessions) {
				if (sessionToken === '') {
					console.log("Unable to reassign display sessionToken. Starting a new session.");
					sessionToken = await startNewSession();
				}
				console.log("Assigned sessionToken: " + sessionToken);
			} else {
				console.log(`Unable to assign display sessionToken. Max concurrent sessions (${config.max_concurrent_sessions}) reached.`);
			}

		} else if (clientType === 'user') {
			const isValidSessionToken = await checkSessionToken(sessionToken);
			if (!isValidSessionToken) {
				if (!isValidSessionToken) console.log(`Session token "(${sessionToken}" is not valid for clientId ${clientId}`);
				clientId = '';
				sessionToken = '';
			}
		}

	} else {
		console.log(`Client connection is using an unregistered or invalid clientId. clientType: ${clientType} clientId: '${clientId}'`);

		if (clientType === 'display') {
			const activeSessionCount = await getActiveSessionCount();

			if (activeSessionCount < config.max_concurrent_sessions) {
				sessionToken = await startNewSession();
				console.log("New session token generated: " + sessionToken);
				const stageManager = new StageManager(sessionToken);
				global.stageManagers.push({sessionToken: sessionToken, stageManager: stageManager});
			} else {
				console.log(`Unable to assign display sessionToken. Max concurrent sessions (${config.max_concurrent_sessions}) reached.`);	
			}
		}

		const isValidSessionToken = await checkSessionToken(sessionToken);
		if (isValidSessionToken) {
			clientId = await assignClientId(clientType, sessionToken);
			console.log("Assigned clientId: " + clientId);
		} else {
			console.log(`Unable to assign clientId. Invalid session token: '${sessionToken}'`);
			sessionToken = '';
			clientId = '';
		}
	}

	// pass along the web authentication token (if we have one for the session already) and karaoke queue
	const sessionMasterId = await getSessionMasterId(sessionToken);
	let spotifyWebToken = '';
	let karaokeQueue = [];
	let currentScene;

	if (sessionToken) {  //sessionMasterId ?
		spotifyWebToken = await getSpotifyWebToken(sessionToken);
		karaokeQueue = await getKaraokeQueue(sessionToken);
		const stageManager = getStageManager(sessionToken);
		currentScene = stageManager.getCurrentScene();
	}

	return {
		clientId: clientId,
		sessionToken: sessionToken,
		sessionMasterId: sessionMasterId,
		spotifyWebToken: spotifyWebToken,
		currentScene: currentScene,
		karaokeQueue: karaokeQueue
	};
}

async function prepareServer(sessionToken) {
	const spotifyWebToken = await getSpotifyWebToken(sessionToken);

	const res = {
		spotifyWebToken: spotifyWebToken
	}

	console.log(`Signaling ServerReady to session: ${sessionToken}`);
    const stageSocketId = await getSocketConnectionId(await getStageClientId(sessionToken));
	io.to(stageSocketId).emit('ServerReady',res);
}

async function handleQueueKaraokeTrackRequest(req) {
	if (req.payload.trackId) {
		await addTrack2KaraokeQueue(req.payload.trackId, req.payload.secret, req.sessionToken, req.clientId);
		let karaokeQueue = await getKaraokeQueue(req.sessionToken);
		broadcastToAllClients(req.sessionToken,'KarokeQueueUpdate', karaokeQueue);
	} else {
		console.error("Invalid karaoke track request recieved from session:", req.sessionToken);
	}
}

module.exports = { handleInitializeConnectionRequest, prepareServer, handleQueueKaraokeTrackRequest }