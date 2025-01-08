const express = require("express");
const app = express();
const path = require("path");
const fs = require('fs');
const { getCachedTrackPath, checkSessionToken, checkClientId, getCachedLyricsPath } = require("./SQL");

function setupExpress() {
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
}

module.exports = { setupExpress, app }