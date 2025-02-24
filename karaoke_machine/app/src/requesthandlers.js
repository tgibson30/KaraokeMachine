const StageManager = require('./stagemanager');
const { fetchKaraokeTrack } = require('./trackmanager');
const { startNewSession, checkSessionToken, assignClientId, checkClientId, retrieveSessionToken, getSpotifyWebToken, addTrack2KaraokeQueue, getKaraokeQueue, markTrackFailed, getSocketConnectionId, getStageClientId, cachedKaraokeTrackExists, SessionMasterExists, getSessionMasterId } = require('./SQL');
const { fetchLyrics } = require('./lyricsmanager');
const { broadcastToAllClients } = require('./socketUtils');

async function handleInitializeConnectionRequest(req) {
	let { clientId, sessionToken, clientType } = req;

	const isValidClientId = await checkClientId(clientId, clientType);

	if (isValidClientId) {
		console.log("An existing client reconnected. clientId: " + clientId);

		if (clientType === 'display') {
			sessionToken = await retrieveSessionToken(clientId);
			if (sessionToken === '') {
				console.log("Unable to reassign display sessionToken. Starting a new session.");
				sessionToken = await startNewSession();
			}
			console.log("Assigned sessionToken: " + sessionToken);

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
			sessionToken = await startNewSession();
			console.log("New session token generated: " + sessionToken);
			const stageManager = new StageManager(sessionToken, {basePlaylistId: req.basePlaylistId})
			global.stageManagers.push({sessionToken: sessionToken, stageManager: stageManager});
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
	if (sessionMasterId && sessionToken) {
		spotifyWebToken = await getSpotifyWebToken(sessionToken);
		karaokeQueue = await getKaraokeQueue(sessionToken);
	}
	
	return {clientId: clientId, sessionToken: sessionToken, sessionMasterId: sessionMasterId, spotifyWebToken: spotifyWebToken, karaokeQueue: karaokeQueue};
}

async function prepareServer(sessionToken) {
	const spotifyWebToken = await getSpotifyWebToken(sessionToken);

	const res = {
		spotifyWebToken: spotifyWebToken
	}

	console.log(`Signaling ServerReady to session: ${sessionToken}`, res);
    const stageSocketId = await getSocketConnectionId(await getStageClientId(sessionToken));
	io.to(stageSocketId).emit('ServerReady',res);
}

async function handleQueueKaraokeTrackRequest(req) {
	const trackId = req.payload;
	await addTrack2KaraokeQueue(trackId, req.sessionToken, req.clientId);
	let karaokeQueue = await getKaraokeQueue(req.sessionToken);
    broadcastToAllClients(req.sessionToken,'KarokeQueueUpdate', karaokeQueue);

	// fetchKaraokeTrack(trackId)
	// .then( async () => {
	// 	fetchLyrics(trackId, req.sessionToken)
	// 	.then( async () => {
	// 		// if everything around the track has already been cached notify sessions otherwise we'll update the sessions via Express when we hear back from the audio processing server
	// 		if (await cachedKaraokeTrackExists(trackId)) {
	// 			karaokeQueue = await getKaraokeQueue(req.sessionToken);
	// 			broadcastToAllClients(req.sessionToken,'KarokeQueueUpdate', karaokeQueue);
	// 		}
	// 	})
	// 	.catch( async (error) => {
	// 		console.error(`Unable to fetch karaoke lyrics for track (trackId: ${trackId}) `, error);
	// 		await handleFailedStatus();
	// 	})
	// })
	// .catch( async (error) => {
	// 	console.log(`Unable to fetch karaoke track (trackId: ${trackId}) `, error);
	// 	await handleFailedStatus();
	// });

	// async function handleFailedStatus() {
	// 	await markTrackFailed(trackId);
	// 	karaokeQueue = await getKaraokeQueue(req.sessionToken);
    //     broadcastToAllClients(req.sessionToken,'KarokeQueueUpdate', karaokeQueue);
	// }
}

module.exports = { handleInitializeConnectionRequest, prepareServer, handleQueueKaraokeTrackRequest }