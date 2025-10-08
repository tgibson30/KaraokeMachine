import { useEffect, useState } from 'react'
import { Server } from '../../Server';
import config from "../../../../shared/client_config.json" with { type: 'json' };
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import { clearAllSessionVariables, loadSessionVariables } from '../../../../shared/sessionVariableUtils';
import { getSessionTokenFromHTML } from '../../utils/getSessionTokenFromHTML';
import KaraokeMachine from './KaraokeMachine';
import JoinSession from '../pages/JoinSession';
import ServerContext from '../../contexts/ServerContext';
import ErrorContext from '../../contexts/ErrorContext';
import Error from '../pages/Error';

function App() {
    const globalVars = {...config};
    const savedSessionVars = loadSessionVariables();
    const [server, setServer] = useState({});
    const [isServerConnected, setServerConnectionStatus] = useState(false); //savedSessionVars.isServerConnected?savedSessionVars.isServerConnected:false
    const [connAttempt, setConnAttempt] = useState(0);
    const [errorFlag, setErrorFlag] = useState(undefined);
    /*
    errorFlag = {
    errMsg: 'Error message text',
    continueText: 'Text to be displayed on action button',
    continueAction: functionAttachedToButton() // should include a step to clear error flag if error is resumable
    }
    */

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

    function restartClientSession() {
        if(config.dev_mode) console.log('Restarting client session...');
        clearAllSessionVariables();
        server.sendRequest('RemoveUser');
        window.location.replace(config.dev_server);
    }

    return (
        <>
            <GlobalVariablesContext.Provider value={[globalVars]}>
                <ErrorContext.Provider value={[setErrorFlag]}>
                    <ServerContext.Provider value={[server]}>
                        {errorFlag?<Error errorObj={errorFlag} defaultErrorMessage={"There was an unexpected error"} defaultContinueText={"Reload App"} defaultAction={restartClientSession}/>
                            :isServerConnected?<KaraokeMachine />
                                :<JoinSession savedClientId={savedSessionVars.clientId?savedSessionVars.clientId:''} connAttempt={connAttempt}/>}
                    </ServerContext.Provider>
                </ErrorContext.Provider>
            </GlobalVariablesContext.Provider>
        </>
    )
}

export default App