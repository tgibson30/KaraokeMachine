const express = require('express');
const bodyParser = require('body-parser')
const app = express();
const fs = require('fs');
const config = require('./server_config.json');
const { checkSessionToken, checkClientId, markTrackVocalsReady, cachedKaraokeTrackExists, markTrackAccompanimentReady, getRequestingSessions, getKaraokeQueue, markTrackFailed, cachedLyricsExists } = require('./SQL');
const { getCachedTrackPath, getStagingTrackPath } = require('./trackmanager');
const { getCachedLyricsPath } = require('./lyricsmanager');
const { deleteFile } = require('./fileUtils');
const { broadcastToAllClients } = require('./socketUtils');

function setupExpress() {
	app.use(express.static('/app/public'));
	app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }))
	app.use(bodyParser.json({ limit: '10mb' }))

	app.use((req, res, next) => {
		if (config.dev_mode) res.header('Access-Control-Allow-Origin', '*'); // Allow requests from any origin
		res.header('Access-Control-Allow-Methods', 'GET, POST, PUT');
		res.header('Access-Control-Allow-Headers', 'Content-Type, ClientId, SessionToken');
		next();
	});

	app.options('/*', (_, res) => {
		res.sendStatus(200);
	});

	app.get('/KaraokeMachine/mainstage', (req, res) => {
		res.sendFile('/app/public/mainstage/index.html');
	});

	app.use('/mobile-web-app/dist/assets/:file', (req, res) => {
		const file = req.params.file;
		res.sendFile(`/app/public/mobile-web-app/dist/assets/${file}`);
	});

	app.use('/KaraokeMachine/qrcode/sessionToken/:sessionToken', (req, res) => {
		res.render('/app/public/mobile-web-app/public/index.pug', { sessionToken: req.params.sessionToken });
	});

	app.use('/karaokemachine/callback', (req, res) => {
		//res.sendFile('/app/public/mobile-web-app/public/index.html');
		res.sendFile(`/app/public/mobile-web-app/dist/index.html`);
	});

	app.use('/KaraokeMachine/tracks', async (req, res) => {
		const trackId = req.query.id;
		const trackFilePath = await getCachedTrackPath(trackId);
		res.sendFile(trackFilePath);
	});

	app.use('/KaraokeMachine/lyrics', async (req, res) => {
		const sessionToken = req.get('SessionToken');
		const clientId = req.get('ClientId');

		const isValidSessionToken = await checkSessionToken(sessionToken);
		const isValidClientId = await checkClientId(clientId);

		if (isValidSessionToken && isValidClientId) {
			const trackId = req.query.trackId;
			const lyricsFilePath = await getCachedLyricsPath(trackId);

			const fileContent = fs.readFileSync(lyricsFilePath, 'utf-8');
			res.status(200).json({ status: 'OK', trackId: trackId, lyrics: fileContent });
		} else {
			res.status(401).send({msg:'Unauthorized'});
		}
	});

	app.use('/KaraokeMachine/internal/processedTrack/instrumental/:trackId', async (req, res) => {
		const trackId = req.params.trackId;
		const filename = trackId+'.mp3';
		
		const target = '/app/tracks/outgoing/instrumental/' + filename;
		const ws = fs.createWriteStream(target);

		req.pipe(ws);

		ws.on('drain', () => {
			req.resume();
		});

		ws.on('error', (err) => {
			cleanup();
		});

		req.on('end', async () => {
			ws.close();
			res.status(200).send(JSON.stringify('File downloaded successfully'));
			console.log(`Accompaniment file downloaded for trackId '${trackId}'`);

			await markTrackAccompanimentReady(trackId);
			if (await cachedKaraokeTrackExists(trackId)) {
				handleTrackReady(trackId);
			}
		});

		req.on('error', () => {
			cleanup();
		});

		function cleanup() {
			ws.close();
			res.status(500).send(JSON.stringify('Error to downloading file'));
			console.error(`Error downloading instrumental file for trackId '${trackId}'`, err);
		}
	});

	app.use('/KaraokeMachine/internal/processedTrack/vocals/:trackId', async (req, res) => {
		const trackId = req.params.trackId;
		const filename = trackId+'.mp3';
		
		const target = '/app/tracks/outgoing/vocals/' + filename;
		const ws = fs.createWriteStream(target);

		req.pipe(ws);

		ws.on('drain', () => {
			req.resume();
		});

		ws.on('error', (err) => {
			cleanup();
		});

		req.on('end', async () => {
			ws.close();
			res.status(200).send(JSON.stringify('File downloaded successfully'));
			console.log(`Vocals file downloaded for trackId '${trackId}'`);
			
			await markTrackVocalsReady(trackId);
			if (await cachedKaraokeTrackExists(trackId)) {
				handleTrackReady(trackId);
			}
		});

		req.on('error', () => {
			cleanup();
		});

		function cleanup() {
			ws.close();
			res.status(500).send(JSON.stringify('Error to downloading file'));
			console.error(`Error downloading vocals file for trackId '${trackId}'`, err);
		}
	});

	app.use('/KaraokeMachine/internal/processedTrack/error/:trackId', async (req, res) => {
		const trackId = req.params.trackId;
		await handleTrackFailed(trackId);
		res.sendStatus(200);
	});

	app.use('/KaraokeMachine/internal/healthcheck', async (req, res) => {
		res.sendStatus(200);
	});

	app.post('/KaraokeMachine/internal/userImage/:clientId', async (req, res) => {
		const clientId = req.params.clientId;
		console.log("User image received from clientId:", clientId);

		try {
			const base64Image = req.body.image.split(';base64,').pop(); 
			//const imageBuffer = Buffer.from(base64Image, "base64");

			fs.writeFileSync(`/app/images/${clientId}.png`, base64Image, { encoding: 'base64' });
			res.status(200).send({
				msg:'Image saved successfully',
				src: `app/images/${clientId}.png`
			});
		} catch (error){
			res.status(500).send({msg:`There was an error saving the image: ${error}`});
		}
	});

	app.use('/app/images/:file', (req, res) => {
		const file = req.params.file;
		res.sendFile(`/app/images/${file}`);
	});

	app.use('/KaraokeMachine/old', (req, res) => {
		res.sendFile('/app/public/user/index_old.html');
	});

	app.use('/KaraokeMachine', (req, res) => {
		//res.sendFile('/app/public/mobile-web-app/public/index.html');
		res.sendFile(`/app/public/mobile-web-app/dist/index.html`);
	});

	app.use('/mobile-web-app/dist/assets/:file', (req, res) => {
		const file = req.params.file;
		res.sendFile(`/app/public/mobile-web-app/dist/assets/${file}`);
	});

	app.use('/assets/:file', (req, res) => {
		const file = req.params.file;
		const regex = /index.*(js|css)/;
		const isIndexFile  = file.match(regex);

		if (isIndexFile) res.sendFile(`/app/public/mobile-web-app/dist/assets/${file}`);
		else res.sendFile(`/app/public/shared/assets/${file}`);
	});

	app.use('/favicon.ico', (req, res) => {
		res.sendFile('/app/public/shared/favicon.ico');
	});

	app.use('/*', (req, res) => {
		const file = req.params.file;
		//res.sendFile('/app/public/mobile-web-app/public/index.html');
		res.sendFile(`/app/public/mobile-web-app/dist/index.html`);
	});

}

