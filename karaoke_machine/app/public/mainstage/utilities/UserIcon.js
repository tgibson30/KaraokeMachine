import config from "../../../shared/client_config.json" with { type: 'json' };
import { easeInOutBack } from "./animationFunctions.js";

//TODO: Update lobby to use this class

export class UserIcon {
    constructor(ctx, userData, font, size, params) {
        this.ctx = ctx;
        this.font = font;
        this.posx = params?.posx?params.posx:0; 
        this.posy = params?.posy?params.posy:0; 
        this.size = size;
        this.name = (userData.name.length > 6)?userData.name.slice(0,6)+"...":userData.name;
        this.initials = userData.name.indexOf(" ") > -1?userData.name.charAt(0).toUpperCase() + userData.name.charAt(userData.name.indexOf(" ") + 1).toUpperCase():userData.name.charAt(0).toUpperCase();
        this.image = undefined;
        this.iconColor = userData.iconColor;
        this.ringColor = userData.iconColor;
        this.showName = (params?.showName===true || params?.showName===false)?params.showName:false;
        this.phase = 0;
        this.animationTime = params?.animationTime?params.animationTime:2000

        if (userData.imageSrc) {
            this.image = new Image();
            this.image.src = userData.imageSrc;
        }
    }

    // update(timedelta) {
    //     if (this.phase < 1) this.phase += timedelta/this.animationTime;
    //     this.drawIcon();
    // }

    drawIcon(phase) {
        const ctx = this.ctx;
        let textMetrics, textWidth, textHeight;

        const scale = easeInOutBack(phase);

        ctx.save();
        ctx.translate(this.posx,this.posy);
        ctx.scale(scale,scale);

        ctx.fillStyle = this.ringColor;
        ctx.beginPath();
        ctx.arc(0,0,this.size+3, 0, 2*Math.PI, false);
        ctx.fill();
        ctx.closePath();

        ctx.fillStyle = this.iconColor;
        ctx.beginPath();
        ctx.arc(0,0,this.size, 0, 2*Math.PI, false);
        ctx.fill();
        ctx.closePath();

        if (this.image) {
            const imageSize = this.size*1.9;
            ctx.drawImage(this.image, -imageSize/2, -imageSize/2, imageSize, imageSize);
        } else {
            ctx.fillStyle = "#FFFFFF";
            ctx.font = (3.5*this.size/35)+"rem " + this.font;
            textMetrics = ctx.measureText(this.initials);
            textWidth = textMetrics.width;
            textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
            if (this.initials.length > 1) {
                ctx.font = (0.8*3.5*this.size/35)+"rem " + this.font;
                ctx.fillText(this.initials, -0.8*textWidth/2, 0.8*textHeight/3);
            } else {
                ctx.fillText(this.initials, -textWidth/2, textHeight/3);
            }
        }

        if (this.showName) {
            ctx.fillStyle = "#FFFFFF";
            ctx.font = "2rem " + this.font;
            textMetrics = ctx.measureText(this.name);
            textWidth = textMetrics.width;
            textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
            ctx.fillText(this.name, -textWidth/2, this.size + 35);
        }

        ctx.restore();
    }
}

export function generateUserIcons(ctx, userList, size, font) {
    const icons = [];
    for (let user of userList) {
        const icon = {
            clientId: user.clientId,
            iconObj: new UserIcon(ctx, user.userData, font, size, {showName: false})
        }
        icons.push(icon);
    }
    return icons;
}