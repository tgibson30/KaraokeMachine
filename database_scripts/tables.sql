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
    -- StartTime datetime NOT NULL,
    -- EndTime datetime,
    Status varchar(20) NOT NULL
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
    ErrorMessage varchar(1000),
    Secret smallint NOT NULL,
    FallbackStatus varchar(25) DEFAULT 'not attempted',
    FallbackOverrideFlag smallint DEFAULT 0
);

DROP TABLE IF EXISTS TriviaQuestions;
CREATE TABLE TriviaQuestions (
    QuestionKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    QuestionId int NOT NULL,
    SessionKey int NOT NULL,
    Locked smallint NOT NULL
);

-- DROP TABLE IF EXISTS TriviaScoreBoard;
-- CREATE TABLE TriviaScoreBoard (
--     ScoreKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
--     TriviaQuestionId int NOT NULL,
--     SessionKey int NOT NULL,
--     ClientKey int NOT NULL,
--     ResponseCode smallint NOT NULL
-- );

DROP TABLE IF EXISTS TriviaResponses;
CREATE TABLE TriviaResponses (
    ResponseKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    QuestionKey int NOT NULL,
    ClientKey int NOT NULL,
    ResponseCode smallint NOT NULL
);

DROP VIEW IF EXISTS KaraokeQueue;
CREATE VIEW KaraokeQueue AS
SELECT req.RequestKey AS RequestKey,
ses.SessionToken AS SessionToken,
cli.ClientId AS ClientId,
req.RequestedTrackId AS TrackId,
req.Status AS Status,
req.ErrorMessage AS ErrorMessage,
req.Secret AS Secret,
req.FallbackStatus AS FallbackStatus,
req.FallbackOverrideFlag AS FallbackOverrideFlag
FROM KaraokeTrackRequests AS req
INNER JOIN Sessions AS ses
    ON req.SessionKey = ses.SessionKey
INNER JOIN Clients AS cli
    ON req.RequestingClientKey = cli.ClientKey
ORDER BY req.RequestKey;

-- DROP VIEW IF EXISTS AllTriviaQuestionResponses;
-- CREATE VIEW AllTriviaQuestionResponses AS
-- SELECT tsb.ScoreKey AS ScoreKey,
-- tsb.TriviaQuestionId AS TriviaQuestionId,
-- ses.SessionToken AS SessionToken,
-- cli.ClientId AS ClientId,
-- tsb.ResponseCode AS ResponseCode
-- FROM TriviaScoreBoard AS tsb
-- INNER JOIN Sessions AS ses
--     ON tsb.SessionKey = ses.SessionKey
-- INNER JOIN Clients AS cli
--     ON tsb.ClientKey = cli.ClientKey
-- ORDER BY tsb.ScoreKey;

DROP VIEW IF EXISTS AllTriviaQuestionResponses;
CREATE VIEW AllTriviaQuestionResponses AS
SELECT tr.ResponseKey AS ResponseKey,
tq.QuestionId AS QuestionId,
ses.SessionToken AS SessionToken,
cli.ClientId AS ClientId,
tr.ResponseCode AS ResponseCode
FROM TriviaResponses AS tr
INNER JOIN TriviaQuestions AS tq
    ON tq.QuestionKey = tr.QuestionKey
INNER JOIN Sessions AS ses
    ON tq.SessionKey = ses.SessionKey
INNER JOIN Clients AS cli
    ON tr.ClientKey = cli.ClientKey
ORDER BY ResponseKey;

DROP VIEW IF EXISTS AllTriviaScores;
CREATE VIEW AllTriviaScores AS
WITH CLIENT_SCORES AS (
    SELECT cli.ClientId AS ClientId,
    SUM(CASE WHEN tr.ResponseCode = 0 THEN 1 ELSE 0 END) AS SCORE
    FROM TriviaResponses AS tr
    INNER JOIN Clients AS cli
        ON tr.ClientKey = cli.ClientKey
    GROUP BY ClientId
)
SELECT cli.ClientId AS ClientId,
ses.SessionToken AS SessionToken,
CASE WHEN cs.SCORE IS NULL THEN 0 ELSE cs.SCORE END AS Score
FROM Clients AS cli
LEFT OUTER JOIN Sessions AS ses
    ON cli.SessionKey = ses.SessionKey
LEFT OUTER JOIN CLIENT_SCORES cs
    ON cli.ClientId = cs.ClientId
WHERE  cli.ClientType = 'user';

-- DROP VIEW IF EXISTS AllTriviaQuestionResponses;
-- CREATE VIEW AllTriviaQuestionResponses AS
-- WITH CLIENT_SCORES AS (
--     SELECT cli.ClientId AS ClientId,
--     SUM(CASE WHEN tr.ResponseCode = 0 THEN 1 ELSE 0 END) AS SCORE
--     FROM TriviaResponses AS tr
--     INNER JOIN Clients AS cli
--         ON tr.ClientKey = cli.ClientKey
--     GROUP BY ClientId
-- )
-- SELECT 
-- cli.ClientId AS ClientId,
-- ses.SessionToken AS SessionToken,
-- tr.ResponseKey AS ResponseKey,
-- tq.QuestionId AS QuestionId,
-- tr.ResponseCode AS ResponseCode,
-- CASE WHEN cs.SCORE IS NULL THEN 0 ELSE cs.SCORE END AS Score
-- FROM Clients AS cli
-- LEFT OUTER JOIN TriviaResponses AS tr
--     ON cli.ClientKey = tr.ClientKey
-- LEFT OUTER JOIN TriviaQuestions AS tq
--     ON tq.QuestionKey = tr.QuestionKey
-- LEFT OUTER JOIN Sessions AS ses
--     ON cli.SessionKey = ses.SessionKey
-- LEFT OUTER JOIN CLIENT_SCORES cs
--     ON cli.ClientId = cs.ClientId
-- WHERE  cli.ClientType = 'user'
-- ORDER BY tr.ResponseKey;