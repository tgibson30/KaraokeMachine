import { DEBUG_MODE, FONT, BASE_URL, DEFAULT_VOLUME } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { QRCode } from "../utilites/qrcode.js";

// based on the status of the application
export class Lobby_Module {
    constructor(params) {
        this.moduleType = "Lobby_Module";

        const sessionToken = params.sessionToken;
        const qrcodepayload = BASE_URL + "/qrcode/sessionToken/" + sessionToken;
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
        this.finalizeModule = false;
        this.moduleComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.lastCheckTime;
        this.endbuffertime = 3000;
        
        AUDIO_PLAYER = new Audio(`${BASE_URL}/tracks?id=${AUDIO_NOW_PLAYING.trackId}`);
        this.trackFadeInTime = 3000;
        AUDIO_PLAYER.volume = 0;
        this.canPlayTrack = false;
        AUDIO_PLAYER.addEventListener("canplaythrough", () => this.canPlayTrack = true);
        this.canAutoStart = true;

        this.trackTitle = AUDIO_NOW_PLAYING.title;
        this.trackAuthor = AUDIO_NOW_PLAYING.author;
        this.trackAlbumArt = new Image();
        this.trackAlbumArt.src = AUDIO_NOW_PLAYING.albumArtURL;
        this.musicCardPhase = 0;
        this.easeInFunc = (t) => 1 - (1 - t) * (1 - t);
    }

    drawScreen(ctx, alpha, timedelta) {
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);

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

        const yOffset = 0;

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4.5rem " + this.font;
        ctx.fillText("Join at ", -1000, -300 + yOffset);

        ctx.font = "3rem " + this.font;
        ctx.fillText(BASE_URL, -1000, -210 + yOffset);

        ctx.font = "4.5rem " + this.font;
        ctx.fillText("and enter the code below", -1000, -80 + yOffset);
        
        ctx.font = "8rem " + this.font;
        const textWidth = ctx.measureText(this.sessionToken).width;
        ctx.fillText(this.sessionToken, -550 - textWidth/2, 180 + yOffset);

        ctx.font = "4.5rem " + this.font;
        ctx.fillText("Scan the code below", 150, -300 + yOffset);

        let startpos = this.screenHeight/4;
        let divlength = 2.5 * this.screenHeight/4;
        ctx.fillRect(-2,-startpos + yOffset,4,divlength);
        
        ctx.fillStyle = "black";
        ctx.fillRect(-50,0 + yOffset,100,100);
        
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4.5rem " + this.font;
        ctx.fillText("OR", -50, 75 + yOffset);

        const xOffset = 0;
        const divWidth = this.screenWidth - xOffset
        const divHeight = 200;
        ctx.save();
        ctx.translate(-this.screenWidth/2, -this.screenHeight/2); // undo the original transformation really quick
        ctx.translate(divWidth/2 + xOffset, divHeight/2 + 0);
        const gradient = ctx.createLinearGradient(0, -divHeight, 0, divHeight);

        gradient.addColorStop(0, "rgb(255,140,0)");
        gradient.addColorStop(0.55*alpha, "black");
        ctx.fillStyle = gradient;
        ctx.fillRect(-divWidth/2,-divHeight/2,divWidth,divHeight);

        ctx.font = "4.5rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.fillText("Joined |", -divWidth/2 + 100, 20);
        ctx.restore();

        if (alpha >= 1) { 
            if (this.musicCardPhase < 1) this.musicCardPhase += timedelta*(1/1000);
            const u = this.easeInFunc(this.musicCardPhase);
            const musicCardY = (-450 * u + 1000);
            this.drawMusicCard(ctx, -1050, musicCardY, this.musicCardPhase);
        }

        this.updateUserIcons(ctx, timedelta, alpha);

        if (!USER_INTERACTION_SET) ClickToStart_Overlay(ctx, alpha);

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

        if (RUNSESSION && !this.finalizeModule) {
            this.finalizeModule = true;
            if (DEBUG_MODE) console.log("Finalizing module: " + this.moduleType);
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

    drawMusicCard(ctx, x, y, alpha) {
        const imageSize = 140;
        const minRectSize = 600;
        const textWidth = Math.max(ctx.measureText(this.trackTitle).width/2, ctx.measureText(this.trackAuthor).width/2);
        const rectWidth = Math.max(textWidth + imageSize + 180, minRectSize);

        ctx.save();
        ctx.translate(x,y);

        ctx.beginPath();
        ctx.roundRect(0, 0, rectWidth, 180, 20);
        ctx.fillStyle = "rgba(50, 50, 50, " + alpha + ")";
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(18, 18, imageSize, imageSize, 20);
        //ctx.clip();
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.trackAlbumArt, 18, 18, imageSize, imageSize);
        ctx.restore();

        ctx.font = "2.5rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
        ctx.fillText(this.trackTitle, 190, 80);
        ctx.font = "1.75rem " + this.font;
        ctx.fillText(this.trackAuthor, 190, 125);

        ctx.restore();
    }

    update(timestamp, timedelta) {
        const ctx = this.ctx;

        if ( USER_INTERACTION_SET && AUDIO_PLAYER.paused && this.canAutoStart ) {
            AUDIO_PLAYER.play();
            this.canAutoStart = false;
        } else if (this.canPlayTrack && AUDIO_PLAYER.volume < .5) {
            AUDIO_PLAYER.volume = Math.min(DEFAULT_VOLUME, AUDIO_PLAYER.volume+(1/this.trackFadeInTime)*timedelta);
        }
        
        if (AUDIO_PLAYER.currentTime >= AUDIO_PLAYER.duration) {
            AUDIO_PLAYER.currentTime = 0;
            AUDIO_PLAYER.play();
        }
        
        if (this.opacity < 1 && this.fadein) {
            this.opacity += timedelta/900;
            if (this.opacity > 1) this.opacity = 1;
        } else if (this.fadein) this.fadein = false;
        
        if (this.opacity > 0 && this.fadeout) {
            //AUDIO_PLAYER.volume = Math.max(0,AUDIO_PLAYER.volume-(1/600)*timedelta);
            this.opacity -= timedelta/600;
            if (this.opacity < 0) this.opacity = 0;
        }

        this.drawScreen(ctx, this.opacity, timedelta);

        this.checkForNewUsers(timestamp);

        if (this.finalizeModule == true) {
            if (this.endbuffertime <= 0) {
                if (this.fadeout == false) this.fadeout = true;
                if (this.opacity <= 0) this.moduleComplete = true;
            } else this.endbuffertime -= timedelta;
        }
    }
 }

 class UserIcon {
    constructor(userData, position) {
        this.userPos = position;
        this.name = (userData.name.length > 6)?userData.name.slice(0,6)+"...":userData.name;
        this.iconColor = "rgba(" + Math.floor(255*Math.random()) + "," + Math.floor(255*Math.random()) + "," + Math.floor(255*Math.random());
        this.x = (this.userPos-1)*150;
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