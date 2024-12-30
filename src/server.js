const express = require("express");
const app = express();
const http = require("http");
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server);
const mysql = require("mysql2/promise"); // password: kGCTPpPbG3
const path = require("path");
const fs = require('fs');
const StageManager = require("./stagemanager");
const { fetchKaraokeTrack } = require("./trackmanager");
const { getSessionModuleParams, startNewSession, checkSessionToken, assignClientId, checkClientId, retrieveSessionToken, setSpotifyWebToken, getSpotifyWebToken, setSessionMaster, getSessionCurrentModule, addTrack2KaraokeQueue, markTrackKaraokeReady, getKaraokeQueue, getCachedTrackPath, getCachedLyricsPath, markTrackFailed } = require("./SQLQueries");
const { fetchLyrics } = require("./lyricsmanager");

app.use(express.static(path.join(__dirname, "public")))

app.get("/KaraokeMachine/mainstage", (req, res) => {
	res.sendFile(path.join(__dirname, "/public/mainstage/index.html"));
});

app.use("/KaraokeMachine/qrcode/sessionToken/:sessionToken", (req, res) => {
	res.render(path.join(__dirname, "/public/user/index.pug"), { sessionToken: req.params.sessionToken });
});

app.use("/karaokemachine/callback", (req, res) => {
	res.sendFile(path.join(__dirname, "/public/user/index.html"));
});

app.use("/KaraokeMachine/tracks", async (req, res) => {
	const trackId = req.query.id;
	const trackFilePath = await getCachedTrackPath(trackId);
	res.sendFile(trackFilePath);
});

app.use("/KaraokeMachine/lyrics", async (req, res) => {
	const sessionToken = req.get('SessionToken');
	const clientId = req.get('ClientId');

	const isValidSessionToken = await checkSessionToken(sessionToken);
	const isValidClientId = await checkClientId(clientId, "display");

	if (isValidSessionToken && isValidClientId) {
		const trackId = req.query.trackId;
		const lyricsFilePath = await getCachedLyricsPath(trackId);

		const fileContent = fs.readFileSync(lyricsFilePath, 'utf-8');
		res.status(200).json({ status: "OK", trackId: trackId, lyrics: fileContent });
	} else {
		res.status(401).send({msg:"Unauthorized"})
	}
});

app.use("/karaokemachine", (req, res) => {
	res.sendFile(path.join(__dirname, "/public/user/index.html"));
});

app.use("/favicon.ico", (req, res) => {
	res.sendFile(path.join(__dirname, "/public/shared/favicon.ico"));
});

io.on("connection", (socket) => {
	console.log("A device has connected");
	
	socket.on("InitializeRequest", async (req) => {
		console.log("Initialize Request:", req);
		let {clientId, sessionToken} = await handleInitializeConnectionRequest(req);
		
		const res = {
			clientId: clientId,
			sessionToken: sessionToken,
		}

		socket.emit( "InitializeResponse", res);
		console.log("Initialize Response:", res);

		if (req.clientType === "user" &&  clientId && sessionToken) { // might want to fix this later to only report back to stage socket
			if (!req.userData?.name) req.userData.name = "Masked Eagle";
			
			socket.broadcast.emit("UserConnected", {
				clientId:clientId,
				sessionToken:sessionToken,
				userData:req.userData
			});
		}
	});

	socket.on("NewSceneRequest", async (req) => {
		console.log("New Scene Request: ", req);
		if (!stageManager) {
			await handleInitializeConnectionRequest(req);
		}
		let res = await stageManager.getNextScene();
		console.log("New Scene Response:", res);
		socket.emit("SceneResponse", res);
	  });

	  socket.on("CurrentSceneRequest", async (req) => {
		console.log("Current Scene Request: ", req);
		if (!stageManager) {
			await handleInitializeConnectionRequest(req);
		}
		let res = await stageManager.getCurrentScene();
		console.log("Current Scene Response:", res);
		socket.emit("SceneResponse", res);
	  });

	  socket.on("StartSession", (req) => {
		console.log("Session start request received!", req);
		socket.broadcast.emit("StartSession");
	  });

	  socket.on("RestartSession", (req) => {
		console.log("Restart request received!", req);
		stageManager.overrideScene("startup");
	  })

	  socket.on("SpotifyWebToken", async (req) => {
		console.log("Spotify web token received!", req);
		const webToken = req.payload;
		await setSpotifyWebToken(req.sessionToken, webToken);
		setSessionMaster(req.sessionToken, req.clientId); // if we are getting a token from this client, they are the sessionMaster
		socket.broadcast.emit("MasterJoined");

		prepareServer(socket, req.sessionToken);
	  })

	  socket.on("QueueKaraokeTrack", async (req) => {
		if (req.payload) handleQueueKaraokeTrackRequest(req, socket);
	  })

	  socket.on("SkipScene", async () => {
		socket.broadcast.emit("SkipScene");
	  })

	  socket.on("Server: IncreaseLyricOffset", async (req) => {
		socket.broadcast.emit("Stage: IncreaseLyricOffset", {value: req.payload});
	  })

	  socket.on("Server: DecreaseLyricOffset", async (req) => {
		socket.broadcast.emit("Stage: DecreaseLyricOffset", {value: req.payload});
	  })
});

