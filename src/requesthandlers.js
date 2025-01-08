const StageManager = require("./stagemanager");
const { fetchKaraokeTrack } = require("./trackmanager");
const { getSessionModuleParams, startNewSession, checkSessionToken, assignClientId, checkClientId, retrieveSessionToken, setSpotifyWebToken, getSpotifyWebToken, setSessionMaster, getSessionCurrentModule, addTrack2KaraokeQueue, markTrackKaraokeReady, getKaraokeQueue, getCachedTrackPath, getCachedLyricsPath, markTrackFailed, getSocketConnectionId, getStageClientId, getAllSocketConnectionIdsForSession, getSessionBasePlaylist } = require("./SQL");
const { fetchLyrics } = require("./lyricsmanager");

async function handleInitializeConnectionRequest(req) {
	let { clientId, sessionToken, clientType } = req;

	const isValidClientId = await checkClientId(clientId, clientType);

	if (isValidClientId) {
		console.log("An existing client reconnected. clientId: " + clientId);
		if (clientType === "display") {
			sessionToken = await retrieveSessionToken(clientId);
			if (sessionToken === "") {
				console.log("Unable to reassign display sessionToken. Starting a new session.");
				sessionToken = await startNewSession();
			}
			console.log("Assigned sessionToken: " + sessionToken);
			const currentScene = await getSessionCurrentModule(sessionToken);
			const currentSceneParamsStr = await getSessionModuleParams(sessionToken);
            const basePlaylistId = await getSessionBasePlaylist(sessionToken);
			global.stageManager = new StageManager(sessionToken, {currentScene: currentScene, currentSceneParamsStr: currentSceneParamsStr, basePlaylistId: basePlaylistId});

		} else if (clientType === "user") {
			const isValidSessionToken = await checkSessionToken(sessionToken);
			if (!isValidSessionToken) {
				if (!isValidSessionToken) console.log(`Session token "(${sessionToken}" is not valid for clientId ${clientId}`);
				clientId = "";
				sessionToken = "";
			}
		}

	} else {
		console.log(`Client connection is using an unregistered or invalid clientId. clientType: ${clientType} clientId: '${clientId}'`);

		if (clientType === "display") {
			sessionToken = await startNewSession();
			console.log("New session token generated: " + sessionToken);
			global.stageManager = new StageManager(sessionToken, {basePlaylistId: req.basePlaylistId});
		}

		const isValidSessionToken = await checkSessionToken(sessionToken);

		if (sessionToken !== "" && isValidSessionToken) {
			clientId = await assignClientId(clientType, sessionToken);
			console.log("Assigned clientId: " + clientId);
		} else {
			console.log("Unable to assign clientId. Invalid session token: '" + sessionToken + "'");
			sessionToken = "";
			clientId = "";
		}
	}

	return { clientId, sessionToken };
}

async function prepareServer(sessionToken) {
	const spotifyWebToken = await getSpotifyWebToken(sessionToken);

	const res = {
		spotifyWebToken: spotifyWebToken
	}

	console.log(`Signaling ServerReady to session: ${sessionToken}`, res);
    const stageSocketId = await getSocketConnectionId(await getStageClientId(sessionToken));
	io.to(stageSocketId).emit("ServerReady",res);
}

async function handleQueueKaraokeTrackRequest(req) {
	const trackId = req.payload;
	await addTrack2KaraokeQueue(trackId, req.sessionToken, req.clientId);
	let karaokeQueue = await getKaraokeQueue(req.sessionToken);
    broadcastToAllClients(req.sessionToken,"KarokeQueueUpdate", karaokeQueue);

	fetchKaraokeTrack(trackId)
	.then( async () => {
		fetchLyrics(trackId, req.sessionToken)
		.then( async () => {
			await markTrackKaraokeReady(trackId);
			karaokeQueue = await getKaraokeQueue(req.sessionToken);
            broadcastToAllClients(req.sessionToken,"KarokeQueueUpdate", karaokeQueue);
		})
		.catch( async (error) => {
			console.log(`Unable to fetch karaoke lyrics for track (trackId: ${trackId}) `, error);
			await markTrackFailed(trackId);
			karaokeQueue = await getKaraokeQueue(req.sessionToken);
            broadcastToAllClients(req.sessionToken,"KarokeQueueUpdate", karaokeQueue);
		})
	})
	.catch( async (error) => {
		console.log(`Unable to fetch karaoke track (trackId: ${trackId}) `, error);
		await markTrackFailed(trackId);
		karaokeQueue = await getKaraokeQueue(req.sessionToken);
        broadcastToAllClients(req.sessionToken,"KarokeQueueUpdate", karaokeQueue);
	});
}

async function broadcastToAllClients(sessionToken, message, payload) {
    const clientSocketIds = await getAllSocketConnectionIdsForSession(sessionToken);
    console.log(clientSocketIds);

    for (const client of clientSocketIds) {
        global.io.to(client.socketConnectionId).emit(message, payload);
    }
}

module.exports = { handleInitializeConnectionRequest, prepareServer, handleQueueKaraokeTrackRequest }