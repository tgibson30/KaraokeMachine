
import React, { useContext, useEffect, useState } from 'react';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import HeaderBar from '../misc/HeaderBar';
import LiveKaraokeLyrics from '../misc/LiveKaraokeLyrics';

export default function LiveEvent() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    const [currentScene, setScene] = useState();
    let interval;

    useEffect(() => {
        interval = setInterval(() => {
            const serverSceneStr = JSON.stringify(server.currentScene);
            const currentSceneStr = JSON.stringify(currentScene);
            if (currentSceneStr !== serverSceneStr) setScene(server.currentScene);
        },500);
        if (config.dev_mode) console.log("Interval set", interval);

        return () => {
            clearInterval(interval);
            if (config.dev_mode) console.log("Interval cleared", interval)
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
        switch(currentScene?.scene) {
            case 'karaoke':
                return <LiveKaraokeLyrics />
            default:
                return <div style={{marginTop:'90%'}}>
                    <p style={defaultTextStyle}>Nothing to see here at the moment.</p>
                    <p style={defaultTextStyle}>Check back in again later.</p>
                </div>
        } 

    }

    return <>
        <HeaderBar header={'Live'} />
        <div style={parentStyle}>
            <div style={containerStyle}>
                {getInteractiveScene()}
            </div>
        </div>
    </>

}