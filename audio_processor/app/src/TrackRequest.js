export class TrackRequest {
    constructor(id, name, artist) {
        this.id = id;
        this.name = name;
        this.artist = artist;
        this.rawTrackPath = "";
        this.vocalsPath = "";
        this.instrumentalPath = "";
        this.referenceLyricsPath = "";
        this.refinedLyricsPath = "";
        this.status = "";
        this.statusMsg = "";
    }

    // No path checking done! Assumes checking for path is done before this function is called
    populateTrackInfoFromPath(path) {
        const directories = path.split("/");
        this.id = directories[directories.length-1];
        this.rawTrackPath = `${path}/${this.id}.mp3`;
        this.vocalsPath = `${path}/${this.id}_vocals.mp3`;
        this.instrumentalPath = `${path}/${this.id}_instrumental.mp3`;
        this.referenceLyricsPath = `${path}/${this.id}.lrc`;
        this.refinedLyricsPath = `${path}/${this.id}_refined_lyrics.json`
        this.status = "ready";
    }
    
    markReady() {
        this.status = "ready";
    }

    markInProgress() {
        this.status = "processing";
    }

    markFailed(msg) {
        this.status = "failed";
        this.statusMsg = msg;
    }

    isFailed() {
        return this.status === "failed";
    }

    isInProgress() {
        return this.status === "processing";
    }

    isReady() {
        return this.status === "ready";
    }
}