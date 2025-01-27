import { DEBUG_MODE, FONT } from "../../shared/settings.js";
import { saveSessionVariables } from "../../shared/utilities.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { MusicCard } from "../overlays/MusicCard.js";
import { AudioFader } from "../utilites/AudioFader.js";
import { QRCode } from "../utilites/qrcode.js";
import { getTrackInfo } from "../utilites/SpotifyPlayer.js";

// based on the status of the application
export class Lobby_Module {
    constructor(params) {
        this.sceneType = "Lobby_Module";
        RUNSESSION = false;
        saveSessionVariables({RUNSESSION: RUNSESSION});

        this.appURLBase = document.location.origin+'/karaokemachine';

        const sessionToken = params.sessionToken;
        const qrcodepayload = this.appURLBase + "/qrcode/sessionToken/" + sessionToken;
        if (DEBUG_MODE) console.log(`Lobby key: ${sessionToken}, QR Code Payload: ${qrcodepayload}`);
        
        this.ctx = params.ctx;
        this.screenWidth = this.ctx.canvas.width;
        this.screenHeight = this.ctx.canvas.height;
        this.QRCodePositionX = this.screenWidth/2 + 190;
        this.QRCodePositionY = this.screenHeight/2 - 180;
        this.QRCodeSize = 600;

        this.QRCode = new QRCode(this.ctx,
        {text: qrcodepayload,
        x: this.QRCodePositionX,
        y: this.QRCodePositionY,
        width: this.QRCodeSize,
        height: this.QRCodeSize,
        colorDark : "#000000",
        colorLight : "#FFFFFF",
        });

        this.displayedUserClientIdList = [];
        this.displayedUserObjectList = [];
        this.sessionToken = sessionToken;
        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.lastCheckTime;
        this.endbuffertime = 3000;

        this.trackId = params.trackId;
        this.trackInfo = undefined;
        this.audioFader = undefined;
        this.canCall_audioFader = true;

        this.musicCardPhase = 0;
        this.easeInFunc = (t) => 1 - (1 - t) * (1 - t);
        this.easeOutFunc = (t) => 1 - (1 - t) * (1 - t);//t * t * t;
    }

    drawScreen(ctx, alpha, timedelta) {
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);

        const xOffset = 0;
        const yOffset = 0;
        const divWidth = this.screenWidth - xOffset
        const divHeight = 500;
        let textWidth;
        ctx.save();
        //ctx.translate(-this.screenWidth/2, -this.screenHeight/2); // undo the original transformation really quick
        ctx.translate(divWidth/2 + xOffset, divHeight/2 + 0);
        const gradient = ctx.createLinearGradient(0, -divHeight, 0, divHeight);

        gradient.addColorStop(0, "rgb(176, 39, 255)");
        gradient.addColorStop(0.55*alpha, "black");
        ctx.fillStyle = gradient;
        ctx.fillRect(-divWidth/2,-divHeight/2,divWidth,divHeight);

        ctx.font = "4.5rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.fillText("Joined ", -divWidth/2 + 100, -100);
        textWidth = ctx.measureText("Joined ").width;
        ctx.fillRect(-divWidth/2 + 120 + textWidth, -divHeight/2 + divHeight/8 + yOffset, 4, divHeight/4);
        ctx.restore();

        // draw the QR code
        this.QRCode.draw();
        ctx.save();
        const qralpha = 1-alpha;
        ctx.fillStyle = "rgba(0, 0, 0, " + qralpha + ")"; 
        ctx.fillRect(this.QRCodePositionX-5, this.QRCodePositionY-5,this.QRCodeSize+10,this.QRCodeSize+10);
        ctx.restore();

        // draw the rest of the join screen
        ctx.save();
        ctx.translate(this.screenWidth/2, this.screenHeight/2);

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4.5rem " + this.font;
        ctx.fillText("Join at ", -1000, -300 + yOffset);

        ctx.font = "3rem " + this.font;
        ctx.fillText(this.appURLBase, -1000, -210 + yOffset);

        ctx.font = "4.5rem " + this.font;
        ctx.fillText("and enter the code below", -1000, -80 + yOffset);
        
        ctx.font = "8rem " + this.font;
        textWidth = ctx.measureText(this.sessionToken).width;
        ctx.fillText(this.sessionToken, -550 - textWidth/2, 180 + yOffset);

        ctx.font = "4.5rem " + this.font;
        ctx.fillText("Scan the code below", 150, -300 + yOffset);

        let startpos = this.screenHeight/4;
        let divlength = 2.2 * this.screenHeight/4;
        ctx.fillRect(-2, -startpos + yOffset, 4, divlength);
        
        ctx.fillStyle = "black";
        ctx.fillRect(-50,-25 + yOffset,100,150);
        
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4.5rem " + this.font;
        ctx.fillText("OR", -50, 75 + yOffset);

        let u, musicCardY;
        if (alpha >= 1 && this.musicCardPhase < 1 && !this.finalizeScene) { 
            this.musicCardPhase = Math.min(this.musicCardPhase + timedelta*(1/1000), 1);
            u = this.easeInFunc(this.musicCardPhase);
            musicCardY = (-450 * u + 1000);
        } else if (this.finalizeScene && this.musicCardPhase > 0) {
            this.musicCardPhase = Math.max(this.musicCardPhase - timedelta*(1/1000), 0);
            u = this.easeOutFunc(this.musicCardPhase);
            musicCardY = (-450 * u + 1000);
        } else {
            musicCardY = 550;
        }
        MusicCard(ctx, this.trackInfo, -1050, musicCardY, this.musicCardPhase);

