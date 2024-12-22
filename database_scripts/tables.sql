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
    MasterClientId varchar(20),
    LobbyTrackId varchar(100)
);

DROP TABLE IF EXISTS ClientConnections;
CREATE TABLE ClientConnections (
    ClientKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ClientId varchar(20),
    ClientType varchar(20),
    SessionKey int, 
    StartTime datetime NOT NULL,
    EndTime datetime,
    Status varchar(50) NOT NULL
);

DROP TABLE IF EXISTS TrackCache;
CREATE TABLE TrackCache (
    TrackKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    Title varchar(500),
    Author varchar(500),
    TrackId varchar(100) NOT NULL,
    FileName varchar(500),
    Status varchar(50),
    ImageURL varchar(1000)
);