server.listen(3000, () => {
	console.log("listening on port: 3000");
});

const sql = mysql.createPool({
	//host: "karaoke_db",
	host: "localhost",
	port: 3306,
	database: "karaoke_db",
	user: "root",
	password: "kGCTPpPbG3",
	waitForConnections: true,
    connectionLimit: 10
})
global.sql = sql;

let stageManager;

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
			stageManager = new StageManager(sessionToken, {currentScene: currentScene, currentSceneParamsStr: currentSceneParamsStr, basePlaylistId: req.basePlaylistId});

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
			stageManager = new StageManager(sessionToken, {basePlaylistId: req.basePlaylistId});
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

async function prepareServer(socket, sessionToken) {
	const spotifyWebToken = await getSpotifyWebToken(sessionToken);

	const res = {
		spotifyWebToken: spotifyWebToken
	}

	console.log(`Signaling ServerReady to session: ${sessionToken}`, res);
	socket.broadcast.emit("ServerReady",res);
}

async function handleQueueKaraokeTrackRequest(req, socket) {
	const trackId = req.payload;
	await addTrack2KaraokeQueue(trackId, req.sessionToken, req.clientId);
	let karaokeQueue = await getKaraokeQueue(req.sessionToken);
	socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);

	fetchKaraokeTrack(trackId)
	.then( async () => {
		fetchLyrics(trackId, req.sessionToken)
		.then( async () => {
			await markTrackKaraokeReady(trackId);
			karaokeQueue = await getKaraokeQueue(req.sessionToken);
			socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);
		})
		.catch( async (error) => {
			console.log(`Unable to fetch karaoke lyrics for track (trackId: ${trackId}) `, error);
			await markTrackFailed(trackId);
			karaokeQueue = await getKaraokeQueue(req.sessionToken);
			socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);
		})
	})
	.catch( async (error) => {
		console.log(`Unable to fetch karaoke track (trackId: ${trackId}) `, error);
		await markTrackFailed(trackId);
		karaokeQueue = await getKaraokeQueue(req.sessionToken);
		socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);
	});
}

// async function handleQueueKaraokeTrackRequest(req, socket) {
// 	const trackId = req.payload;
// 	await addTrack2KaraokeQueue(trackId, req.sessionToken, req.clientId);
// 	let karaokeQueue = await getKaraokeQueue(req.sessionToken);
// 	socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);

// 	let trackCached = false;
// 	let lyricsReady = false;

// 	fetchKaraokeTrack(trackId)
// 	.then(async () => {
// 		trackCached = true;
// 		if (trackCached && lyricsReady) {
// 			await markTrackKaraokeReady(trackId);
// 			karaokeQueue = await getKaraokeQueue(req.sessionToken);
// 			socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);
// 		}

// 	})
// 	.catch((error) => {
// 		console.log(`Unable to fetch karaoke track (trackId: ${trackId}) `, error);
// 	});

// 	fetchLyrics(trackId, req.sessionToken, fs)
// 	.then(async (lyricsFilePath) => {
// 		lyricsReady = true;
// 		if (trackCached && lyricsReady) {
// 			console.log('Lyrics successfully downloaded!', lyricsFilePath);
// 			await markTrackKaraokeReady(trackId);
// 			karaokeQueue = await getKaraokeQueue(req.sessionToken);
// 			socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);
// 		}
// 	})
// 	.catch(async (error) => {
// 		console.log(`Unable to fetch karaoke lyrics for track (trackId: ${trackId}) `, error);
// 		await markTrackFailed(trackId);
// 		karaokeQueue = await getKaraokeQueue(req.sessionToken);
// 		socket.broadcast.emit("KarokeQueueUpdate", karaokeQueue);
// 	});

// }