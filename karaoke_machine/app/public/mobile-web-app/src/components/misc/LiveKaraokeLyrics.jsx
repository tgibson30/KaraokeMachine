import { useCallback, useContext, useEffect, useRef, useState } from "react";
import GlobalVariablesContext from "../../contexts/GlobalVariablesContext";
import ServerContext from "../../contexts/ServerContext";
import { findActiveLyricNum, getLyrics } from "../../../../shared/lyricsUtils";
import ActionButton from "./ActionButton";

export default function LiveKaraokeLyrics() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [lyrics, setLyrics] = useState();
    const [activeLyricIndex, setActiveLyricIndex] = useState(-1);
    const [autoScrollActive, setAutoScrollActive] = useState(true);

    const currScrollY = useRef(window.scrollY);
    const checkScrollInterval = useRef(undefined);
    const listenForScrollEvents = useRef(true);

    useEffect(() => {
        const sceneParams = JSON.parse(server.currentScene.params);
        getLyrics(sceneParams.trackId, server.sessionToken, server.clientId)
        .then((lyrics) => {
            setLyrics(lyrics);

            server.setupTrackPositionUpdateEvent((res) => {
                if (res.trackTime > -1) {
                    const index = findActiveLyricNum(lyrics, res.trackTime);
                    setActiveLyricIndex(index);
                }
            });
            if (config.dev_mode) console.log("PlayingTrackPosition listener set!")
        });

        window.addEventListener("scroll", handleScroll);
      
        // we no longer need to listen for the track time update event if component is unmounted
        // so remove the listener on component unmount
        return () => {
            server.removeTrackPositionUpdateEvent();
            if (config.dev_mode) console.log("PlayingTrackPosition listener removed.");
            window.removeEventListener("scroll", handleScroll);
            if (checkScrollInterval.current) clearInterval(checkScrollInterval.current);
        }
    },[]);

    useEffect(() => {
        if (autoScrollActive) scrollToLyric(activeLyricIndex);
    },[activeLyricIndex]);

    function handleScroll() {
        if (listenForScrollEvents.current) {
            //if (config.dev_mode) console.log("User-initialted scroll detected. Autoscroll deactivated.");
            setAutoScrollActive(false);
        }
    }

    function handleButtonPress() {
        setAutoScrollActive(true);
        if (config.dev_mode) console.log("Autoscroll re-activated!");
        scrollToLyric(Math.max(activeLyricIndex, 0));
    }

    function scrollToLyric(index) {
        const lyricElement = document.getElementById('lyric-'+index);
        if (lyricElement) {
            listenForScrollEvents.current = false;
            lyricElement.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });
            currScrollY.current = window.scrollY;

            // set up detection for the autoscrolling event, so we know when scrollIntoView is finished
            // that way we can separate user scroll events from autoscroll events
            if (checkScrollInterval.current) clearInterval(checkScrollInterval.current); // if the last check interval has not cleared itself yet somehow clear it
            checkScrollInterval.current = setInterval(() => {
                if (currScrollY.current === window.scrollY) {
                    clearInterval(checkScrollInterval.current);
                    listenForScrollEvents.current = true;
                }
                currScrollY.current = window.scrollY;
            }, 50);
        }
    }

    const activeTextStyle = {
        fontSize: 28,
        color: 'white',
        fontWeight: 120
    }

    const inavtiveTextStyle = {
        fontSize: 28,
        color: 'grey',
        fontWeight: 120
    }
    
    const buttonStyle = {
        position: 'fixed',
        bottom: 80,
        right: 20,
        iconPostion: {top: '87.5%',  bottom: '12.5%', left: '90.25%', right: '9.75%'}
    }

    return <>
        <div style={{height:'46vh'}}></div>
        {lyrics?lyrics.map(line => <p id={'lyric-'+line.lyricNum} key={line.lyricNum} style={(line.lyricNum===activeLyricIndex)?activeTextStyle:inavtiveTextStyle}>{line.lyric}</p>):<p>Loading...</p>}
        <div style={{height:'46vh'}}></div>
        {!autoScrollActive?<ActionButton action={handleButtonPress} style={buttonStyle} size={48} iconSize={40} icon="bi:play-fill"/>:<></>}
    </>
}