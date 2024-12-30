async function startNewSession() {
	const querystr = "SELECT StartNewSession() AS SessionToken;"
	const [rows] = await global.sql.execute(querystr);
	return rows[0].SessionToken;
}

async function checkSessionToken(sessionToken) {
	const querystr = "SELECT SessionExists('" + sessionToken + "') AS SessionExists;"
	const [rows] = await global.sql.execute(querystr);
	if (rows[0].SessionExists === "true") return true;
	else return false;
}

async function assignClientId(clientType, sessionToken) {
	const querystr = "SELECT GenerateClientId('" + clientType + "','" + sessionToken + "') AS ClientId;";
	const [rows] = await global.sql.execute(querystr);
	return rows[0].ClientId;
}

async function checkClientId(clientId) {
	const querystr = "SELECT IsValidClientId('" + clientId + "') AS IsValid;";
	const [rows] = await global.sql.execute(querystr);
	if (rows[0].IsValid === "true") return true;
	else return false;
}

async function retrieveSessionToken(clientId) {
	const querystr = `SELECT GetExistingSession('${clientId}') AS SessionToken;`;
	const [rows] = await global.sql.execute(querystr);
	return rows[0].SessionToken;
}

async function setSpotifyWebToken(sessionToken, webToken) {
	const querystr = `CALL SetSpotifyWebToken('${sessionToken}','${webToken}');`;
	await global.sql.execute(querystr);
}

async function getSpotifyWebToken(sessionToken) {
	const querystr = `SELECT GetSpotifyWebToken('${sessionToken}') AS SpotifyWebToken;`;
	const [rows] = await global.sql.execute(querystr);
	return rows[0].SpotifyWebToken;
}

async function getCachedTrackInfoFromId(trackId) {
	const querystr = `SELECT * FROM TrackCache WHERE TrackId = '${trackId}';`;
	const [rows] = await global.sql.execute(querystr);

	const track = {};
	for (attr in rows[0]) {
		track[String(attr).charAt(0).toLowerCase() + String(attr).slice(1)] = rows[0][attr];
	}
	return track;
}

async function addTrack2TrackCache(trackId, filePath) {
	if (! await cachedTrackExists(trackId)) {
		const querystr = `CALL AddTrack2TrackCache('${trackId}','${filePath}');`;
		await global.sql.execute(querystr);
	} else {
		await updateCachedTrackPath(trackId, filePath);
	}
}

async function addLyrics2TrackCache(trackId, filePath) {
	if (! await cachedTrackExists(trackId)) {
		const querystr = `CALL AddLyrics2TrackCache('${trackId}','${filePath}');`;
		await global.sql.execute(querystr);
	} else {
		await updateCachedLyricsPath(trackId, filePath);
	}
}

async function updateCachedTrackPath(trackId, filePath) {
	const querystr = `CALL UpdateCachedTrackPath('${trackId}','${filePath}');`;
    await global.sql.execute(querystr);
}

async function updateCachedLyricsPath(trackId, filePath) {
	const querystr = `CALL UpdateCachedLyricsPath('${trackId}','${filePath}');`;
    await global.sql.execute(querystr);
}

async function markTrackKaraokeReady(trackId) {
    const querystr = `CALL MarkTrackKaraokeReady('${trackId}');`;
    await global.sql.execute(querystr);
}

async function markTrackFailed(trackId) {
    const querystr = `CALL MarkTrackFailed('${trackId}');`;
    await global.sql.execute(querystr);
}

// async function setCachedTrackInfo(trackId,params) {
// 	if (! await cachedTrackExists(trackId)) {
// 		const querystr = `CALL AddTrack2Cache('${trackId}');`;
// 		await global.sql.execute(querystr);
// 	}

// 	for (const param in params) {
// 		const column = String(param).charAt(0).toUpperCase() + String(param).slice(1).toLowerCase();
// 		const querystr = `UPDATE TrackCache SET ${column} = '${params[param]}' WHERE TrackId = '${trackId}'`;
// 		await global.sql.execute(querystr);
//     }
// }

async function cachedKaraokeTrackExists(trackId) {
	const querystr = `SELECT CachedKaraokeTrackExists('${trackId}') AS TrackExists;`;
	const [rows] = await global.sql.execute(querystr);
	if (rows[0].TrackExists === "true") return true;
	else return false;
}

async function cachedTrackExists(trackId) {
	const querystr = `SELECT CachedTrackExists('${trackId}') AS TrackExists;`;
	const [rows] = await global.sql.execute(querystr);
	if (rows[0].TrackExists === "true") return true;
	else return false;
}

async function cachedLyricsExists(trackId) {
	const querystr = `SELECT CachedLyricsExists('${trackId}') AS LyricsExists;`;
	const [rows] = await global.sql.execute(querystr);
	if (rows[0].LyricsExists === "true") return true;
	else return false;
}

async function getCachedTrackPath(trackId) {
	const querystr = `SELECT TrackFilePath FROM TrackCache WHERE TrackId = '${trackId}';`;
	const [rows] = await global.sql.execute(querystr);
	return rows[0]["TrackFilePath"];
}

