import config from "../../../../shared/client_config.json" with { type: 'json' };
import { useContext, useEffect, useRef, useState } from "react";
import GlobalVariablesContext from "../../contexts/GlobalVariablesContext";
import ServerContext from "../../contexts/ServerContext";
import { getLyrics, LyricsDrawer } from "../../../../shared/lyricsUtils";

export default function LiveKaraokeLyrics() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    const canvasRef = useRef(null)

    useEffect(() => {
        return () => {
            server.removeTrackPositionUpdateEvent();
        }
    },[]);
    
    let trackTime = undefined;
    let lyricsDrawer = undefined;
    let lasttime, timedelta;
    let reqId;
    let ctx;

    function setup() {
        if (config.dev_mode) console.log("Setting up LiveKaraokeLyrics...");

        const canvas = canvasRef.current;
        ctx = canvas.getContext('2d');
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.width = canvas.offsetWidth * 2;
        canvas.height = canvas.offsetHeight * 2;

        const sceneParams = JSON.parse(server.currentScene.params);
        getLyrics(sceneParams.trackId, server.sessionToken, server.clientId)
        .then((lyrics) => {
            lyricsDrawer = new LyricsDrawer(lyrics, ctx, {fontSize:52, screenBufferSize: 5, globalYPositionOffset:-50});
            reqId = window.requestAnimationFrame(update);
            if (config.dev_mode) console.log("Animation frame initialized. ReqId:",reqId);
        });

        server.setupTrackPositionUpdateEvent((res) => {
            trackTime = res.trackTime;
        })
    }

    async function update(timestamp) {
        if (!lasttime) lasttime = timestamp;
        timedelta = timestamp-lasttime;

        ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);

        lyricsDrawer.draw(trackTime?trackTime:-1, timedelta, 1);

        lasttime = timestamp;
        window.requestAnimationFrame(update);
    }


    useEffect(() => {
        setup();

        return () => {
            cancelAnimationFrame(reqId);
            if (config.dev_mode) console.log("Animation frame cancelled. ReqId:",reqId);
        }
    },[])

    return <div style={{height: '100%'}}>
        <canvas ref={canvasRef} />
    </div>
}