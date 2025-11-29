const { exec } = require('child_process');

async function findFile(directory, fileName) {
    return new Promise(async (resolve) => {
        const fs = require('fs-extra');

        fs.readdir(directory, (err, files) => {
            if (err) {
                console.error('lyricsmanager: findFile: Error reading directory:', err);
                return;
            }

            const foundFile = files.find(file => file === fileName);
            resolve (foundFile === fileName);
        });
    })
}

async function moveFile(sourceFilePath, targetFilePath) {  
    console.log(`Moving file ${sourceFilePath} to ${targetFilePath}`);
    
    const cmd = `mv ${sourceFilePath} ${targetFilePath}`;
    exec(cmd,
      async (error) => {
        if (error) {
          console.error(`Unable to move file to ${targetFilePath}: ${error.message}`);
        }
    });
}

async function deleteFile(filePath) {
  console.log(`Deleting file ${filePath}`);

  const cmd = `rm -r ${filePath}`;
  exec(cmd,
    async (error) => {
      if (error) {
        console.error(`Unable to delete file ${filePath}: ${error.message}`);
      } else {
        console.log(`File ${filePath} deleted`);
      }
  });
}

async function deleteFileIfExists(directory, fileName) {
  const fileExists = await findFile(directory, fileName);
  if (!fileExists) {
    console.log(`File '${fileName}' not found in directory '${directory}'. Nothing to do.`);
    return;
  }

  const filePath = directory + '/' + fileName;
  console.log(`Deleting file ${filePath}`);

  const cmd = `rm -r ${filePath}`;
  exec(cmd,
    async (error) => {
      if (error) {
        console.error(`Unable to delete file ${filePath}: ${error.message}`);
      } else {
        console.log(`File ${filePath} deleted`);
      }
  });
}

module.exports = { findFile, moveFile, deleteFile, deleteFileIfExists }