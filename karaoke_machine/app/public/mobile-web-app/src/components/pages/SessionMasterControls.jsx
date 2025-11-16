
import React, { useContext, useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { Icon } from "@iconify/react";
import HeaderBar from '../misc/HeaderBar';

export default function SessionMasterControls() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [currentScene, setCurrentScene] = useState(server.currentScene.scene);

    useEffect(() => {
        setCurrentScene(server.currentScene.scene);
    },[server.currentScene.scene])
    
    const parentStyle = {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '80vh',
        width: '100%'
    }
    
    const containerStyle = {
        width: '80%',
        maxWidth: '400px',
        padding: 3,
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'center'
    }
    
    const titleStyle = {
        fontSize: 24,
        marginTop: 20
    }

    const columnStyle = {
        display: 'flex',
        flexDirection: 'column',
    }

    const buttonStyle = {
        height: 130,
        background: '#222222',
        borderColor: 'grey',
        margin: 5,
        width: 150

    }

    const buttonContainerStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
    }

    return <>
        <HeaderBar header={'Master Controls'}/>
        <div style={parentStyle}>
            <div style={containerStyle}>
                <div style={columnStyle}>
                    <Button className="btn-primary" size="lg" style={buttonStyle} onClick={() => server.sendRequest("StartSession")} disabled={!(currentScene === 'lobby')}><div style={buttonContainerStyle}><Icon icon="bi:play-fill" width="48" height="48" />Start Session</div></Button>
                    <Button className="btn-primary" size="lg" style={buttonStyle} onClick={() => server.sendRequest("Server: DecreaseLyricOffset",250)} disabled={currentScene==='video_player'}><Icon icon="ic:round-minus" width="48" height="48" /><br/>Lyrics Offset</Button>
                    <Button className="btn-primary" size="lg" style={buttonStyle} onClick={() => server.sendRequest("FallbackKaraokeSong")} disabled={currentScene==='video_player'}><Icon icon="mdi:youtube" width="48" height="48" /><br/>Fallback to YouTube</Button>
                </div>
                <div style={columnStyle}>
                <Button className="btn-primary" size="lg" style={buttonStyle} onClick={() => server.sendRequest("SkipScene")} disabled={['startup', 'lobby', 'info_screen', 'discover_new_music'].includes(currentScene)}><div style={buttonContainerStyle}><Icon icon="bi:skip-end-fill" width="48" height="48" />Skip Current Scene</div></Button>
                    <Button className="btn-primary" size="lg" style={buttonStyle} onClick={() => server.sendRequest("Server: IncreaseLyricOffset",250)} disabled={currentScene==='video_player'}><Icon icon="ic:round-plus" width="48" height="48" /><br/>Lyrics Offset</Button>
                    {/* <Button className="btn-primary" size="lg" style={buttonStyle} onClick={() => {}} >Button 6</Button>   */}
                </div>
            </div>
        </div>
    </>
}