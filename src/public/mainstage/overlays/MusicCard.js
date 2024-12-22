import { FONT } from "../../shared/settings.js";

// required trackInfo proerties: title, artist, albumArt (Image object)
export function MusicCard(ctx, trackInfo, x, y, alpha) {
    const xInteralOffset = 5;
    const font = FONT;
    const imageSize = 140;
    const minRectSize = 600;
    const textWidth = Math.max(ctx.measureText(trackInfo.title).width/2, ctx.measureText(trackInfo.artist).width/2);
    const rectWidth = Math.max(textWidth + imageSize + 180, minRectSize);

    ctx.save();
    ctx.translate(x,y);

    ctx.beginPath();
    ctx.roundRect(0, 0, rectWidth, 180, 30);
    ctx.fillStyle = "rgba(50, 50, 50, " + alpha + ")";
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(18 + xInteralOffset, 18, imageSize, imageSize, 20);
    ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.drawImage(trackInfo.albumArt, 18 + xInteralOffset, 18, imageSize, imageSize);
    ctx.restore();

    ctx.font = "2.5rem " + font;
    ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
    ctx.fillText(trackInfo.title, 190 + xInteralOffset, 80);
    ctx.font = "2rem " + font;
    ctx.fillText(trackInfo.artist, 190 + xInteralOffset, 125);

    ctx.restore();
}