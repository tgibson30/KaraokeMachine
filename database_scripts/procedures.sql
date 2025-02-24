DROP FUNCTION IF EXISTS StartNewSession;
CREATE FUNCTION StartNewSession() RETURNS varchar(4)
DETERMINISTIC
BEGIN
   DECLARE _sessionToken varchar(4);
   DECLARE _status varchar(20);
   DECLARE loopcount smallint;
   DECLARE looplimit smallint;

   SET loopcount = 0;
   SET looplimit = 20;

   SET _sessionToken = '';
   WHILE  (_sessionToken = '') AND (loopcount < looplimit) DO
      SET _sessionToken = concat(
         char(round(rand()*25)+65),
         char(round(rand()*25)+65),
         char(round(rand()*25)+65),
         char(round(rand()*25)+65)
      );

      IF (BINARY SessionExists(_sessionToken) = BINARY 'false') THEN
            SET _status = 'active';
            CALL AddSession(_sessionToken, _status);
         ELSE
            SET _sessionToken = '';
         END IF;

         SET loopcount = loopcount + 1;
   END WHILE;

   RETURN _sessionToken;
END;

DROP PROCEDURE IF EXISTS AddSession;
CREATE PROCEDURE AddSession(_sessionToken varchar(4), _status varchar(20))
DETERMINISTIC
BEGIN
   INSERT INTO Sessions (SessionToken, StartTime, Status) VALUES
   (_sessionToken,
   NOW(),
   _status
   );
END;

DROP FUNCTION IF EXISTS GetExistingSession;
CREATE FUNCTION GetExistingSession(_clientId varchar(20)) RETURNS varchar(4)
DETERMINISTIC
BEGIN
   DECLARE _sessionToken varchar(4);

   SELECT s.SessionToken
   INTO _sessionToken
   FROM Clients c
   INNER JOIN Sessions s
      ON s.SessionKey = c.SessionKey
   WHERE c.ClientId = _clientId;

   RETURN _sessionToken;
END;

DROP FUNCTION IF EXISTS SessionExists;
CREATE FUNCTION SessionExists(_sessionToken varchar(20)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT 1 FROM Sessions WHERE SessionToken = _sessionToken) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP FUNCTION IF EXISTS GenerateClientId;
CREATE FUNCTION GenerateClientId(_clientType varchar(20), _sessionToken varchar(4)) RETURNS varchar(20)
DETERMINISTIC
BEGIN
   DECLARE _clientId varchar(20);
   DECLARE charcount tinyint;
   DECLARE loopcount smallint;
   DECLARE looplimit smallint;
   
   SET loopcount = 0;
   SET looplimit = 20;

   SET _clientId = '';

   WHILE (_clientId = '') AND (loopcount < looplimit) DO

      SET charcount = 0;
      WHILE charcount < 20 DO
         SET charcount = charcount + 1;
         SET _clientId = concat(_clientId, char(round(rand()*25)+65));
      END WHILE;

      IF (BINARY ClientIdExists(_clientId) = BINARY 'false') THEN
         CALL AddClientId(_clientId, _clientType, _sessionToken);
      ELSE
         SET _clientId = '';
      END IF;

      SET loopcount = loopcount + 1;
   END WHILE;

   RETURN _clientId;
END;

DROP FUNCTION IF EXISTS ClientIdExists;
CREATE FUNCTION ClientIdExists(_clientId varchar(20)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT * FROM Clients WHERE ClientId = _clientId) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP FUNCTION IF EXISTS IsValidClientId;
CREATE FUNCTION IsValidClientId(_clientId varchar(20), _clientType varchar(20)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT * 
               FROM Clients c
               INNER JOIN Sessions s
                  ON s.SessionKey = c.SessionKey
               WHERE ClientId = _clientId
               AND ClientType = _clientType
               ) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP PROCEDURE IF EXISTS AddClientId;
CREATE PROCEDURE AddClientId(_clientId varchar(20), _clientType varchar(20), _sessionToken varchar(4))
DETERMINISTIC
BEGIN
   INSERT INTO Clients (ClientId, ClientType, SessionKey, StartTime, Status) VALUES
   (_clientId,
   _clientType,
   (SELECT sessionKey FROM Sessions WHERE SessionToken = _sessionToken LIMIT 1),
   NOW(),
   'Connected');
