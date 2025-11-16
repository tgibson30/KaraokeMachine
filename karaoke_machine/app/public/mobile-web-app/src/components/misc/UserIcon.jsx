import config from "../../../../shared/client_config.json" with { type: 'json' };
import { useEffect, useRef } from "react";

export default function UserIcon(params) {
    const iconSize = params?.size?params.size:20;
    const name = params.userData.name;
    const iconColor = params.userData?.iconColor?params.userData.iconColor :config.tertiary_color;
    const imageSrc = params.userData.imageSrc;

    const canvasRef = useRef(null)

    const iconStyle = {
        height:iconSize/2,
        width:iconSize/2,
        padding: 0,
        marginLeft: 0,
        marginRight: 0,
        marginTop: 0,
        marginBottom: 0,
        alignSelf:'center',
        ...params.style,
    }

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        canvas.style.width = iconSize + 'px';
        canvas.style.height = iconSize + 'px';
        canvas.width = iconSize * 2;
        canvas.height = iconSize * 2;

        ctx.save();
        ctx.translate(iconSize/2, iconSize/2);

        // draw the ring
        ctx.beginPath();
        ctx.arc(0, 0, (iconSize/2)-3, 0, 2*Math.PI, false);
        ctx.fillStyle = iconColor;
        ctx.closePath();
        ctx.fill();

        if (imageSrc) {
            const userImage = new Image();
            userImage.src = imageSrc;
    
            userImage.onload = function () {
                const imageSize = iconSize*0.8;
                ctx.drawImage(userImage, -imageSize/2, -imageSize/2, imageSize, imageSize);

            }
        } else {
            let userInitials;
            if (name.indexOf(" ") > -1) userInitials = name.charAt(0).toUpperCase() + name.charAt(name.indexOf(" ") + 1).toUpperCase();
            else userInitials = name.charAt(0).toUpperCase();
    
            ctx.fillStyle = 'white';
            const match = /(?<value>\d+\.?\d*)/;
            ctx.font = ctx.font.replace(match, iconSize/2);
            const textMetrics = ctx.measureText(userInitials);
            const textWidth = textMetrics.width;
            const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
            ctx.fillText(userInitials, -textWidth/2, 2+textHeight/4);
            ctx.restore();
        }
    },[])

    return <div style={iconStyle}>
        <canvas ref={canvasRef} />
    </div>
}