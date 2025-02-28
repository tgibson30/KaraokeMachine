import React, { useContext, useEffect, useState } from 'react';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import KaraokeQueueContext from '../../contexts/KaraokeQueueContext';
import SongRequestListItem from '../misc/SongRequestListItem';
import UserIcon from '../misc/UserIcon';
import { loadSessionVariables } from '../../../../shared/sessionVariableUtils';

export default function KaraokeQueue() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [karaokeQueue] = useContext(KaraokeQueueContext);
    const [userData, setUserData] = useState();

    console.log(karaokeQueue)

    useEffect(() => {
        const savedSessionVars = loadSessionVariables();
        setUserData({name: savedSessionVars.name, iconColor: savedSessionVars.iconColor});
    },[]);

    const headerStyle = {
        alignContent: 'center',
        position: 'fixed',
        width: '100%',
        left: '50%',
        transform: 'translate(-50%, 0)',
        maxWidth: 400,
        zIndex: 9999,
        backgroundImage: 'linear-gradient(rgba(6,0,28,1) 80%, rgba(6,0,28,0))'
    }

    const headerIconStyle = {
        position: 'relative',
        height: 0,
        justifySelf: 'left',
        top: -45, right: '-90%'
    }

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
    
    const titleStyle = {
        fontSize: 24,
        paddingTop: 15,
        paddingBottom: 10,
        paddingRight: 20,
        marginLeft: 'auto',
        marginRight: 'auto'
    }

    const textStyle = {
        fontSize: 16,
        padding: 0,
        margin: 0,
        color: 'grey'
    }

    return <>
        <div style={{width: '100%', alignContent:'center'}}>
            <div style={headerStyle}>
                <h1 style={titleStyle}>Karaoke Queue</h1>
                {userData?<div style={headerIconStyle}><UserIcon userData={userData} size={52}/></div>:<></>}
            </div>
        </div>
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