END;

DROP PROCEDURE IF EXISTS RemoveClientId;
CREATE PROCEDURE RemoveClientId(_clientId varchar(20))
DETERMINISTIC
BEGIN
   DELETE FROM Clients WHERE (ClientId = _clientId and ClientKey > 0);
END;

DROP PROCEDURE IF EXISTS SetSpotifyWebToken;
CREATE PROCEDURE SetSpotifyWebToken(_sessionToken varchar(4), _webToken varchar(500))
DETERMINISTIC
BEGIN
   IF (BINARY SessionExists(_sessionToken) = BINARY 'true') THEN
      UPDATE Sessions
      SET SpotifyWebToken = _webToken
      WHERE (SessionToken = _sessionToken);
   END IF;
END;

DROP FUNCTION IF EXISTS GetSpotifyWebToken;
CREATE FUNCTION GetSpotifyWebToken(_sessionToken varchar(4)) RETURNS varchar(500)
DETERMINISTIC
BEGIN
   DECLARE _webToken varchar(500);
   SELECT SpotifyWebToken INTO _webToken FROM Sessions WHERE SessionToken = _sessionToken;

   RETURN _webToken;
END;

DROP PROCEDURE IF EXISTS SetSpotifyRefreshToken;
CREATE PROCEDURE SetSpotifyRefreshToken(_sessionToken varchar(4), _refreshToken varchar(500))
DETERMINISTIC
BEGIN
   IF (BINARY SessionExists(_sessionToken) = BINARY 'true') THEN
      UPDATE Sessions
      SET SpotifyRefreshToken = _refreshToken
      WHERE (SessionToken = _sessionToken);
   END IF;
END;

DROP FUNCTION IF EXISTS GetSpotifyRefreshToken;
CREATE FUNCTION GetSpotifyRefreshToken(_sessionToken varchar(4)) RETURNS varchar(500)
DETERMINISTIC
BEGIN
   DECLARE _refreshToken varchar(500);
   SELECT SpotifyRefreshToken INTO _refreshToken FROM Sessions WHERE SessionToken = _sessionToken;

   RETURN _refreshToken;
END;

DROP PROCEDURE IF EXISTS AddTrack2TrackCache;
CREATE PROCEDURE AddTrack2TrackCache(_trackId varchar(100))
DETERMINISTIC
BEGIN
   INSERT INTO TrackCache (TrackId, AccompanimentReady, VocalsReady, LyricsReady)
   VALUES (_trackId, 0, 0, 0);
END;

DROP PROCEDURE IF EXISTS AddKaraokeTrackRequest;
CREATE PROCEDURE AddKaraokeTrackRequest(_trackId varchar(100), _sessionToken varchar(4), _clientId varchar(20))
DETERMINISTIC
BEGIN

   DECLARE _requestingClientKey int;
   DECLARE _sessionKey int;
   DECLARE _status varchar(50);
   SELECT ClientKey INTO _requestingClientKey FROM Clients WHERE ClientId = _clientId;
   SELECT SessionKey INTO _sessionKey FROM Sessions WHERE SessionToken = _sessionToken;
   
   IF (BINARY CachedKaraokeTrackExists(_trackId) = BINARY 'true') THEN
      SET _status = 'ready';
   ELSE
      SET _status = 'requested';
   END IF;

   INSERT INTO KaraokeTrackRequests (RequestedTrackId, SessionKey, RequestingClientKey, Status)
   VALUES (_trackId, _sessionKey, _requestingClientKey, _status);
END;

