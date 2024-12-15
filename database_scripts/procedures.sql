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
            SET _status = 'Lobbying';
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
   FROM ClientConnections c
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
   IF EXISTS (SELECT * FROM ClientConnections WHERE ClientId = _clientId) THEN
      RETURN 'true';
   ELSE
      RETURN 'false';
   END IF;
END;

DROP FUNCTION IF EXISTS IsValidClientId;
CREATE FUNCTION IsValidClientId(_clientId varchar(20)) RETURNS varchar(5)
DETERMINISTIC
BEGIN
   IF EXISTS (SELECT * 
               FROM ClientConnections c
               INNER JOIN Sessions s
                  ON s.SessionKey = c.SessionKey
               WHERE ClientId = _clientId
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
   INSERT INTO ClientConnections (ClientId, ClientType, SessionKey, StartTime, Status) VALUES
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
   DELETE FROM ClientConnections WHERE (ClientId = _clientId and ClientKey > 0);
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

DROP PROCEDURE IF EXISTS AddTrack2Cache;
CREATE PROCEDURE AddTrack2Cache(_trackId varchar(100))
DETERMINISTIC
BEGIN
   INSERT INTO TrackCache (TrackId, Status) VALUES
   (_trackId,
   'Requested');
END;

DROP PROCEDURE IF EXISTS UpdateTrackStatus;
CREATE PROCEDURE UpdateTrackStatus(_trackId varchar(100), _Status varchar(50))
DETERMINISTIC
BEGIN
   UPDATE TrackCache
   SET Status = _Status
   WHERE (TrackId = _trackId);
END;

DROP FUNCTION IF EXISTS GetTrackStatus;
CREATE FUNCTION GetTrackStatus(_trackId varchar(100)) RETURNS varchar(50)
DETERMINISTIC
BEGIN
   DECLARE _Status varchar(50);
   SELECT Status INTO _Status FROM TrackCache WHERE TrackId = _trackId;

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

DROP FUNCTION IF EXISTS GetLobbyTrack;
CREATE FUNCTION GetLobbyTrack(_sessionToken varchar(4)) RETURNS varchar(100)
DETERMINISTIC
BEGIN
   DECLARE _TrackId varchar(100);
   DECLARE _sessionKey int;
   SELECT LobbyTrackId INTO _TrackId FROM Sessions WHERE SessionToken = _sessionToken;
   SELECT sessionKey INTO _sessionKey FROM Sessions WHERE SessionToken = _sessionToken LIMIT 1;

   IF (_TrackId IS NULL) THEN
      SET _TrackId = '0o73cSWmV0YJeHvzDbJDdn'; 

      UPDATE Sessions
      SET LobbyTrackId = _TrackId
      WHERE SessionKey = _sessionKey;
   END IF;

   RETURN _TrackId;
END;