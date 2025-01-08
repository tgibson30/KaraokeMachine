const { app } = require("./Express");
const http = require("http");
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server);
const { setupExpress } = require("./Express");
const { handleInitializeConnectionRequest, prepareServer, handleQueueKaraokeTrackRequest } = require("./requesthandlers");
const { setSpotifyWebToken, setSessionMaster, saveSocketConnectionId, getStageClientId, getSocketConnectionId } = require("./SQL");

global.io = io;
setupExpress();

io.on("connection", (socket) => {
	console.log("A device has connected. Socked ID:", socket.id);

	// TODO: with connection of a device, do a quick request for the client to immediately respond with credentials (session token and client ID are both valid).
	// If so run through initialization (respond with initalize request msg. If not, do nothing.
	
	socket.on("InitializeRequest", async (req) => {
		console.log("Initialize Request:", req);
		let {clientId, sessionToken} = await handleInitializeConnectionRequest(req, socket.id);
		
		const res = {
			clientId: clientId,
			sessionToken: sessionToken,
		}

		console.log("Initialize Response:", res);
		socket.emit( "InitializeResponse", res);

		if (clientId && sessionToken) {
			await saveSocketConnectionId(clientId, socket.id);

			if (req.clientType === "user") {
				if (!req.userData?.name) {
					req.userData.name = "Masked Eagle";
				}
				
				const stageSocketId = await getSocketConnectionId(await getStageClientId(sessionToken));
				io.to(stageSocketId).emit(
					"UserConnected", {
					clientId:clientId,
					sessionToken:sessionToken,
					userData:req.userData
				})
			}
		}
	});

	socket.on("NewSceneRequest", async (req) => {
		console.log("New Scene Request: ", req);
		if (!global.stageManager) {
			await handleInitializeConnectionRequest(req, socket.id);
		}
		let res = await global.stageManager.getNextScene();
		console.log("New Scene Response:", res);
		socket.emit("SceneResponse", res);
	});

	socket.on("CurrentSceneRequest", async (req) => {
		console.log("Current Scene Request: ", req);
		if (!global.stageManager) {
			await handleInitializeConnectionRequest(req, socket.id);
		}
		let res = await global.stageManager.getCurrentScene();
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
		global.stageManager.overrideScene("startup");
	})

	socket.on("SpotifyWebToken", async (req) => {
		console.log("Spotify web token received!", req);
		const webToken = req.payload;
		await setSpotifyWebToken(req.sessionToken, webToken);
		setSessionMaster(req.sessionToken, req.clientId); // if we are getting a token from this client, they are the sessionMaster
		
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
});

server.listen(3000, () => {
	console.log("listening on port: 3000");
});