async function handleTrackReady(trackId) {
	console.log(`Finished recieving processed track files (trackId: ${trackId}) from audio processing server.`)

	// Note that the markTrack*Ready script lyrics, instrumental, and vocals are also in charge of updating the karaoke queue in the RDBMS.
	// ... So no need to update queue status. Just broadcast the updated queue.
	await signalSessions(trackId);
	await cleanupTrackStaging(trackId);
}

async function handleTrackFailed(trackId) {
	console.log(`Audio processing server ran into an error processing trackId '${trackId}'. Signaling failed track status.`);

	await markTrackFailed(trackId);
	await signalSessions(trackId);
	//await cleanupTrackStaging(trackId);
}

async function signalSessions(trackId) {
	console.log(`Broadcasting track status for trackId '${trackId}'`);
	const sessions = await getRequestingSessions(trackId);

	for (sessionToken of sessions) {
		const karaokeQueue = await getKaraokeQueue(sessionToken);
		broadcastToAllClients(sessionToken,'KarokeQueueUpdate', karaokeQueue);
	}
}

async function cleanupTrackStaging(trackId) {
	// clean-up the mp3 file from the staging direcotry
	const trackFilepath = await getStagingTrackPath(trackId);
	deleteFile(trackFilepath);

	// if (await cachedLyricsExists(trackId)){
	// 	const cachedLyricsFilePath = await getCachedLyricsPath(trackId);
	// 	deleteFile(lyricsFilePath);
	// }
}


module.exports = { setupExpress, app }