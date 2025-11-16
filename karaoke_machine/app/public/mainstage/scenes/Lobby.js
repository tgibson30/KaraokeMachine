import config from "../../shared/client_config.json" with { type: 'json' };
import { DEBUG_MODE, FONT, BACKGROUND_COLOR } from "../../shared/settings.js";
import { saveSessionVariables } from "../../shared/sessionVariableUtils.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { MusicCard } from "../overlays/MusicCard.js";
import { QRCode } from "../utilities/qrcode.js";
import { getTrackInfo } from "../utilities/SpotifyPlayer.js";

// based on the status of the application
export class Lobby_Module {
    constructor(params) {
        this.sceneType = "Lobby";
        RUNSESSION = false;
        saveSessionVariables({RUNSESSION: RUNSESSION});

        this.ctx = params.ctx;
        this.appURLBase = document.location.origin+'/karaokemachine';
        this.sessionToken = params.sessionToken;
        this.displayedUserClientIdList = [];
        this.displayedUserObjectList = [];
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
        this.musicCardPhase = 0;
        this.easeInFunc = (t) => 1 - (1 - t) * (1 - t);
        this.easeOutFunc = (t) => 1 - (1 - t) * (1 - t);//t * t * t;

        this.QRCodeSize = 600;
        this.qrcodepayload = this.appURLBase + "/qrcode/sessionToken/" + this.sessionToken;
        if (DEBUG_MODE) console.log(`Lobby key: ${this.sessionToken}, QR Code Payload: ${this.qrcodepayload}`);
        this.setupQRCode();
        window.addEventListener("resize", () => this.setupQRCode());
    }

    setupQRCode() {
        this.QRCode = new QRCode(this.ctx,
        {
            text: this.qrcodepayload,
            x: this.ctx.canvas.width/2 + 190,
            y: this.ctx.canvas.height/2 - 180,
            width: this.QRCodeSize,
            height: this.QRCodeSize,
            colorDark : BACKGROUND_COLOR,
            colorLight : "#FFFFFF"
        });
    }

    drawScreen(alpha, timedelta) {
        const ctx = this.ctx;
        
        const screenWidth = ctx.canvas.width;
        const screenHeight = ctx.canvas.height;

        ctx.clearRect(0,0,screenWidth,screenHeight);

        this.drawBackgroundElements(alpha);

        const yOffset = 0;
        let text;
        let textMetrics;
        let textHeight;
        let textWidth;

        text = "Joined ";
        textMetrics = ctx.measureText(text);
        textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        textWidth = textMetrics.width;

        ctx.font = "4.5rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.fillText(text, 70, textHeight + 50);
        ctx.fillRect(textWidth + 90, 50, 4, 125);

        if (alpha >= 1 && this.musicCardPhase < 1 && !this.finalizeScene) { 
            this.musicCardPhase = Math.min(this.musicCardPhase + timedelta*(1/1000), 1);
        } else if (this.finalizeScene && this.musicCardPhase > 0) {
            this.musicCardPhase = Math.max(this.musicCardPhase - timedelta*(1/1000), 0);
        }
        const u = this.easeInFunc(this.musicCardPhase);
        const musicCardY = u * (screenHeight - 225) + (1-u) * (screenHeight + 500);
        MusicCard(ctx, this.trackInfo, 50, musicCardY, this.musicCardPhase);

        // draw the QR code
        this.QRCode.draw();
        ctx.save();
        const qralpha = 1-alpha;
        ctx.fillStyle = "rgba(0, 0, 0, " + qralpha + ")"; 
        ctx.fillRect(this.QRCodePositionX-5, this.QRCodePositionY-5,this.QRCodeSize+10,this.QRCodeSize+10);
        ctx.restore();

        // draw the rest of the join screen
        ctx.save();
        ctx.translate(screenWidth/2, screenHeight/2);

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4.5rem " + this.font;
        ctx.fillText("Join at ", -1000, -300 + yOffset);

        ctx.font = "3rem " + this.font;
        textWidth = ctx.measureText(this.appURLBase).width;
        const scaleFactor = Math.min(950/textWidth, 1);
        ctx.font = (3*scaleFactor) + "rem " + this.font;
        ctx.fillText(this.appURLBase, -1000, -200 + yOffset);

        ctx.font = "4.5rem " + this.font;
        ctx.fillText("and enter the code below", -1000, -80 + yOffset);
        
        ctx.font = "8rem " + this.font;
        textWidth = ctx.measureText(this.sessionToken).width;
        ctx.fillText(this.sessionToken, -550 - textWidth/2, 180 + yOffset);

        ctx.font = "4.5rem " + this.font;
        ctx.fillText("Scan the code below", 150, -300 + yOffset);
        
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4.5rem " + this.font;

        text = "OR";
        textMetrics = ctx.measureText(text);
        textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        textWidth = textMetrics.width;
        ctx.fillText(text, -textWidth/2, 75 + yOffset);
        ctx.fillRect(-2, -(screenHeight/4) + yOffset, 4, screenHeight/4);
        ctx.fillRect(-2, textHeight + yOffset + 20, 4, screenHeight/4);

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
        const xOffset = 400;
        const divHeight = 200;

        ctx.save();
        ctx.translate(-screenWidth/2, -screenHeight/2);
        ctx.translate(xOffset, divHeight/2);

        for (let userIcon of this.displayedUserObjectList) userIcon.update(ctx,timedelta,opacity,this.font);
        
        ctx.restore();
    }

