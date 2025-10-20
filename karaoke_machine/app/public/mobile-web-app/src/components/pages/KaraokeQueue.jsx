import React, { useContext, useEffect, useRef, useState } from 'react';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import KaraokeQueueContext from '../../contexts/KaraokeQueueContext';
import SongRequestListItem from '../misc/SongRequestListItem';
import { loadSessionVariables } from '../../../../shared/sessionVariableUtils';
import HeaderBar from '../misc/HeaderBar';
import ErrorOverlay from '../misc/ErrorOverlay';

export default function KaraokeQueue() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [karaokeQueue] = useContext(KaraokeQueueContext);
    const [userData, setUserData] = useState();
    const [error, setError] = useState();

    const itemsLoadedCounter = useRef(0);
    

    useEffect(() => {
        const savedSessionVars = loadSessionVariables();
        setUserData({name: savedSessionVars.name, iconColor: savedSessionVars.iconColor});
        console.log(karaokeQueue)
    },[]);

    function scrollToActiveQueueItem() {
        if (karaokeQueue.length < 1) return;

        let activeItemElemId = undefined;
        let lastItemElemId = undefined;
        for (const requestItem of karaokeQueue) {
            if (requestItem.status === 'playing') activeItemElemId = 'request_item-'+requestItem.requestKey;
            lastItemElemId = 'request_item-'+requestItem.requestKey;
        }

        // if there isn't a song currently playing, scroll to to the end of the list
        let reqeustItemElement = undefined;
        if (activeItemElemId) reqeustItemElement = document.getElementById(activeItemElemId);
        else reqeustItemElement = document.getElementById(lastItemElemId);

        if (reqeustItemElement) reqeustItemElement.scrollIntoView({behavior: 'smooth', block: 'center'});
    }

    // callback function passed to the reqeust list items so we can wait until they are rendered before scrolling to the active item
    function handleListItemLoaded() {
        itemsLoadedCounter.current += 1;
        if (itemsLoadedCounter.current === karaokeQueue.length) scrollToActiveQueueItem();
    }

    function handleErrorPush(errObj) {
        if (!error) setError({
            header: errObj.header,
            body: errObj.body,
            warning: (errObj.warning === true || errObj.warning === false)?errObj.warning:false
        });
    }

    function handleClearError() {
        setError(undefined);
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
                {karaokeQueue.length > 0?<>
                {karaokeQueue.map(request => <SongRequestListItem id={'request_item-'+request.requestKey} key={request.requestKey} webAuthToken={server.webAuthToken} {...request} loadedCallback={handleListItemLoaded} errorPushCallback={handleErrorPush}/>)}
                <SongRequestListItem id={'request_item-ph0'} key={'ph0'} spacer={true}/>
                </>
                :<>
                    <p style={textStyle}>There's nothing in queue</p>
                    <p style={textStyle}>Hit the '+' icon below to start adding songs!</p>
                </>
                }
            </div>
            {error?<ErrorOverlay {...error} close={handleClearError} />:<></>}
        </div>
    </>
}