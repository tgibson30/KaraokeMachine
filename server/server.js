//import {DEVELOPER_MODE,SERVER_PORT} from "./config.js";

const mysql = require('mysql2/promise');

const sql = mysql.createPool({
	host: 'karaoke_db',
	port: 3306,
	database: 'karaoke_db',
	user: 'karaokesvc',
	password: 'karaokesvc',
	waitForConnections: true,
    connectionLimit: 10
})

const http = require('http');
const port = 8080; //SERVER_PORT;

// Create a server object:
const server = http.createServer(function async (request, response) {
	//const { headers, method, url } = request;
	let body = [];
	request
	.on('error', err => {
		console.error(err);
		response.statusCode = 400;
		response.end();
	})

	.on('data', chunk => {
		body.push(chunk);
	})

	.on('end', async () => {
		body = Buffer.concat(body).toString();
		let { clientId, sessionToken, clientType } = JSON.parse(body);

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
			} else {
				sessionToken = await retrieveSessionToken(clientId);
			}

		} else if (clientId === "") {
			console.log("New client connection detected!");

			if (clientType === "display") {
				sessionToken = await startNewSession();
				console.log("New session token generated: " + sessionToken);
			}
			else sessionToken = await checkSessionToken(sessionToken);

			if (sessionToken !== "") {
				clientId = await assignClientId(clientType, sessionToken);
				console.log("Assigned clientId: " + clientId);
			} else {
				console.log("Unable to assign clientId. Invalid session token: '" + sessionToken + "'");
			}
		}

		response.statusCode = 200;
        response.setHeader('Content-Type', 'application/json');
		response.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5500');
		const responseBody = {
			clientId: clientId,
			sessionToken: sessionToken
		};
		response.write(JSON.stringify(responseBody));
		response.end();
	});
})

// Set up our server so it will listen on the port
server.listen(port, function (error) {
	if (error) console.log('Something went wrong', error);
	else console.log('Server is listening on port ' + port);
});


async function startNewSession() {
	const querystr = "SELECT StartNewSession() AS SessionToken;"
	const [rows] = await sql.execute(querystr);
	return rows[0].SessionToken;
}

async function checkSessionToken(sessionToken) {
	const querystr = "SELECT SessionExists('" + sessionToken + "') AS SessionExists;"
	const [rows] = await sql.execute(querystr);
	if (rows[0].SessionExists === 'true') return true;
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
	if (rows[0].IsValid === 'true') return true;
	else return false;
}

async function retrieveSessionToken(clientId) {
	const querystr = "SELECT GetExistingSession('" + clientId + "') AS SessionToken;";
	const [rows] = await sql.execute(querystr);
	return rows[0].SessionToken;
}

function databaseUnavailable() {
	return "Server Unavailable: Cannot to connect to the SQL database";
}