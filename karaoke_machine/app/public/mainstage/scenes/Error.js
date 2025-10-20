import { FONT, BACKGROUND_COLOR } from "../../shared/settings.js";

export class Error_Module {
    constructor(params) {
        this.sceneType = "Error";
        this.ctx = params.ctx;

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

    async update(timestamp,timedelta) {
        let ctx = this.ctx;
        
        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/900;
        else if (this.fadein) this.fadein = false;

        this.drawScreen(ctx, this.opacity);

        //if (this.opacity >= 1) this.sceneComplete = true;
    }

    drawScreen(ctx, alpha) {
        ctx.clearRect(0,0,this.ctx.canvas.width,this.ctx.canvas.height);

        ctx.save();
        ctx.translate(this.ctx.canvas.width/2, this.ctx.canvas.height/2);
        
        const errorIconPosX = 0;
        const errorIconPosY = -240;
        const errorHeaderPosX = 0;
        const errorHeaderPosY = -50;
        const errorMessagePosX = errorHeaderPosX;
        const errorMessagePosY = errorHeaderPosY + 100;
        const circlePosX = errorIconPosX;
        const circlePosY = -300;
        const circleRadius = 100;
        const circleThickness = 20;
        let textWidth;

        // draw error circle
        ctx.fillStyle = " rgba(255, 255, 255, " + alpha + ")"; 
        ctx.beginPath();
        ctx.arc(circlePosX,circlePosY,circleRadius,0,2*Math.PI,false);
        ctx.fill();
        ctx.closePath();

        ctx.fillStyle = BACKGROUND_COLOR; 
        ctx.beginPath();
        ctx.arc(circlePosX,circlePosY,circleRadius-circleThickness,0,2*Math.PI,false);
        ctx.fill();
        ctx.closePath();

        const dot1 = {x: -600, y: 0, r: 1000};
        const gradient1 = ctx.createRadialGradient(dot1.x, dot1.y, 25, dot1.x, dot1.y, dot1.r);
        gradient1.addColorStop(0, "rgba(255, 38, 0, 0.6)");
        gradient1.addColorStop(1, BACKGROUND_COLOR);
        ctx.beginPath();
        ctx.arc(dot1.x, dot1.y,dot1.r,0,2*Math.PI);
        ctx.fillStyle = gradient1;
        ctx.fill();

        ctx.fillStyle = " rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "10rem " + this.font;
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