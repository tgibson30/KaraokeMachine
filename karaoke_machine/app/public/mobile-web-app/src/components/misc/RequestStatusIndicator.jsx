import config from "../../../../shared/client_config.json" with { type: 'json' };
import { Icon } from "@iconify/react";

export default function RequestStatusIndicator(params) {

    const indicatorStyle = {
        position: 'relative',
        width: params.size,
        height: params.size,
        color: getColor(params.status),
        alignSelf: 'center',
        padding: 0,
        // marginRight: -3,
        // marginLeft: 4,
        right: -88
    }

    function getIndicator(status) {
        switch(status) {
            case 'ready':
                return <Icon icon="material-symbols-light:check-rounded" width={params.size} height={params.size} />
            case 'requested':
                return <Icon icon="material-symbols-light:downloading-rounded" width={params.size} height={params.size} />
            case 'processing':
                return LineMdLoadingTwotoneLoop();
            case  'playing':
                return SvgSpinnersBarsScaleMiddle();
            case 'played':
                return;
            case 'fallback':
                return <Icon icon="material-symbols-light:warning-outline-rounded" width={params.size} height={params.size} />
            case 'failed':
                return <Icon icon="material-symbols-light:error-outline-rounded" width={params.size} height={params.size} />
            default:
                return <></>;
        }
    }

    function getColor(status) {
        let color;
        switch(status) {
            case 'ready':
                color = config.secondary_color;
                break;
            case 'requested':
                color = '#D3D3D3';
                break;
            case 'processing':
                color = '#D3D3D3';
                break;
            case 'playing':
                color = '#D3D3D3';
                break;
            case 'played':
                color = '#D3D3D3';
                break;
            case 'fallback':
                color = '#FED000';
                break;
            case 'failed':
                color = config.tertiary_color;
                break;
            default:
                break;

        }
        return color;
    }

    function LineMdLoadingTwotoneLoop(props) {
        return (<svg xmlns="http://www.w3.org/2000/svg" width={params.size} height={params.size} viewBox="0 0 24 24" {...props}><g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}><path strokeDasharray={16} strokeDashoffset={16} d="M12 3c4.97 0 9 4.03 9 9"><animate fill="freeze" attributeName="stroke-dashoffset" dur="0.3s" values="16;0"></animate><animateTransform attributeName="transform" dur="1.5s" repeatCount="indefinite" type="rotate" values="0 12 12;360 12 12"></animateTransform></path><path strokeDasharray={64} strokeDashoffset={64} strokeOpacity={0.3} d="M12 3c4.97 0 9 4.03 9 9c0 4.97 -4.03 9 -9 9c-4.97 0 -9 -4.03 -9 -9c0 -4.97 4.03 -9 9 -9Z"><animate fill="freeze" attributeName="stroke-dashoffset" dur="1.2s" values="64;0"></animate></path></g></svg>);
    }

    function SvgSpinnersBarsScaleMiddle(props) {
        return (<svg xmlns="http://www.w3.org/2000/svg" width={params.size-5} height={params.size-5} viewBox="0 0 24 24" {...props}><rect width={2.8} height={12} x={1} y={6} fill="currentColor"><animate attributeName="y" begin="svgSpinnersBarsScaleMiddle0.begin+0.4s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="6;1;6"></animate><animate attributeName="height" begin="svgSpinnersBarsScaleMiddle0.begin+0.4s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="12;22;12"></animate></rect><rect width={2.8} height={12} x={5.8} y={6} fill="currentColor"><animate attributeName="y" begin="svgSpinnersBarsScaleMiddle0.begin+0.2s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="6;1;6"></animate><animate attributeName="height" begin="svgSpinnersBarsScaleMiddle0.begin+0.2s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="12;22;12"></animate></rect><rect width={2.8} height={12} x={10.6} y={6} fill="currentColor"><animate id="svgSpinnersBarsScaleMiddle0" attributeName="y" begin="0;svgSpinnersBarsScaleMiddle1.end-0.1s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="6;1;6"></animate><animate attributeName="height" begin="0;svgSpinnersBarsScaleMiddle1.end-0.1s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="12;22;12"></animate></rect><rect width={2.8} height={12} x={15.4} y={6} fill="currentColor"><animate attributeName="y" begin="svgSpinnersBarsScaleMiddle0.begin+0.2s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="6;1;6"></animate><animate attributeName="height" begin="svgSpinnersBarsScaleMiddle0.begin+0.2s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="12;22;12"></animate></rect><rect width={2.8} height={12} x={20.2} y={6} fill="currentColor"><animate id="svgSpinnersBarsScaleMiddle1" attributeName="y" begin="svgSpinnersBarsScaleMiddle0.begin+0.4s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="6;1;6"></animate><animate attributeName="height" begin="svgSpinnersBarsScaleMiddle0.begin+0.4s" calcMode="spline" dur="0.6s" keySplines=".14,.73,.34,1;.65,.26,.82,.45" values="12;22;12"></animate></rect></svg>);
    }

    return <div style={indicatorStyle} onClick={params?.onClick}>
       {getIndicator(params.status)}
    </div>
}