DROP PROCEDURE IF EXISTS AdvanceKaraokeTrackRequestStatus;
CREATE PROCEDURE AdvanceKaraokeTrackRequestStatus(_trackId varchar(100))
DETERMINISTIC
BEGIN
   DECLARE _currentRequestStatus varchar(50);
   DECLARE _newRequestStatus varchar(50);

   SELECT Status INTO _currentRequestStatus
   FROM KaraokeTrackRequests
   WHERE RequestedTrackId = _trackId
   AND Status <> 'played'
   AND Status <> 'failed'
   ORDER BY RequestKey ASC
   LIMIT 1;

   IF (_currentRequestStatus = 'requested') THEN
      SET _newRequestStatus = 'processing';
   ELSE
      SET _newRequestStatus = 'ready';
   END IF;
   
   DROP TEMPORARY TABLE IF EXISTS _requestkeys;
   CREATE TEMPORARY TABLE _requestkeys
      SELECT RequestKey AS _requestKey FROM KaraokeTrackRequests
      WHERE RequestedTrackId = _trackId
      AND Status <> 'played'
      AND Status <> 'failed';

   UPDATE KaraokeTrackRequests
   SET Status = _newRequestStatus
   WHERE RequestKey IN (SELECT _requestKey FROM _requestkeys);

   DROP TEMPORARY TABLE _requestkeys;
END;

DROP FUNCTION IF EXISTS GetKaraokeTrackRequestStatus;
CREATE FUNCTION GetKaraokeTrackRequestStatus(_trackId varchar(100)) RETURNS varchar(50)
DETERMINISTIC
BEGIN
   DECLARE _Status varchar(50);
   SELECT Status INTO _Status FROM KaraokeTrackRequests WHERE TrackId = _trackId;

   RETURN _Status;
END;

DROP FUNCTION IF EXISTS CachedTrackExists;
CREATE FUNCTION CachedTrackExists(_trackId varchar(100)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT * FROM TrackCache WHERE TrackId = _trackId) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP FUNCTION IF EXISTS CachedLyricsExists;
CREATE FUNCTION CachedLyricsExists(_trackId varchar(100)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT * FROM TrackCache WHERE TrackId = _trackId AND LyricsReady = 1) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP FUNCTION IF EXISTS CachedKaraokeTrackExists;
CREATE FUNCTION CachedKaraokeTrackExists(_trackId varchar(100)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT * FROM TrackCache WHERE TrackId = _trackId AND AccompanimentReady = 1 AND VocalsReady = 1 AND LyricsReady = 1) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP FUNCTION IF EXISTS TrackAlreadyRequested;
CREATE FUNCTION TrackAlreadyRequested(_trackId varchar(100)) RETURNS varchar(50)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT * FROM KaraokeTrackRequests WHERE RequestedTrackId = _trackId) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP PROCEDURE IF EXISTS SetSessionMaster;
CREATE PROCEDURE SetSessionMaster(_sessionToken varchar(4), _clientId varchar(20))
DETERMINISTIC
BEGIN
   IF (BINARY SessionExists(_sessionToken) = BINARY 'true') THEN
      UPDATE Sessions
      SET MasterClientId = _clientId
      WHERE (SessionToken = _sessionToken);
   END IF;
END;

DROP FUNCTION IF EXISTS SessionMasterExists;
CREATE FUNCTION SessionMasterExists(_sessionToken varchar(4)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT 1 FROM Sessions WHERE SessionToken = _sessionToken AND MasterClientId IS NOT NULL) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP PROCEDURE IF EXISTS MarkKaraokeTrackRequestsReady;
CREATE PROCEDURE MarkKaraokeTrackRequestsReady(_trackId varchar(100))
DETERMINISTIC
BEGIN
   DROP TEMPORARY TABLE IF EXISTS _requestkeys;
   CREATE TEMPORARY TABLE _requestkeys
      SELECT RequestKey AS _requestKey FROM KaraokeTrackRequests
      WHERE RequestedTrackId = _trackId
      AND Status <> 'played'
      AND Status <> 'failed';

   UPDATE KaraokeTrackRequests
   SET Status = 'ready'
   WHERE RequestKey IN (SELECT _requestKey FROM _requestkeys);

   DROP TEMPORARY TABLE _requestkeys;
END;

