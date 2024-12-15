const { exec } = require('child_process');

// Function to execute a Docker Compose command
async function downloadTrack(trackURL, callback) {
    console.log(`Starting download of new track. URL: ${trackURL}`)
    exec(`docker-compose -f docker-compose_Spotdl.yml run --rm spotdl download https://open.spotify.com/track/${trackURL} --output {track-id}`,
      {cwd: `${__dirname}/tracks`},
      (error, stdout, stderr) => {
        if (error) {
        console.error(`Error: ${error.message}`);
        callback(error);
        return;
      }

        if (stdout) {
          console.log(stdout);
          const start = stdout.indexOf(`Downloaded "`);
          const middle = stdout.indexOf(` - `);
          const end = stdout?.indexOf(`":`);
          const fileName = `${trackURL}.mp3`;
          const trackAuthor = (start && middle && (start < middle))?stdout.substring(start+12, middle):"Unknown Title";
          const trackTitle = (middle && end && (middle < end))?stdout.substring(middle+3, end):"Unknown Author";
          
          console.log(`Track successfully downloaded! ${trackTitle} by ${trackAuthor} (URL: ${trackURL})`);
          callback({trackTitle: trackTitle, trackAuthor: trackAuthor, fileName: fileName});

        } else {
          console.log(`Unable to download track. URL: ${trackURL}. See error messages above for details.`);
          callback(null);
        }
    });
  }

  async function splitTrack(trackFile, callback) {
    console.log(`Splitting audio file ${trackFile}...`);
    exec(`docker-compose -f docker-compose_Spleeter.yml run --rm spleeter:2stems separate -o ./output ./input/${trackFile}`,
      {cwd: `${__dirname}/tracks`},
      (error, stdout, stderr) => {
        if (error) {
        console.error(`Error: ${error.message}`);
        callback(error);
        return;
      }
      console.log(`Splitting complete! File: ${trackFile}`);
      callback(null,stdout);
    });
  }

  async function moveFile (trackFile, destination, callback) {
    console.log(`Moving file ${trackFile} to ./${destination}/`);
    exec(`mv ${trackFile} ./${destination}/`,
      {cwd: `${__dirname}/tracks`},
      (error, stdout, stderr) => {
        if (error) {
        console.error(`Error: ${error.message}`);
        callback(error);
        return;
      }
      callback();
    });
  }

  module.exports = { downloadTrack, splitTrack, moveFile };