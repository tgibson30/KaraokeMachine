import { FONT } from "../../shared/settings.js";

export class Error_Module {
    constructor(params) {
        this.sceneType = "Error_Module";
        this.ctx = params.ctx;
        this.screenWidth = this.ctx.canvas.width;
        this.screenHeight = this.ctx.canvas.height;

        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.endbuffertime = 3000;
        this.ready = true;
        this.errMsg = params.errMsg;
    }

    update(timestamp,timedelta) {
        let ctx = this.ctx;
        
        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/900;
        else if (this.fadein) this.fadein = false;

        this.drawScreen(ctx, this.opacity);

        if (this.opacity >= 1) this.sceneComplete = true;
    }

    drawScreen(ctx, alpha) {
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);

        ctx.save();
        ctx.translate(this.screenWidth/2, this.screenHeight/2);
        
        const errorIconPosX = -600;
        const errorIconPosY = 550;
        const errorHeaderPosX = 0;
        const errorHeaderPosY = -50;
        const errorMessagePosX = errorHeaderPosX;
        const errorMessagePosY = errorHeaderPosY + 100;
        const circlePosX = errorIconPosX;
        const circlePosY = -25;
        const circleRadius = 1000;
        const circleThickness = 150;
        let textWidth;

        // draw error circle
        ctx.fillStyle = " rgba(20, 20, 20, " + alpha + ")"; 
        ctx.beginPath();
        ctx.arc(circlePosX,circlePosY,circleRadius,0,2*Math.PI,false);
        ctx.fill();
        ctx.closePath();

        ctx.fillStyle = "rgba(0, 0, 0)"; 
        ctx.beginPath();
        ctx.arc(circlePosX,circlePosY,circleRadius-circleThickness,0,2*Math.PI,false);
        ctx.fill();
        ctx.closePath();

        ctx.fillStyle = " rgba(20, 20, 20, " + alpha + ")"; 
        ctx.font = "100rem " + this.font;
        textWidth = ctx.measureText("!").width;
        ctx.fillText("!", errorIconPosX - textWidth/2, errorIconPosY);

        // draw error text
        ctx.fillStyle = " rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "5rem " + this.font;
        textWidth = ctx.measureText("The application has encountered an error.").width;
        ctx.fillText("The application has encountered an error.", errorHeaderPosX - textWidth/2, errorHeaderPosY);
        
        ctx.font = "2rem " + this.font;
        textWidth = ctx.measureText("Error: " + this.errMsg).width;
        ctx.fillText("Error: " + this.errMsg, errorMessagePosX - textWidth/2, errorMessagePosY);

        ctx.restore();
    }
}