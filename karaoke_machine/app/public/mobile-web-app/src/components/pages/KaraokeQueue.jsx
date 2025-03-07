import React, { useContext, useEffect, useState } from 'react';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import KaraokeQueueContext from '../../contexts/KaraokeQueueContext';
import SongRequestListItem from '../misc/SongRequestListItem';
import { loadSessionVariables } from '../../../../shared/sessionVariableUtils';
import HeaderBar from '../misc/HeaderBar';

export default function KaraokeQueue() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [karaokeQueue] = useContext(KaraokeQueueContext);
    const [userData, setUserData] = useState();

    useEffect(() => {
        const savedSessionVars = loadSessionVariables();
        setUserData({name: savedSessionVars.name, iconColor: savedSessionVars.iconColor});
    },[]);

    const parentStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: karaokeQueue.length>0?'start':'center',
        height: '80vh',
        width: '100%'
    }
    
    const containerStyle = {
        width: '90%',
        maxWidth: 400,
        padding: 3
    }

    const textStyle = {
        fontSize: 16,
        padding: 0,
        margin: 0,
        color: 'grey'
    }

    return <>
        <HeaderBar header={'Karaoke Queue'}/>
        <div style={parentStyle}>
            <div style={containerStyle}>
                <div style={{height: 60, width: '100%', background: '#06001c'}}></div>
                {karaokeQueue.length > 0?
                karaokeQueue.map(request => <SongRequestListItem key={request.requestKey} webAuthToken={server.webAuthToken} {...request}/>)
                :<>
                    <p style={textStyle}>There's nothing in queue</p>
                    <p style={textStyle}>Hit the '+' icon below to start adding songs!</p>
                </>
                }
            </div>
        </div>
    </>
}