        this.updateUserIcons(ctx, timedelta, alpha);

        ctx.restore();
    }

    checkForNewUsers(timestamp) {
        if (this.lastUserGeneratedTime === undefined) this.lastCheckTime = timestamp;

            const newUsers = [];
            for (let i = 0; i < USERLIST.length; i++) {
                if (this.displayedUserClientIdList.indexOf(USERLIST[i].clientId) === -1) {
                    this.displayedUserClientIdList.push(USERLIST[i].clientId);
                    this.displayedUserObjectList.push(new UserIcon(USERLIST[i].userData, this.displayedUserClientIdList.length));
                    newUsers.push(USERLIST[i].clientId);
                }
            }
            this.lastUserGeneratedTime = timestamp;

        if (RUNSESSION && !this.finalizeScene) {
            this.finalizeScene = true;
            if (DEBUG_MODE) console.log("Finalizing scene: " + this.sceneType);
        }
    }

    updateUserIcons(ctx,timedelta,opacity) {
        const screenWidth = ctx.canvas.width;
        const screenHeight = ctx.canvas.height;
        const xOffset = 450;
        const divHeight = 200;

        ctx.save();
        ctx.translate(-screenWidth/2, -screenHeight/2);
        ctx.translate(xOffset, divHeight/2);

        for (let userIcon of this.displayedUserObjectList) userIcon.update(ctx,timedelta,opacity,this.font);
        
        ctx.restore();
    }

    async update(timestamp, timedelta) {
        const ctx = this.ctx;

        if (!this.trackInfo) {
            const trackResp = await getTrackInfo(this.trackId);
            this.trackInfo = {
                id: this.trackId,
                title: trackResp.name,
                artist: trackResp.artists[0].name,
                albumArt: new Image(),
                duration: trackResp.duration_ms
            };
            this.trackInfo.albumArt.src = trackResp.album.images[0].url;
            if (!this.audioFader) this.audioFader = new AudioFader("SPOTIFY", this.trackId, {fadeTime:5000});
        }

        if (USER_INTERACTION_SET && this.audioFader) {
            if (!this.audioFader.complete && this.canCall_audioFader) {
                this.audioFader.update(timedelta).then(() => this.canCall_audioFader = true);
                this.canCall_audioFader = false;
            }
        }

        if (AUDIO_NOW_PLAYING?.id === this.trackId ) {
            this.ready = true;
        }
        
        if (this.ready) {
            if (this.opacity < 1 && this.fadein) {
                this.opacity += timedelta/900;
                if (this.opacity > 1) this.opacity = 1;
            } else if (this.fadein) this.fadein = false;
            
            if (this.opacity > 0 && this.fadeout) {
                this.opacity -= timedelta/600;
                if (this.opacity < 0) this.opacity = 0;
            }
    
            this.drawScreen(ctx, this.opacity, timedelta);
    
            this.checkForNewUsers(timestamp);
        } else if (!USER_INTERACTION_SET) {
            ctx.save();
            ctx.translate(this.screenWidth/2, this.screenHeight/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        }

        if (this.finalizeScene == true) {
            if (this.endbuffertime <= 0) {
                if (this.fadeout == false) this.fadeout = true;
                if (this.opacity <= 0) this.sceneComplete = true;
            } else this.endbuffertime -= timedelta;
        }
    }
 }

 class UserIcon {
    constructor(userData, position) {
        this.userPos = position;
        this.name = (userData.name.length > 6)?userData.name.slice(0,6)+"...":userData.name;
        this.iconColor = "rgba(255," + Math.floor(255*Math.random()) + "," + Math.floor(255*Math.random());
        this.x = 30 + (this.userPos-1)*170;
        this.tx = this.x;
        this.y = 0;
        this.target_radius = 50;
        this.time = 0;
        this.bouncefactor = 0.75;
    }

    update(ctx,delta,opacity,font) {
        ctx.save();
        ctx.translate(this.x,this.y);

        ctx.fillStyle = this.iconColor + "," + opacity + ")";

        this.time += delta;
        if (this.bouncefactor > 0) {
            this.bouncefactor -= (1/2000) * delta;
            this.bouncefactor = Math.max(0,this.bouncefactor);
        }
        const a = this.bouncefactor * Math.sin(this.time/100 - Math.PI/2) + 1;
        const radius = Math.abs(a*this.target_radius); // Math.abs prevents negatives from being passed into arc function
        const scale = radius/this.target_radius; // Math.abs prevents negatives from being passed into arc function

        ctx.scale(scale,scale);
        ctx.beginPath();
        ctx.arc(0,0,this.target_radius,0,2*Math.PI,false);
        ctx.fill();
        ctx.closePath();

        ctx.fillStyle = "rgba(255, 255, 255, " + opacity + ")";

        ctx.font = "4.5rem " + font;
        let textWidth = ctx.measureText(this.name.charAt(0)).width;
        ctx.fillText(this.name.charAt(0), -textWidth/2, 25);

        ctx.font = "2rem " + font;
        textWidth = ctx.measureText(this.name).width;
        ctx.fillText(this.name, -textWidth/2, 90);

        ctx.restore();
    }
}