DROP PROCEDURE IF EXISTS MarkTrackAccompanimentReady;
CREATE PROCEDURE MarkTrackAccompanimentReady(_trackId varchar(100))
DETERMINISTIC
BEGIN
   DECLARE _trackKey int;
   DECLARE _vocalsReady int;
   DECLARE _lyricsReady int;
   
   SELECT TrackKey INTO _trackKey FROM TrackCache WHERE TrackId = _trackId;
   SELECT VocalsReady INTO _vocalsReady FROM TrackCache WHERE TrackId = _trackId;
   SELECT LyricsReady INTO _lyricsReady FROM TrackCache WHERE TrackId = _trackId;
   
   UPDATE TrackCache
   SET AccompanimentReady = 1
   WHERE TrackKey = _trackKey;

   IF (_vocalsReady = 1 AND _lyricsReady = 1) THEN
      CALL AdvanceKaraokeTrackRequestStatus(_trackId);
   END IF;
END;

DROP PROCEDURE IF EXISTS MarkTrackVocalsReady;
CREATE PROCEDURE MarkTrackVocalsReady(_trackId varchar(100))
DETERMINISTIC
BEGIN
   DECLARE _trackKey int;
   DECLARE _accompanimentReady int;
   DECLARE _lyricsReady int;
   
   SELECT TrackKey INTO _trackKey FROM TrackCache WHERE TrackId = _trackId;
   SELECT AccompanimentReady INTO _accompanimentReady FROM TrackCache WHERE TrackId = _trackId;
   SELECT LyricsReady INTO _lyricsReady FROM TrackCache WHERE TrackId = _trackId;
   
   UPDATE TrackCache
   SET VocalsReady = 1
   WHERE TrackKey = _trackKey;

   IF (_accompanimentReady = 1 AND _lyricsReady = 1) THEN
      CALL AdvanceKaraokeTrackRequestStatus(_trackId);
   END IF;
END;

DROP PROCEDURE IF EXISTS MarkTrackLyricsReady;
CREATE PROCEDURE MarkTrackLyricsReady(_trackId varchar(100))
DETERMINISTIC
BEGIN
   DECLARE _trackKey int;
   DECLARE _accompanimentReady int;
   DECLARE _vocalsReady int;
   
   SELECT TrackKey INTO _trackKey FROM TrackCache WHERE TrackId = _trackId;
   SELECT AccompanimentReady INTO _accompanimentReady FROM TrackCache WHERE TrackId = _trackId;
   SELECT VocalsReady INTO _vocalsReady FROM TrackCache WHERE TrackId = _trackId;

   UPDATE TrackCache
   SET LyricsReady = 1
   WHERE TrackKey = _trackKey;

   IF (_accompanimentReady = 1 AND _vocalsReady = 1) THEN
      CALL AdvanceKaraokeTrackRequestStatus(_trackId);
   END IF;
END;

DROP PROCEDURE IF EXISTS MarkTrackFailed;
CREATE PROCEDURE MarkTrackFailed(_trackId varchar(100))
DETERMINISTIC
BEGIN
   UPDATE KaraokeTrackRequests
   SET Status = 'failed'
   WHERE RequestedTrackId = _trackId
   AND Status <> 'played';
END;

DROP FUNCTION IF EXISTS GetRequestKey;
CREATE FUNCTION GetRequestKey(_trackId varchar(100), _sessionToken varchar(4), _clientId varchar(20)) RETURNS int
DETERMINISTIC
BEGIN
   DECLARE _requestingClientKey int;
   DECLARE _sessionKey int;
   DECLARE _requestKey int;

   SELECT ClientKey INTO _requestingClientKey FROM Clients WHERE ClientId = _clientId;
   SELECT SessionKey INTO _sessionKey FROM Sessions WHERE SessionToken = _sessionToken;
   
   SET _requestKey = (
   SELECT RequestKey
   FROM KaraokeTrackRequests
   WHERE RequestingClientKey = _requestingClientKey
   AND SessionKey = _sessionKey
   AND RequestedTrackId = _trackId
   AND Status <> 'played'
   ORDER BY RequestKey
   LIMIT 1
   );

   RETURN _requestKey;
END;

