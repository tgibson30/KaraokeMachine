import { useContext, useEffect, useState } from 'react'
import ServerContext from '../../contexts/ServerContext';
import KaraokeQueueContext from '../../contexts/KaraokeQueueContext';
import { loadSessionVariables, clearSessionVariables, saveSessionVariables, clearAllSessionVariables } from '../../../../shared/sessionVariableUtils';
import SessionMasterLanding from '../pages/SessionMasterLanding';
import GetUserInfo from '../pages/GetUserInfo';
import KaraokeRouter from '../nav/KaraokeRouter';
import SelectSessionPlaylist from '../pages/SelectSessionPlaylist';
import ErrorContext from "../../contexts/ErrorContext";
import GlobalVariablesContext from "../../contexts/GlobalVariablesContext";

function KaraokeMachine() {
    const sessionMasterEnrollmentStages = ['get_music_player_web_tokens','get_session_playlist','enrollment_complete','unneccessary']

    const savedSessionVars = loadSessionVariables();
    const [karaokeQueue, setKaraokeQueue] = useState(savedSessionVars.karaokeQueue);
    //const [sessionMasterId, setSessionMasterId] = useState(savedSessionVars.sessionMasterId);
    const [userJoined, joinSession] = useState(savedSessionVars.userJoined);
    const [sessionMasterEnrollmentStatus, setSessionMasterEnrollmentStatus] = useState(savedSessionVars.sessionMasterEnrollmentStatus?savedSessionVars.sessionMasterEnrollmentStatus:sessionMasterEnrollmentStages[0]);

    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [setErrorFlag] = useContext(ErrorContext);


    useEffect(() => {
        server.setupKaraokeQueueEvent(setKaraokeQueue);
        clearSessionVariables('karaokeQueue');
    },[]);

    function advanceSessionMasterEnrollmentStatus() {
        const curIndex = sessionMasterEnrollmentStages.indexOf(sessionMasterEnrollmentStatus);
        const nextIndex = Math.min(curIndex+1,sessionMasterEnrollmentStages.length-2);

        // if we are approaching the enrollment_complete status (2nd to last status in the array), send the session config to the server
        // and await response from server before completing the enrollment
        if (sessionMasterEnrollmentStages[nextIndex] === sessionMasterEnrollmentStages[sessionMasterEnrollmentStages.length-2]) {
            server.sendSessionConfigInfo()
            .then(() => {
                setSessionMasterEnrollmentStatus(sessionMasterEnrollmentStages[nextIndex]);
                saveSessionVariables({sessionMasterEnrollmentStatus: sessionMasterEnrollmentStages[nextIndex]});
                if(config.dev_mode) console.log(`sessionMasterEnrollmentStatus avanced to new status: ${sessionMasterEnrollmentStages[nextIndex]}`);
            })
            .catch((errMsg) => {
                setErrorFlag({
                    errMsg: errMsg
                });
            });
        } else {
            setSessionMasterEnrollmentStatus(sessionMasterEnrollmentStages[nextIndex]);
            saveSessionVariables({sessionMasterEnrollmentStatus: sessionMasterEnrollmentStages[nextIndex]});
            if(config.dev_mode) console.log(`sessionMasterEnrollmentStatus avanced to new status: ${sessionMasterEnrollmentStages[nextIndex]}`);
        }
    }

    function restartClientSession() {
        if(config.dev_mode) console.log('Restarting client session...');
        clearAllSessionVariables();
        server.sendRequest('RemoveUser');
        window.location.replace(config.dev_server);
    }

    return (
        <>
            <KaraokeQueueContext.Provider value={[karaokeQueue]}>
                {sessionMasterEnrollmentStatus === 'get_music_player_web_tokens'?<SessionMasterLanding successAction={advanceSessionMasterEnrollmentStatus} failedAction={restartClientSession}/>
                    :sessionMasterEnrollmentStatus === 'get_session_playlist'?<SelectSessionPlaylist successAction={advanceSessionMasterEnrollmentStatus} failedAction={restartClientSession}/>
                        :userJoined?<KaraokeRouter />:<GetUserInfo joinSession={joinSession}/>}
            </KaraokeQueueContext.Provider>
        </>
    )
}

export default KaraokeMachine