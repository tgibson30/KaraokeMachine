const express = require("express");
const app = express();
const http = require("http");
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server);
const mysql = require("mysql2/promise"); // password: kGCTPpPbG3
const path = require("path");
const StageManager = require("./stagemanager");
const { fetchSpotifyUserProfile } = require("./Spotify/demo");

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

app.use("/karaokemachine", (req, res) => {
	res.sendFile(path.join(__dirname, "/public/user/index.html"));
});

io.on("connection", (socket) => {
	console.log("A device has connected");
	
	socket.on("InitializeRequest", async (req) => {
		console.log("Initialize Request:", req);
		let {clientId, sessionToken} = await initializeConnection(req);
		socket.emit( "InitializeResponse", {clientId, sessionToken});
		console.log("Initialize Response:", {clientId, sessionToken});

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
		setSpotifyWebToken(req.sessionToken, webToken);

		const userProfile = await fetchSpotifyUserProfile(webToken);
		console.log(userProfile);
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

function databaseUnavailable() {
	return "Server Unavailable: Cannot to connect to the SQL database";
}