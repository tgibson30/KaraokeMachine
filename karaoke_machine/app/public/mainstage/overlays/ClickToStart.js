import { FONT } from "../../shared/settings.js";

export function ClickToStart_Overlay(ctx, alpha) {
    ctx.save();
    const screenWidth = ctx.canvas.width;
    const screenHeight = ctx.canvas.height;
    const overlayAlpha = alpha*0.90;

    ctx.fillStyle = 'rgba(16, 2, 26,' + overlayAlpha + ')';
    ctx.fillRect(-screenWidth/2, -screenHeight/2, screenWidth, screenHeight);

    ctx.font = "8rem " + FONT;
    //ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";

    const text = "Click to Play";
    const textWidth = ctx.measureText(text).width;
    const gradient = ctx.createLinearGradient(-textWidth/2, 0, (-textWidth/2)+textWidth, 0);
    gradient.addColorStop(0, "#E40078");
    gradient.addColorStop(1, "#00F0FF");
    ctx.fillStyle = gradient;

    ctx.fillText(text, -textWidth/2, 0);

    ctx.restore();
}