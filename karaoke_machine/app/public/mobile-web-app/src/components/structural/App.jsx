import { useEffect, useState } from 'react'
import { Server } from '../../Server';
import config from "../../../../shared/client_config.json" with { type: 'json' };
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import { loadSessionVariables } from '../../../../shared/sessionVariableUtils';
import { getSessionTokenFromHTML } from '../../utils/getSessionTokenFromHTML';
import KaraokeMachine from './KaraokeMachine';
import JoinSession from '../pages/JoinSession';
import ServerContext from '../../contexts/ServerContext';

function App() {
    const globalVars = {...config};
    const savedSessionVars = loadSessionVariables();
    const [server, setServer] = useState({});
    const [isServerConnected, setServerConnectionStatus] = useState(false); //savedSessionVars.isServerConnected?savedSessionVars.isServerConnected:false
    const [connAttempt, setConnAttempt] = useState(0)

    useEffect(() => {        
        // if there's saved connection info pass that in the server will automatically try to connect
        const HTMLSessionToken = getSessionTokenFromHTML();
        const sessionToken = HTMLSessionToken?HTMLSessionToken:(savedSessionVars.sessionToken?savedSessionVars.sessionToken:''); // session token coming from HTML should take priority
        const clientId = savedSessionVars.clientId?savedSessionVars.clientId:'';

        const server = new Server(sessionToken, clientId, connectionStatusCallback);
        setServer(server);
    }, []);

    function connectionStatusCallback(status) {
        setServerConnectionStatus(status);
        // if this callback has been called and the connection is not successful, that means we hit an error so set the flag for JoinSession component to handle
        setConnAttempt(count => count + 1);
    }

    return (
        <>
            <GlobalVariablesContext.Provider value={[globalVars]}>
                <ServerContext.Provider value={[server]}>
                    {isServerConnected? <KaraokeMachine /> : <JoinSession savedClientId={savedSessionVars.clientId?savedSessionVars.clientId:''} connAttempt={connAttempt}/>}
                </ServerContext.Provider>
            </GlobalVariablesContext.Provider>
        </>
    )
}

export default App