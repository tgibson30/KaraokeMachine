const config = require('./server_config.json');
const secrets = require('/run/secrets/km_secrets.json');
const mysql = require("mysql2/promise");

const sqlconfig = {
	host: config.sql_host,
	port: config.sql_port,
	database: config.sql_database,
	user: secrets.sql_user,
	password: secrets.sql_password,
	waitForConnections: true,
    connectionLimit: 10
}

const sql = mysql.createPool(sqlconfig);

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

async function updateClientConnectionStatus(clientId, status) {
	const querystr = "CALL UpdateClientConnectionStatus('" + clientId + "','" + status + "');";
	const [rows] = await sql.execute(querystr);
}


async function checkClientId(clientId) {
	const querystr = `SELECT IsValidClientId('${clientId}') AS IsValid;`;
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

async function setSpotifyRefreshToken(sessionToken, webToken) {
	const querystr = `CALL SetSpotifyRefreshToken('${sessionToken}','${webToken}');`;
	await sql.execute(querystr);
}

async function clearSpotifyTokens(sessionToken) {
	const querystr = `CALL ClearSpotifyTokens('${sessionToken}');`;
	await sql.execute(querystr);
}

async function getSpotifyRefreshToken(sessionToken) {
	const querystr = `SELECT GetSpotifyRefreshToken('${sessionToken}') AS SpotifyRefreshToken;`;
	const [rows] = await sql.execute(querystr);
	return rows[0].SpotifyRefreshToken;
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

async function addTrack2TrackCache(trackId) {
	if (! await cachedTrackExists(trackId)) {
		const querystr = `CALL AddTrack2TrackCache('${trackId}');`;
		await sql.execute(querystr);
	}
}

async function markTrackLyricsReady(trackId) {
	const querystr = `CALL MarkTrackLyricsReady('${trackId}');`;
	await sql.execute(querystr);
}

async function markTrackVocalsReady(trackId) {
    const querystr = `CALL MarkTrackVocalsReady('${trackId}');`;
    await sql.execute(querystr);
}

async function markTrackAccompanimentReady(trackId) {
    const querystr = `CALL MarkTrackAccompanimentReady('${trackId}');`;
    await sql.execute(querystr);
}

async function markTrackLyricsReady(trackId) {
    const querystr = `CALL markTrackLyricsReady('${trackId}');`;
    await sql.execute(querystr);
}

async function markTrackFailed(trackId, errorMessage) {
    const querystr = `CALL MarkTrackFailed('${trackId}','${errorMessage}');`;
    await sql.execute(querystr);
}

async function cachedKaraokeTrackExists(trackId) {
	const querystr = `SELECT CachedKaraokeTrackExists('${trackId}') AS TrackExists;`;
	const [rows] = await sql.execute(querystr);
	if (rows[0].TrackExists === "true") return true;
	else return false;
}

async function cachedTrackExists(trackId) {
	const querystr = `SELECT CachedTrackExists('${trackId}') AS TrackExists;`;
	const [rows] = await sql.execute(querystr);
	if (rows[0].TrackExists === "true") return true;
	else return false;
}

async function cachedLyricsExists(trackId) {
	const querystr = `SELECT CachedLyricsExists('${trackId}') AS LyricsExists;`;
	const [rows] = await sql.execute(querystr);
	if (rows[0].LyricsExists === "true") return true;
	else return false;
}

async function setSessionMaster(sessionToken, clientId) {
	const querystr = `CALL SetSessionMaster('${sessionToken}', '${clientId}');`;
	await sql.execute(querystr);
}

async function sessionMasterExists(sessionToken) {
	const querystr = `SELECT SessionMasterExists('${sessionToken}') AS SessionMasterExists;`;
	const [rows] = await sql.execute(querystr);
	if (rows[0].SessionMasterExists === "true") return true;
	else return false;
}

async function getSessionMasterId(sessionToken) {
	const querystr = `SELECT MasterClientId AS masterClientId FROM Sessions WHERE SessionToken = '${sessionToken}';`;
	const [rows] = await sql.execute(querystr);
	return rows[0]?rows[0]["masterClientId"]:null;
}

async function getSessionCurrentModule(sessionToken) {
	const querystr = `SELECT CurrentModule FROM Sessions WHERE SessionToken = '${sessionToken}';`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["CurrentModule"];
}

async function getCachedTrackItem(trackId, item) {
	const querystr = `SELECT ${item} FROM TrackCache WHERE TrackId = '${trackId}';`;
	const [rows] = await sql.execute(querystr);
	return rows[0][item];
}

async function saveSessionCurrentModule(sessionToken, module) {
    const sessionKey = await getSessionKey(sessionToken);

    const querystr = `UPDATE Sessions SET CurrentModule = '${module}' WHERE SessionKey = '${sessionKey}';`;
    await sql.execute(querystr);
}

async function saveSessionNextModule(sessionToken, module) {
    const sessionKey = await getSessionKey(sessionToken);

    const querystr = `UPDATE Sessions SET NextModule = '${module}' WHERE SessionKey = '${sessionKey}';`;
    await sql.execute(querystr);
}

async function getSessionModuleParams(sessionToken) {
    const querystr = `SELECT CurrentModuleParams FROM Sessions WHERE SessionToken = '${sessionToken}';`;
    const [rows] = await sql.execute(querystr);
    return rows[0]["CurrentModuleParams"];
}

async function saveSessionModuleParams(sessionToken, paramsStr) {
    const sessionKey = await getSessionKey(sessionToken);

    const querystr = `UPDATE Sessions SET CurrentModuleParams = '${paramsStr}' WHERE SessionKey = '${sessionKey}';`;
    await sql.execute(querystr);
}

async function getSessionKey(sessionToken) {
    const querystr = `SELECT SessionKey FROM Sessions WHERE SessionToken = '${sessionToken}';`;
    const [rows] = await sql.execute(querystr);
    return rows[0]["SessionKey"];
}

async function addTrack2KaraokeQueue(trackId, secret, sessionToken, clientId) {
	const secretIntVal = secret?1:0;
	let querystr = `CALL AddKaraokeTrackRequest('${trackId}','${secretIntVal}','${sessionToken}','${clientId}');`;
	await sql.execute(querystr);
}

async function getKaraokeQueue(sessionToken) {
	querystr = `SELECT RequestKey As requestKey, ClientId AS clientId, TrackId AS trackId, Status AS status, FallbackStatus AS fallbackStatus, ErrorMessage AS errorMessage, Secret AS secret FROM KaraokeQueue WHERE SessionToken = '${sessionToken}';`;
	const [rows] = await sql.execute(querystr);

	const karaokeQueue = rows.map(reqItem => {
		const mappedReqItem = {...reqItem, secret:reqItem.secret===1};
		return mappedReqItem;
	})
	return karaokeQueue;
}

async function getCurrentlyPlayingKaraokeTrack(sessionToken) {
	querystr = `SELECT ClientId AS clientId, TrackId AS trackId, Status AS status, FallbackStatus AS fallbackStatus, FallbackOverrideFlag AS fallbackOverrideFlag FROM KaraokeQueue WHERE SessionToken = '${sessionToken}' AND Status = 'playing' OR (Status = 'failed' AND FallbackStatus = 'not attempted');`;
	const [rows] = await sql.execute(querystr);
	const trackData = rows[0];
	return {...trackData, fallbackOverrideFlag:trackData?.fallbackOverrideFlag===1};
}

async function getNextKaraokeTrack(sessionToken) {
	querystr = `SELECT ClientId AS clientId, TrackId AS trackId, Status AS status, FallbackStatus AS fallbackStatus, FallbackOverrideFlag AS fallbackOverrideFlag FROM KaraokeQueue WHERE SessionToken = '${sessionToken}' AND Status = 'ready' OR (Status = 'failed' AND FallbackStatus = 'not attempted');`;
	const [rows] = await sql.execute(querystr);
	const trackData = rows[0];
	if (trackData) return {...trackData, fallbackOverrideFlag:trackData?.fallbackOverrideFlag===1};
	else return undefined;
}

async function getNextRequestedKaraokeTrack2Process() {
	querystr = `SELECT r.RequestedTrackId AS trackId, r.Status AS status, s.SessionToken AS sessionToken FROM KaraokeTrackRequests r INNER JOIN Sessions s ON s.SessionKey = r.SessionKey WHERE r.Status = 'processing' OR r.Status = 'requested' ORDER BY r.RequestKey ASC LIMIT 1;`;
	const [rows] = await sql.execute(querystr);
	return rows[0];
}

async function advanceKaraokeTrackRequestStatus(trackId) {
	querystr = `CALL AdvanceKaraokeTrackRequestStatus('${trackId}');`;
	await sql.execute(querystr);
}

async function markKaraokeTrackRequestPlaying(trackId, sessionToken, clientId) {
	querystr = `CALL MarkKaraokeTrackRequestPlaying('${trackId}','${sessionToken}','${clientId}');`;
	await sql.execute(querystr);
}

// Will only mark the status of the request as played if the current status is playing
async function markKaraokeTrackRequestPlayed(trackId, sessionToken, clientId) {
	querystr = `CALL MarkKaraokeTrackRequestPlayed('${trackId}','${sessionToken}','${clientId}');`;
	await sql.execute(querystr);
}

async function markKaraokeTrackRequestFallbackAttempting(trackId, sessionToken, clientId) {
	querystr = `CALL MarkKaraokeTrackRequestFallbackAttempting('${trackId}','${sessionToken}','${clientId}');`;
	await sql.execute(querystr);
}

async function markKaraokeTrackRequestFallbackAttemptFailed(trackId, sessionToken, clientId) {
	querystr = `CALL MarkKaraokeTrackRequestFallbackAttemptFailed('${trackId}','${sessionToken}','${clientId}');`;
	await sql.execute(querystr);
}

async function markKaraokeTrackRequestFallbackAttemptSuccessful(trackId, sessionToken, clientId) {
	querystr = `CALL MarkKaraokeTrackRequestFallbackAttemptSuccessful('${trackId}','${sessionToken}','${clientId}');`;
	await sql.execute(querystr);
}

async function setKaraokeTrackRequestFallbackOverrideFlag(trackId, sessionToken, clientId) {
	querystr = `CALL SetKaraokeTrackRequestFallbackOverrideFlag('${trackId}','${sessionToken}','${clientId}');`;
	await sql.execute(querystr);
}

async function getStageClientId(sessionToken) {
	querystr = `SELECT GetStageClientId('${sessionToken}') AS clientId;`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["clientId"];
}

async function getClientIdFromSocketId(socketId) {
	querystr = `SELECT GetClientIdFromSocketId('${socketId}') AS clientId;`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["clientId"];
}

async function isStageClientId(clientId) {
	querystr = `SELECT IsStageClientId('${clientId}') AS isStageClientId;`;
	const [rows] = await sql.execute(querystr);
	if (rows[0].isStageClientId === "true") return true;
	else return false;
}

async function getSocketConnectionId(clientId) {
	querystr = `SELECT SocketConnectionId AS socketId FROM Clients WHERE ClientId = '${clientId}';`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["socketId"];
}

async function saveSocketConnectionId(clientId, socketId) {
	querystr = `CALL SaveSocketConnectionId('${clientId}','${socketId}');`;
	await sql.execute(querystr);
}

async function getSessionTokenFromClientId(clientId) {
	querystr = `SELECT GetSessionTokenFromClientId('${clientId}') AS sessionToken;`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["sessionToken"];
}

async function getAllSocketConnectionIdsForSession(sessionToken) {
	querystr = `SELECT SocketConnectionId AS socketConnectionId FROM Clients WHERE SessionKey = (SELECT SessionKey FROM Sessions WHERE SessionToken = '${sessionToken}');`;
	const [rows] = await sql.execute(querystr);
	return rows;
}

async function saveSessionBasePlaylist(sessionToken, playlistId) {
	querystr = `CALL SetSessionBasePlaylist('${playlistId}','${sessionToken}');`;
	await sql.execute(querystr);
}

async function getSessionBasePlaylist(sessionToken) {
	querystr = `SELECT BasePlaylistId AS basePlaylistId FROM Sessions WHERE SessionToken = '${sessionToken}';`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["basePlaylistId"];
}

async function getActiveSessions() {
	querystr = `SELECT SessionToken AS sessionToken FROM Sessions WHERE Status = 'active';`;
	const [rows] = await sql.execute(querystr);
	return rows;
}

async function getActiveSessionCount() {
	querystr = `SELECT count(1) AS activeSessionCount FROM Sessions WHERE Status = 'active';`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["activeSessionCount"];
}

async function updateSessionStatus(sessionToken, status) {
	querystr = `CALL UpdateSessionStatus('${sessionToken}','${status}');`;
	await sql.execute(querystr);
}

async function getRequestingSessions(trackId) {
	querystr = `SELECT s.SessionToken AS sessionToken FROM KaraokeTrackRequests r INNER JOIN Sessions s ON s.SessionKey = r.SessionKey WHERE r.RequestedTrackId = '${trackId}';`;
	const [rows] = await sql.execute(querystr);

	const sessionTokens = rows.map(row => row.sessionToken);
	return sessionTokens;
}

async function saveUserData(clientId, userData) {
	const dataSting = JSON.stringify(userData);
	querystr = `CALL SaveUserData('${clientId}','${dataSting}');`;
	await sql.execute(querystr);
}

async function deleteUserData(clientId) {
	querystr = `CALL DeleteUserData('${clientId}');`;
	await sql.execute(querystr);
}

async function getUserData(clientId) {
	querystr = `SELECT UserData AS userData, SocketConnectionId AS socketConnectionId FROM Clients WHERE ClientId = '${clientId}';`;
	const [rows] = await sql.execute(querystr);
	
	let userData = {};
	if (rows[0]) {
		const parsedUserData = JSON.parse(rows[0].userData);
		userData = {clientId: clientId, socketConnectionId: rows[0].socketConnectionId, ...parsedUserData};
	}
	return userData;
}

async function generateNextTriviaQuestionId(sessionToken) {
	querystr = `SELECT GenerateNextTriviaQuestionId('${sessionToken}') AS nextId;`;
	const [rows] = await sql.execute(querystr);
	return rows[0]["nextId"];
}

async function submitTriviaResponse(questionId, sessionToken, clientId, responseCode) {
	querystr = `CALL SubmitTriviaResponse(${questionId},'${sessionToken}','${clientId}',${responseCode});`;
	await sql.execute(querystr);
}

async function lockTriviaQuestion(questionId, sessionToken) {
	querystr = `CALL LockTriviaQuestion(${questionId},'${sessionToken}');`;
	await sql.execute(querystr);
}

async function getOneTriviaResponse(questionId, sessionToken, clientId) {
	querystr = `SELECT GetOneTriviaResponse(${questionId},'${sessionToken}','${clientId}') AS responseCode;`;
	const [rows] = await sql.execute(querystr);
	return rows[0]?rows[0]["responseCode"]:null;
}

async function getAllTriviaQuestionResponses(questionId, sessionToken) {
	querystr = `SELECT ResponseKey AS responseKey, QuestionId AS triviaQuestionId, SessionToken AS sessionToken, ClientId AS clientId, ResponseCode AS responseCode FROM AllTriviaQuestionResponses WHERE SessionToken = '${sessionToken}' AND QuestionId = ${questionId};`;
	const [rows] = await sql.execute(querystr);
	return rows;
}

async function getAllTriviaScores(sessionToken) {
	querystr = `SELECT ClientId AS clientId, SessionToken AS sessionToken, Score AS score FROM AllTriviaScores WHERE SessionToken = '${sessionToken}';`;
	const [rows] = await sql.execute(querystr);
	
	const scores = rows.map(scoreObj => {
		return {...scoreObj, score:parseInt(scoreObj.score)};
	})
	return scores;
}

async function getKaraokeSessionStats(sessionToken) {
	querystr = `CALL GetKaraokeSessionStats('${sessionToken}');`;
	const [results] = await sql.execute(querystr);

	return results[0];
}

module.exports = {
	addTrack2TrackCache,
	addTrack2KaraokeQueue,
	cachedKaraokeTrackExists,
	markTrackAccompanimentReady,
	markTrackVocalsReady,
	markTrackLyricsReady,
	markTrackFailed,
    startNewSession,
    checkSessionToken,
    assignClientId,
	updateClientConnectionStatus,
    checkClientId,
    retrieveSessionToken,
    setSpotifyWebToken,
	clearSpotifyTokens,
	setSpotifyRefreshToken,
    getSpotifyWebToken,
	getSpotifyRefreshToken,
    getCachedTrackInfoFromId,
    cachedTrackExists,
	cachedLyricsExists,
    setSessionMaster,
	sessionMasterExists,
	getSessionMasterId,
    getSessionCurrentModule,
    getCachedTrackItem,
    saveSessionCurrentModule,
    saveSessionNextModule,
    saveSessionModuleParams,
    getSessionModuleParams,
	getKaraokeQueue,
	getCurrentlyPlayingKaraokeTrack,
	getNextKaraokeTrack,
	markKaraokeTrackRequestPlaying,
	markKaraokeTrackRequestPlayed,
	markKaraokeTrackRequestFallbackAttemptFailed,
	markKaraokeTrackRequestFallbackAttemptSuccessful,
	markKaraokeTrackRequestFallbackAttempting,
	setKaraokeTrackRequestFallbackOverrideFlag,
	getSocketConnectionId,
	saveSocketConnectionId,
	getSessionTokenFromClientId,
	getStageClientId,
	getClientIdFromSocketId,
	isStageClientId,
	getAllSocketConnectionIdsForSession,
	getSessionBasePlaylist,
	saveSessionBasePlaylist,
	getActiveSessions,
	getActiveSessionCount,
	updateSessionStatus,
	getRequestingSessions,
	getNextRequestedKaraokeTrack2Process,
	advanceKaraokeTrackRequestStatus,
	saveUserData,
	deleteUserData,
	getUserData,
	submitTriviaResponse,
	generateNextTriviaQuestionId,
	getOneTriviaResponse,
	getAllTriviaQuestionResponses,
	lockTriviaQuestion,
	getAllTriviaScores,
	getKaraokeSessionStats
};