DROP PROCEDURE IF EXISTS MarkKaraokeTrackRequestPlaying;
CREATE PROCEDURE MarkKaraokeTrackRequestPlaying(_trackId varchar(100), _sessionToken varchar(4), _clientId varchar(20))
DETERMINISTIC
BEGIN
   DECLARE _requestKey int;
   SET _requestKey = GetRequestKey(_trackId , _sessionToken, _clientId);

   UPDATE KaraokeTrackRequests
   SET Status = 'playing'
   WHERE RequestKey = _requestKey;
END;

DROP PROCEDURE IF EXISTS MarkKaraokeTrackRequestPlayed;
CREATE PROCEDURE MarkKaraokeTrackRequestPlayed(_trackId varchar(100), _sessionToken varchar(4), _clientId varchar(20))
DETERMINISTIC
BEGIN
   DECLARE _requestKey int;
   SET _requestKey = GetRequestKey(_trackId, _sessionToken, _clientId);

   UPDATE KaraokeTrackRequests
   SET Status = 'played'
   WHERE RequestKey = _requestKey;
END;

DROP PROCEDURE IF EXISTS SaveSocketConnectionId;
CREATE PROCEDURE SaveSocketConnectionId(_clientId varchar(20), _socketId varchar(20))
DETERMINISTIC
BEGIN
   DECLARE _clientKey int;
   SELECT ClientKey INTO _clientKey FROM Clients WHERE ClientId = _clientId;

   UPDATE Clients
   SET SocketConnectionId = _socketId
   WHERE ClientKey = _clientKey;
END;

DROP FUNCTION IF EXISTS GetStageClientId;
CREATE FUNCTION GetStageClientId( _sessionToken varchar(4)) RETURNS varchar(20)
DETERMINISTIC
BEGIN
   DECLARE _clientId varchar(20);
   DECLARE _sessionKey int;

   SELECT SessionKey INTO _sessionKey FROM Sessions WHERE SessionToken = _sessionToken;
   SELECT ClientId INTO _clientId FROM Clients WHERE SessionKey = _sessionKey AND ClientType = 'display';

   RETURN _clientId;
END;

DROP PROCEDURE IF EXISTS SetSessionBasePlaylist;
CREATE PROCEDURE SetSessionBasePlaylist(_playlistId varchar(100), _sessionToken varchar(4))
DETERMINISTIC
BEGIN
   DECLARE _sessionKey int;
   SELECT SessionKey INTO _sessionKey FROM Sessions WHERE SessionToken = _sessionToken;

   UPDATE Sessions
   SET BasePlaylistId = _playlistId
   WHERE SessionKey = _sessionKey;
END;

DROP PROCEDURE IF EXISTS UpdateSessionStatus;
CREATE PROCEDURE UpdateSessionStatus(_status varchar(20), _sessionToken varchar(4))
DETERMINISTIC
BEGIN
   DECLARE _sessionKey int;
   SELECT SessionKey INTO _sessionKey FROM Sessions WHERE SessionToken = _sessionToken;

   UPDATE Sessions
   SET Status = _status
   WHERE SessionKey = _sessionKey;
END;

DROP FUNCTION IF EXISTS GetRequestingSessions;
CREATE FUNCTION GetRequestingSessions(_trackId varchar(100)) RETURNS varchar(4)
DETERMINISTIC
BEGIN
   DECLARE _clientId varchar(20);
   DECLARE _sessionKey int;

   SELECT SessionKey INTO _sessionKey FROM Sessions WHERE SessionToken = _sessionToken;
   SELECT ClientId INTO _clientId FROM Clients WHERE SessionKey = _sessionKey AND ClientType = 'display';

   RETURN _clientId;
END;

DROP PROCEDURE IF EXISTS SaveUserData;
CREATE PROCEDURE SaveUserData(_clientId varchar(20), _name varchar(100), _iconColor varchar(20))
DETERMINISTIC
BEGIN
   DECLARE _clientKey int;
   SELECT ClientKey INTO _clientKey FROM Clients WHERE ClientId = _clientId;

   UPDATE Clients
   SET Name = _name,
   IconColor = _iconColor
   WHERE ClientKey = _clientKey;
END;