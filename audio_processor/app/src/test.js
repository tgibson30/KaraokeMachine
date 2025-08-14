/* Audio Processing Server Test Script - Useful for sending a test audio file to the audio processing server */

const fs = require('fs');

const hostname = '<<hostname>>';   // IP address or hostname of the server hosting the processor service
const port = 8080;                  // listening port number of the server
const test_audioFile = "6qspW4YKycviDFjHBOaqUY.mp3"; // name of the file to send to the processing server placed (must be an mp3)
const audioFilePath = `/Users/travisgibson/Projects/AudioSeparatorTest/app/input`; // absolute path to the test audio file

async function testProg() {
    const fp = `${audioFilePath}/${test_audioFile}`;
    const URL = `http://${hostname}:${port}/KMAudioSeparator/upload/${test_audioFile}`;

    const rs = fs.createReadStream(fp);

    res = await fetch(URL, {
        method: "POST",
        body: rs,
        duplex: "half"
    })
    if (res.status === 200) {
        console.log("File successfully uploaded to server");
    } else {
        console.log("There was an error uploading the file");
    }
}

testProg();