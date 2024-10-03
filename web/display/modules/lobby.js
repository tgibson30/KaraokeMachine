import { DEBUG_MODE, FONT, URL, AUTO_GENERATE_TEST_USERS, MAX_TEST_USERS } from "../../../config.js";
import { QRCode } from "../utilites/qrcode.js";

const users = [];

// based on the status of the application
export class Lobby_Module {
    constructor( context, serverRequestHandler ) {
        this.moduleType = "Lobby_Module";
        this.serverRequestHandler = serverRequestHandler;

        const sessionCode = serverRequestHandler.getSessionToken();
        const qrcodepayload = URL + "/" + sessionCode;
        if (DEBUG_MODE) console.log("Lobby key: " + sessionCode + " QR Code Payload: " + qrcodepayload);
        
        this.context = context;
        this.screenWidth = context.canvas.width;
        this.screenHeight = context.canvas.height;
        this.QRCodePositionX = this.screenWidth/2 + 190;
        this.QRCodePositionY = this.screenHeight/2 - 180;
        this.QRCodeSize = 600;

        this.QRCode = new QRCode(this.context,
        {text: qrcodepayload,
        x: this.QRCodePositionX,
        y: this.QRCodePositionY,
        width: this.QRCodeSize,
        height: this.QRCodeSize,
        colorDark : "#000000",
        colorLight : "#FFFFFF",
        });

        this.users = users;
        this.sessionCode = sessionCode;
        this.finalizeModule = false;
        this.moduleComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.lastUserGeneratedTime;
        this.endbuffertime = 3000;
    }

    update(timestamp,timedelta) {
        let ctx = this.context;
        
        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/900;
        else if (this.fadein) this.fadein = false;
        if (this.opacity > 0 && this.fadeout) this.opacity -= timedelta/600;
        this.drawScreen(ctx, this.opacity);

        this.checkForNewUsers(timestamp);
        this.updateUserIcons(ctx,timedelta,this.opacity);

        if (this.finalizeModule == true) {
            if (this.endbuffertime <= 0) {
                if (this.fadeout == false) this.fadeout = true;
                if (this.opacity <= 0) this.moduleComplete = true;
            } else this.endbuffertime -= timedelta;
        }
    }

    drawScreen(ctx, alpha) {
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
        ctx.fillText(URL, -1000, -210 + yOffset);

        ctx.font = "4.5rem " + this.font;
        ctx.fillText("and enter the code below", -1000, -80 + yOffset);
        
        ctx.font = "8rem " + this.font;
        const textWidth = ctx.measureText(this.sessionCode).width;
        ctx.fillText(this.sessionCode, -550 - textWidth/2, 180 + yOffset);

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
        const joinBannerOpacity = 0.25 * alpha;
        ctx.save();
        ctx.translate(-this.screenWidth/2, -this.screenHeight/2); // undo the original transformation really quick
        ctx.translate(divWidth/2 + xOffset, divHeight/2 + 0);
        ctx.fillStyle = "rgba(155, 155, 155, " + joinBannerOpacity + ")"; 
        ctx.fillRect(-divWidth/2,-divHeight/2,divWidth,divHeight);

        ctx.font = "4.5rem " + this.font;
        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.fillText("Joined |", -divWidth/2 + 100, 20);

        ctx.restore();
        ctx.restore();
    }

    // TODO: For now this function will just randomly generate users to simulate users logging into
    // the application. Come later and implement an actual api to check for new users on the server
    checkForNewUsers(timestamp) {

        if (this.lastUserGeneratedTime === undefined) {
            this.lastUserGeneratedTime = timestamp;
            return;
        }

        if (((timestamp - this.lastUserGeneratedTime) > 2000) && (users.length < MAX_TEST_USERS)) {
            let user = new User();

            if (AUTO_GENERATE_TEST_USERS && DEBUG_MODE) console.log("User auto generated: " + user.username);
        
            if(users.length >= MAX_TEST_USERS) {
                this.finalizeModule = true;
                if (DEBUG_MODE) console.log("Finalizing module: " + this.moduleType);
            }
            this.lastUserGeneratedTime = timestamp;
        }
    }

    updateUserIcons(ctx,timedelta,opacity) {
        const xOffset = 450;
        const divHeight = 200;

        ctx.save();
        ctx.translate(xOffset, divHeight/2);

        for (let user of users) user.update(ctx,timedelta,opacity,this.font);
        
        ctx.restore();
    }
 }

 class User {
    constructor( ) {
        const userid = users.length + 1;
        const username = "User " + userid;
        
        this.userid = userid;
        this.username = username;
        this.iconColor = "rgba(" + Math.floor(255*Math.random()) + "," + Math.floor(255*Math.random()) + "," + Math.floor(255*Math.random());
        this.x = (userid-1)*150;
        this.tx = this.x;
        this.y = 0;
        this.target_radius = 50;
        this.time = 0;
        this.bouncefactor = 0.75;

        users.push(this);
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
        ctx.fillText(this.userid, -20, 22);

        ctx.restore();
    }
}