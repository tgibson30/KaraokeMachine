
import React, { useContext, useEffect, useRef, useState } from 'react';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import HeaderBar from '../misc/HeaderBar';
import LiveKaraokeLyrics from '../misc/LiveKaraokeLyrics';
import MusicTriviaType1 from '../misc/MusicTriviaType1';

export default function LiveEvent() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    //const [currentScene, setScene] = useState();
    const intervalId = useRef(undefined);
    const scene = useRef();
    const [rerenderKey, triggerRerender] = useState(0);

    useEffect(() => {
        intervalId.current = setInterval(() => {
            if (JSON.stringify(server.currentScene) !== JSON.stringify(scene.current)) {
                scene.current = server.currentScene;
                if (config.dev_mode) console.log("Scene update detected! Now playing:", scene.current?.scene, scene.current)
                triggerRerender(key => key + 1);
            }
        },500);
        if (config.dev_mode) console.log("Interval set", intervalId.current);

        return () => {
            clearInterval(intervalId.current);
            if (config.dev_mode) console.log("Interval cleared", intervalId.current)
        }
    },[]);

    const parentStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        width: '100%'
    }
    
    const containerStyle = {
        width: '90%',
        maxWidth: 400,
        padding: 3,
        height: '100%',
    }

    const defaultTextStyle = {
        fontSize: 16,
        paddingTop:0,
        margin: 0,
        color: 'grey'
    }

    function getInteractiveScene() {
        switch(scene.current?.scene) {
            case 'karaoke':
                return <LiveKaraokeLyrics />
            case 'music_trivia_type1':
                return <MusicTriviaType1 />
            default:
                return <div style={{marginTop:'90%'}}>
                    <p style={defaultTextStyle}>Nothing to see here at the moment.</p>
                    <p style={defaultTextStyle}>Check back in again later.</p>
                </div>
        } 

    }

    return <>
        <HeaderBar header={'Live'} />
        <div key={rerenderKey} style={parentStyle}>
            <div style={containerStyle}>
                {getInteractiveScene()}
            </div>
        </div>
    </>

}