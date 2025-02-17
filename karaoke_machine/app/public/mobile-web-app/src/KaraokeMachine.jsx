import { useContext, useEffect, useState } from 'react'
import GlobalVariablesContext from './contexts/GlobalVariablesContext';
import KaraokeQueueContext from './contexts/KaraokeQueueContext';
import { loadSessionVariables } from '../../shared/sessionVariableUtils';
import SessionMasterLanding from './components/SessionMasterLanding';
import GetUserInfo from './components/GetUserInfo';
import { Container, Navbar } from 'react-bootstrap';

function KaraokeMachine() {
    const savedSessionVars = loadSessionVariables();
    const [karaokeQueue, setKaraokeQueue] = useState([]);
    const [sessionMasterJoined, setSessionMasterJoined] = useState(savedSessionVars.sessionMasterJoined);
    const [userJoined, joinSession] = useState(savedSessionVars.userJoined);

    return (
        <>
            <KaraokeQueueContext.Provider value={[karaokeQueue, setKaraokeQueue]}>
                {!sessionMasterJoined?<SessionMasterLanding setSessionMasterJoined={setSessionMasterJoined}/>
                :userJoined?<Navbar bg="dark" variant="dark" fixed="bottom">
                    <Nav>
                        <Nav.Link as={Link} to="/">Queue</Nav.Link>
                    </Nav>
                </Navbar>:<GetUserInfo joinSession={joinSession}/>}
            </KaraokeQueueContext.Provider>
        </>
    )
}

export default KaraokeMachine