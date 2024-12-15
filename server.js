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

app.use(express.static(path.join(__dirname, "public")))

const stageManager = new StageManager();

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

	socket.on("NewModuleRequest", (req) => {
		console.log("New Module Request: ", req);
		let res = stageManager.getNextModule();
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
			stageManager.initialize();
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

async function startNewSession() {
	const querystr = "SELECT StartNewSession() AS SessionToken;"
	const [rows] = await sql.execute(querystr);
	return rows[0].SessionToken;
}

async function checkSessionToken(sessionToken) {
	const querystr = "SELECT SessionExists('" + sessionToken + "') AS SessionExists;"
	const [rows] = await sql.execute(querystr);
	if (rows[0].SessionExists === "true") return true;
	else return false;
}

async function assignClientId(clientType, sessionToken) {
	const querystr = "SELECT GenerateClientId('" + clientType + "','" + sessionToken + "') AS ClientId;";
	const [rows] = await sql.execute(querystr);
	return rows[0].ClientId;
}

async function checkClientId(clientId) {
	const querystr = "SELECT IsValidClientId('" + clientId + "') AS IsValid;";
	const [rows] = await sql.execute(querystr);
	if (rows[0].IsValid === "true") return true;
	else return false;
}

async function retrieveSessionToken(clientId) {
	const querystr = `SELECT GetExistingSession('${clientId}') AS SessionToken;`;
	const [rows] = await sql.execute(querystr);
	return rows[0].SessionToken;
}

async function setSpotifyWebToken(sessionToken, webToken) {
	const querystr = `CALL SetSpotifyWebToken('${sessionToken}','${webToken}');`;
	await sql.execute(querystr);
}

async function getSpotifyWebToken(sessionToken) {
	const querystr = `SELECT GetSpotifyWebToken('${sessionToken}') AS SpotifyWebToken;`;
	const [rows] = await sql.execute(querystr);
	return rows[0].SpotifyWebToken;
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

async function getCachedTrackInfoFromId(trackId) {
	const querystr = `SELECT * FROM TrackCache WHERE TrackId = '${trackId}';`;
	const [rows] = await sql.execute(querystr);

	const track = {};
	for (attr in rows[0]) {
		track[String(attr).charAt(0).toLowerCase() + String(attr).slice(1)] = rows[0][attr];
	}
	return track;
}

async function setCachedTrackInfo(trackId,params) {
	if (! await cachedTrackExists(trackId)) {
		const querystr = `CALL AddTrack2Cache('${trackId}');`;
		await sql.execute(querystr);
	}

	for (const param in params) {
		const column = String(param).charAt(0).toUpperCase() + String(param).slice(1).toLowerCase();
		const querystr = `UPDATE TrackCache SET ${column} = '${params[param]}' WHERE TrackId = '${trackId}'`;
		await sql.execute(querystr);
    }
}

async function cachedTrackExists(trackId) {
	const querystr = `SELECT CachedTrackExists('${trackId}') AS TrackExists;`;
	const [rows] = await sql.execute(querystr);
	if (rows[0].TrackExists === "true") return true;
	else return false;
}

async function setSessionMaster(sessionToken, clientId) {
	const querystr = `CALL SetSessionMaster('${sessionToken}', '${clientId}')`;
	await sql.execute(querystr);
}

async function getLobbyTrackId(sessionToken) {
	const querystr = `SELECT GetLobbyTrack('${sessionToken}') AS LobbyTrackId;`;
	const [rows] = await sql.execute(querystr);

	return rows[0].LobbyTrackId;
}

async function getCachedTrackItem(trackId, item) {
	const querystr = `SELECT ${item} FROM TrackCache WHERE TrackId = '${trackId}';`;
	const [rows] = await sql.execute(querystr);

	return rows[0][item];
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


	console.log("SWT", spotifyWebToken);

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
