DROP TABLE IF EXISTS Sessions;
CREATE TABLE Sessions (
    SessionKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    SessionToken varchar(4) NOT NULL,
    StartTime datetime NOT NULL,
    EndTime datetime,
    Status varchar(20) NOT NULL,
    CurrentModule varchar(50),
    NextModule varchar(50),
    CurrentModuleParams BLOB,
    SpotifyWebToken varchar(500),
    SpotifyRefreshToken varchar(500),
    MasterClientId varchar(20),
    BasePlaylistId varchar(100)
);

DROP TABLE IF EXISTS Clients;
CREATE TABLE Clients (
    ClientKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ClientId varchar(20),
    UserData BLOB,
    ClientType varchar(20),
    SessionKey int,
    SocketConnectionId  varchar(20),
    StartTime datetime NOT NULL,
    EndTime datetime,
    Status varchar(50) NOT NULL
);

DROP TABLE IF EXISTS TrackCache;
CREATE TABLE TrackCache (
    TrackKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    TrackId varchar(100) NOT NULL,
    AccompanimentReady int NOT NULL,
    VocalsReady int NOT NULL,
    LyricsReady int NOT NULL
);

DROP TABLE IF EXISTS KaraokeTrackRequests;
CREATE TABLE KaraokeTrackRequests (
    RequestKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    RequestingClientKey int NOT NULL,
    SessionKey int NOT NULL, 
    RequestedTrackId varchar(100) NOT NULL,
    Status varchar(50) NOT NULL,
    Secret smallint NOT NULL
);

DROP VIEW IF EXISTS KaraokeQueue;
CREATE VIEW KaraokeQueue AS
SELECT req.RequestKey AS RequestKey,
ses.SessionToken AS SessionToken,
cli.ClientId AS ClientId,
req.RequestedTrackId AS TrackId,
req.Status AS Status,
req.Secret AS Secret
FROM KaraokeTrackRequests AS req
INNER JOIN Sessions AS ses
    ON req.SessionKey = ses.SessionKey
INNER JOIN Clients AS cli
    ON req.RequestingClientKey = cli.ClientKey
ORDER BY req.RequestKey;