async function getCachedLyricsPath(trackId) {
	const querystr = `SELECT LyricsFilePath FROM TrackCache WHERE TrackId = '${trackId}';`;
	const [rows] = await global.sql.execute(querystr);
	return rows[0]["LyricsFilePath"];
}

async function setSessionMaster(sessionToken, clientId) {
	const querystr = `CALL SetSessionMaster('${sessionToken}', '${clientId}')`;
	await global.sql.execute(querystr);
}

async function getSessionCurrentModule(sessionToken) {
	const querystr = `SELECT CurrentModule FROM Sessions WHERE SessionToken = '${sessionToken}';`;
	const [rows] = await global.sql.execute(querystr);
	return rows[0]["CurrentModule"];
}

// async function getSessionNextModule(sessionToken) {
// 	const querystr = `SELECT NextModule FROM Sessions WHERE SessionToken = '${sessionToken}';`;
// 	const [rows] = await global.sql.execute(querystr);
// 	return rows[0]["NextModule"];
// }

// async function getLobbyTrackId(sessionToken) {
// 	const querystr = `SELECT GetLobbyTrack('${sessionToken}') AS LobbyTrackId;`;
// 	const [rows] = await global.sql.execute(querystr);
// 	return rows[0].LobbyTrackId;
// }

async function getCachedTrackItem(trackId, item) {
	const querystr = `SELECT ${item} FROM TrackCache WHERE TrackId = '${trackId}';`;
	const [rows] = await global.sql.execute(querystr);
	return rows[0][item];
}

async function saveSessionCurrentModule(sessionToken, module) {
    const sessionKey = await getSessionKey(sessionToken);

    const querystr = `UPDATE Sessions SET CurrentModule = '${module}' WHERE SessionKey = '${sessionKey}';`;
    await global.sql.execute(querystr);
}

async function saveSessionNextModule(sessionToken, module) {
    const sessionKey = await getSessionKey(sessionToken);

    const querystr = `UPDATE Sessions SET NextModule = '${module}' WHERE SessionKey = '${sessionKey}';`;
    await global.sql.execute(querystr);
}

async function getSessionModuleParams(sessionToken) {
    const querystr = `SELECT CurrentModuleParams FROM Sessions WHERE SessionToken = '${sessionToken}';`;
    const [rows] = await global.sql.execute(querystr);
    return rows[0]["CurrentModuleParams"];
}

async function saveSessionModuleParams(sessionToken, paramsStr) {
    const sessionKey = await getSessionKey(sessionToken);

    const querystr = `UPDATE Sessions SET CurrentModuleParams = '${paramsStr}' WHERE SessionKey = '${sessionKey}';`;
    await global.sql.execute(querystr);
}

async function getSessionKey(sessionToken) {
    const querystr = `SELECT SessionKey FROM Sessions WHERE SessionToken = '${sessionToken}';`;
    const [rows] = await global.sql.execute(querystr);
    return rows[0]["SessionKey"];
}

async function addTrack2KaraokeQueue(trackId, sessionToken, clientId) {
	let querystr = `CALL AddKaraokeTrackRequest('${trackId}','${sessionToken}','${clientId}');`;
	await global.sql.execute(querystr);
}

async function getKaraokeQueue(sessionToken) {
	querystr = `SELECT ClientId AS clientId, TrackId AS trackId, Status AS status FROM KaraokeQueue WHERE SessionToken = '${sessionToken}';`;
	const [rows] = await global.sql.execute(querystr);
	return rows;
}

async function getNextKaraokeTrack(sessionToken) {
	querystr = `SELECT ClientId AS clientId, TrackId AS trackId, Status AS status FROM KaraokeQueue WHERE SessionToken = '${sessionToken}' AND Status <> 'played' AND Status <> 'failed';`;
	const [rows] = await global.sql.execute(querystr);
	return rows[0];
}

async function markKaraokeTrackPlayed(trackId, sessionToken, clientId) {
	querystr = `CALL MarkKaraokeTrackPlayed('${trackId}','${sessionToken}','${clientId}');`;
	await global.sql.execute(querystr);
}

module.exports = {
	addTrack2TrackCache,
	addLyrics2TrackCache,
	addTrack2KaraokeQueue,
	cachedKaraokeTrackExists,
	getCachedTrackPath,
	getCachedLyricsPath,
	markTrackKaraokeReady,
	markTrackFailed,
	updateCachedTrackPath,
    startNewSession,
    checkSessionToken,
    assignClientId,
    checkClientId,
    retrieveSessionToken,
    setSpotifyWebToken,
    getSpotifyWebToken,
    getCachedTrackInfoFromId,
    cachedTrackExists,
	cachedLyricsExists,
    setSessionMaster,
    getSessionCurrentModule,
    getCachedTrackItem,
    saveSessionCurrentModule,
    saveSessionNextModule,
    saveSessionModuleParams,
    getSessionModuleParams,
	getKaraokeQueue,
	getNextKaraokeTrack,
	markKaraokeTrackPlayed
};