const mysql = require( 'mysql2' );

const connection = mysql.createConnection({
	host: 'karaoke_db',
	port: 3306,
	database: 'karaoke_db',
	user: 'karaokesvc',
	password: 'karaokesvc'
});
 
connection.connect(function (err) {
	if (err) {
		console.log("error occured while connecting ",err);
	} else {
		console.log("connection created with mysql successfully");
	}
});