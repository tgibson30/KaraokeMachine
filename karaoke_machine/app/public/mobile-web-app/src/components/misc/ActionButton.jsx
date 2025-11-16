import config from "../../../../shared/client_config.json" with { type: 'json' };
import { useEffect, useRef } from "react";
import { Icon } from "@iconify/react";

export default function ActionButton(params) {
    const buttonSize = params?.size?params.size:100;
    const buttonColor = params?.buttonColor?params.buttonColor:config.secondary_color;
    const iconColor = params?.iconColor?params.iconColor:config.primary_color;
    const iconSize = params?.iconSize?params.iconSize:buttonSize;
    const action = params?.action?params.action:() => {};
    const buttonRing = (params?.buttonRing === true || params?.buttonRing === false)?params.buttonRing:false;

    const canvasRef = useRef(null);

    const containerStyle = {
        height:buttonRing?buttonSize*1.2:buttonSize,
        width:buttonRing?buttonSize*1.2:buttonSize,
        ...params.style,
    }

    const iconStyle = {
        position: params?.style?.position?params.style.position:'absolute',
        left: params?.style?.iconPostion?.left?params.style.iconPostion.left:'50%',
        right: params?.style?.iconPostion?.right?params.style.iconPostion.right: '50%',
        top: params?.style?.iconPostion?.top?params.style.iconPostion.top:'50%',
        bottom: params?.style?.iconPostion?.bottom?params.style.iconPostion.bottom:'50%',
        transform: params?.style?.iconPostion?.transform?params.style.iconPostion.transform:'translate(-50%, -50%)',
        color: iconColor
    }

    // const iconStyle = {
    //     position: 'relative',
    //     top: ,
    //     color: iconColor
    // }

    useEffect(() => {
        const canvasSize = buttonRing?buttonSize*1.2:buttonSize;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        canvas.style.width = canvasSize + 'px';
        canvas.style.height = canvasSize + 'px';
        canvas.width = canvasSize * 2;
        canvas.height = canvasSize * 2;

        ctx.save();
        ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2);
        ctx.fillStyle = buttonColor;

        if (buttonRing) {
            ctx.beginPath();
            ctx.arc(0, 0, buttonSize*1.2, 0, 2*Math.PI, false);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.arc(0, 0, buttonSize*1.1, 0, 2*Math.PI, false);
            ctx.closePath();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
        }

        ctx.beginPath();
        ctx.arc(0, 0, buttonSize, 0, 2*Math.PI, false);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    },[])

    return <div style={containerStyle} onClick={action}>
        <canvas style={{alignSelf: 'center'}} ref={canvasRef} />
        {params?.icon?<Icon style={iconStyle} icon={params.icon} width={iconSize} height={iconSize} />:<Icon style={iconStyle} icon="uil:exclamation" width={iconSize} height={iconSize} />}
    </div>
}