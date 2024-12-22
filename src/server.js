const express = require("express");
const app = express();
const http = require("http");
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server);
const mysql = require("mysql2/promise"); // password: kGCTPpPbG3
const path = require("path");
const StageManager = require("./stagemanager");
const { downloadTrack, splitTrack, moveFile } = require("./trackmanager");
const { fetchSpotifyMetadata } = require("./spotify");
const { getSessionModuleParams, startNewSession, checkSessionToken, assignClientId, checkClientId, retrieveSessionToken, setSpotifyWebToken, getSpotifyWebToken, getCachedTrackInfoFromId, setCachedTrackInfo, cachedTrackExists, setSessionMaster, getSessionCurrentModule, getSessionNextModule, getLobbyTrackId, getCachedTrackItem } = require("./SQLQueries");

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

app.use("/KaraokeMachine/tracks", (req, res) => {
	const trackid = req.query.id;
	res.sendFile(path.join(__dirname, `/tracks/outgoing/${trackid}.mp3`));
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
		let {clientId, sessionToken} = await initializeConnection(req);
		
		const res = {
			clientId: clientId,
			sessionToken: sessionToken,
		}
		//if (req.clientType === "display") {
			//res.lobbyTrackId = await getLobbyTrackId(sessionToken);
		// }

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

	socket.on("NewModuleRequest", async (req) => {
		console.log("New Module Request: ", req);
		let res = await stageManager.getNextModule();
		console.log("New Module Response:", res);
		socket.emit("ModuleResponse", res);
	  });

	  socket.on("CurrentModuleRequest", (req) => {
		console.log("Current Module Request: ", req);
		let res = stageManager.getCurrentModule();
		console.log("Current Module Response:", res);
		socket.emit("ModuleResponse", res);
	  });

	  socket.on("StartSession", (req) => {
		console.log("Session start request received!", req);
		socket.broadcast.emit("StartSession");
	  });

	  socket.on("RestartSession", (req) => {
		console.log("Restart request received!", req);
		stageManager.overrideSession("startup");
	  })

	  socket.on("SpotifyWebToken", async (req) => {
		console.log("Spotify web token received!", req);
		const webToken = req.payload;
		await setSpotifyWebToken(req.sessionToken, webToken);
		setSessionMaster(req.sessionToken, req.clientId); // if we are getting a token from this client, they are the sessionMaster
		socket.broadcast.emit("MasterJoined");

		prepareServer(socket, req.sessionToken);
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

async function initializeConnection(req) {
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
			const currentModule = await getSessionCurrentModule(sessionToken);
			const nextModule = await getSessionNextModule(sessionToken);
			const currentModuleParamsStr = await getSessionModuleParams(sessionToken);
			stageManager = new StageManager(sessionToken, {currentModule: currentModule, nextModule: nextModule, currentModuleParamsStr: currentModuleParamsStr, basePlaylistId: req.basePlaylistId});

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

async function AddTrack2Cache(trackId) {
	return new Promise(async (resolve) => {
		if (!await cachedTrackExists(trackId)) {
			downloadTrack(trackId, async (trackInfo) => {
				if (!trackInfo) {
					setCachedTrackInfo(trackId,{status:"Failed"});
					resolve({trackId:trackId, status:"Failed"});
				} else {
					const track = {
						title:trackInfo.trackTitle,
						author:trackInfo.trackAuthor,
						fileName:trackInfo.fileName,
						status:"Downloaded"
					}
					setCachedTrackInfo(trackId,track);
					moveFile(trackInfo.fileName,"outgoing", () => {
						// splitTrack(trackInfo.fileName, (ignore,stdout) => {
						// 	console.log(stdout);
						// });
						resolve(track);
					});
				}
			})
		} else {
			const track = await getCachedTrackInfoFromId(trackId);
			console.log(`Requested track '${track.title}' (trackId: ${trackId}) is already cached!`);
			resolve(track);
		}
	})
}

async function prepareServer(socket, sessionToken) {
	const spotifyWebToken = await getSpotifyWebToken(sessionToken)
	
	// verify lobby track is chached with metadata
	const trackId = await getLobbyTrackId(sessionToken);
	const track = await AddTrack2Cache(trackId);
	let trackImageURL = await getCachedTrackItem(trackId, 'ImageURL');

	if (!trackImageURL) {
		trackImageURL = await fetchSpotifyMetadata(trackId, spotifyWebToken);
		setCachedTrackInfo(trackId,{ImageURL: trackImageURL});
	}

	const res = {
		trackId: trackId,
		albumArtURL: trackImageURL,
		title: track.title,
		author: track.author,
		spotifyWebToken: spotifyWebToken
	}

	if (track?.status !== "Failed") {
		console.log(`Signaling ServerReady to session: ${sessionToken}`);
		console.log(res)
		socket.broadcast.emit("ServerReady",res);
	} else {
		console.log(`Signaling ServerError to session: ${sessionToken}`);
		socket.broadcast.emit("ServerError");
	}
}