    drawBackgroundElements(alpha) {
        const ctx = this.ctx;
        ctx.save();

        ctx.globalAlpha = alpha;

        const dot1 = {x: ctx.canvas.width, y: ctx.canvas.height/2, r: ctx.canvas.height*0.8};

        const gradient1 = ctx.createRadialGradient(dot1.x, dot1.y, 25, dot1.x, dot1.y, dot1.r);
        gradient1.addColorStop(0, "rgba(255, 165, 0, 0.5)");
        gradient1.addColorStop(1, BACKGROUND_COLOR);

        ctx.beginPath();
        ctx.arc(dot1.x, dot1.y,dot1.r,0,2*Math.PI);
        ctx.fillStyle = gradient1;
        ctx.fill();

        const dot2 = {x: 150, y: -150, r: ctx.canvas.height*0.5};

        const gradient2 = ctx.createRadialGradient(dot2.x, dot2.y, 25, dot2.x, dot2.y, dot2.r);
        gradient2.addColorStop(0, "rgba(255, 0, 247, 0.5)");
        gradient2.addColorStop(1, BACKGROUND_COLOR);

        ctx.beginPath();
        ctx.arc(dot2.x, dot2.y,dot2.r,0,2*Math.PI);
        ctx.fillStyle = gradient2;
        ctx.fill();

        ctx.restore();
    }

    async update(timestamp, timedelta) {
        const ctx = this.ctx;
        const screenWidth = this.ctx.canvas.width;
        const screenHeight = this.ctx.canvas.height;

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
            AUDIO_MANAGER.setTrack(this.trackId,"WEB_PLAYER",{fadeTime:6000});
        }

        if (AUDIO_MANAGER.ready) this.ready = true;
        
        if (this.ready) {
            if (this.opacity < 1 && this.fadein) {
                this.opacity += timedelta/900;
                if (this.opacity > 1) this.opacity = 1;
            } else if (this.fadein) this.fadein = false;
            
            if (this.opacity > 0 && this.fadeout) {
                this.opacity -= timedelta/600;
                if (this.opacity < 0) this.opacity = 0;
            }
    
            this.drawScreen(this.opacity, timedelta);
    
            this.checkForNewUsers(timestamp);
        } else if (!USER_INTERACTION_SET) {
            ctx.save();
            ctx.translate(screenWidth/2, screenHeight/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        }

        if (this.finalizeScene == true) {
            if (this.endbuffertime <= 0) {
                if (this.fadeout == false) this.fadeout = true;
                if (this.opacity <= 0) {
                    window.removeEventListener("resize", this.setupQRCode);
                    this.sceneComplete = true;
                }
            } else this.endbuffertime -= timedelta;
        }
    }
 }

 class UserIcon {
    constructor(userData, position) {
        this.userPos = position;
        this.name = (userData.name.length > 6)?userData.name.slice(0,6)+"...":userData.name;
        this.initials = userData.name.indexOf(" ") > -1?userData.name.charAt(0).toUpperCase() + userData.name.charAt(userData.name.indexOf(" ") + 1).toUpperCase():userData.name.charAt(0).toUpperCase();
        this.iconColor = userData.iconColor;
        this.ringColor = userData.iconColor;
        this.image = undefined;
        this.x = 30 + (this.userPos-1)*170;
        this.tx = this.x;
        this.y = 0;
        this.target_radius = 50;
        this.time = 0;
        this.bouncefactor = 0.75;

        if (userData.imageSrc) {
            this.image = new Image();
            this.image.src = userData.imageSrc;
        }
    }

    update(ctx,delta,opacity,font) {
        ctx.save();
        ctx.translate(this.x,this.y);
        ctx.globalAlpha = opacity;

        this.time += delta;
        if (this.bouncefactor > 0) {
            this.bouncefactor -= (1/2000) * delta;
            this.bouncefactor = Math.max(0,this.bouncefactor);
        }
        const a = this.bouncefactor * Math.sin(this.time/100 - Math.PI/2) + 1;
        const radius = Math.abs(a*this.target_radius); // Math.abs prevents negatives from being passed into arc function
        const scale = radius/this.target_radius; // Math.abs prevents negatives from being passed into arc function

        ctx.scale(scale,scale);

        ctx.fillStyle = this.ringColor;
        ctx.beginPath();
        ctx.arc(0,0,this.target_radius+3, 0, 2*Math.PI, false);
        ctx.fill();
        ctx.closePath();
        
        let textWidth;

        if (this.image) {
            const imageSize = this.target_radius*1.9;
            ctx.drawImage(this.image, -imageSize/2, -imageSize/2, imageSize, imageSize);
        } else { 
            ctx.fillStyle = this.iconColor;
            ctx.beginPath();
            ctx.arc(0,0,this.target_radius, 0, 2*Math.PI, false);
            ctx.fill();
            ctx.closePath();

            ctx.fillStyle = "#FFFFFF";
            ctx.font = "3.5rem " + font;
            textWidth = ctx.measureText(this.initials).width;
            ctx.fillText(this.initials, -textWidth/2, 20);
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "2rem " + font;
        textWidth = ctx.measureText(this.name).width;
        ctx.fillText(this.name, -textWidth/2, 90);

        ctx.restore();
    }
}