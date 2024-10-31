DROP TABLE IF EXISTS Sessions;
CREATE TABLE Sessions (
    SessionKey int NOT NULL AUTO_INCREMENT PRIMARY KEY,
    SessionToken varchar(4) NOT NULL,
    StartTime datetime NOT NULL,
    EndTime datetime,
    Status varchar(20) NOT NULL,
    SpotifyWebToken varchar(500)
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