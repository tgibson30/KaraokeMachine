import { useContext, useEffect, useState } from 'react'
import ServerContext from '../../contexts/ServerContext';
import KaraokeQueueContext from '../../contexts/KaraokeQueueContext';
import { loadSessionVariables, clearSessionVariables } from '../../../../shared/sessionVariableUtils';
import SessionMasterLanding from '../pages/SessionMasterLanding';
import GetUserInfo from '../pages/GetUserInfo';
import KaraokeRouter from '../nav/KaraokeRouter';

function KaraokeMachine() {
    const savedSessionVars = loadSessionVariables();
    const [karaokeQueue, setKaraokeQueue] = useState(savedSessionVars.karaokeQueue);
    const [sessionMasterId, setSessionMasterId] = useState(savedSessionVars.sessionMasterId);
    const [userJoined, joinSession] = useState(savedSessionVars.userJoined);

    const [server] = useContext(ServerContext);
    useEffect(() => {
        server.setupKaraokeQueueEvent(setKaraokeQueue);
        clearSessionVariables('karaokeQueue');
    },[]);

    return (
        <>
            <KaraokeQueueContext.Provider value={[karaokeQueue]}>
                {!sessionMasterId?<SessionMasterLanding setSessionMasterId={setSessionMasterId}/>
                :userJoined?<KaraokeRouter />:<GetUserInfo joinSession={joinSession}/>}
            </KaraokeQueueContext.Provider>
        </>
    )
}

export default KaraokeMachine