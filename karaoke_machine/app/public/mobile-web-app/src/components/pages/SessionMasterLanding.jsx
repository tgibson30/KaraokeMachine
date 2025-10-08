
import React, { useContext, useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { authenticateSpotifyUser, getSpotifyWebToken } from '../../../../shared/spotifyUtils';
import ErrorContext from '../../contexts/ErrorContext';

export default function SessionMasterLanding({successAction, failedAction}) {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [setErrorFlag] = useContext(ErrorContext);

    const [buttonDisabled, disableButton] = useState(false);

    useEffect(() => {
        if (server?.connected) {
            if (config.dev_mode) console.log("Checking URL for authorization code parameter");

            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get("code")) {
                if (config.dev_mode) console.log('Authorization code found');

                getSpotifyWebToken()
                    .then((tokens) => {
                        if (tokens) {
                            // server.sendRequest("WebAuthTokens",tokens);
                            // if (config.dev_mode) console.log("Spotify web token successfully generated and sent to server");
                            //setSessionMasterId(server.clientId);
                            //saveSessionVariables({sessionMasterId: server.clientId});
                            if (config.dev_mode) console.log("Spotify web token successfully generated!");
                            server.setSessionConfigInfo({tokens: tokens});
                            successAction();
                        } else {
                            const errMsg = "There was an issue generating the web token";
                            if (config.dev_mode) console.log(errMsg);
                            setErrorFlag({
                                errMsg: errMsg
                            });
                        }
                    }).catch((errMsg) => {
                        console.log(errMsg);
                        setErrorFlag({
                            errMsg: errMsg
                        });
                    })
            } else if (config.dev_mode) console.log("No authorization code found");
        } else if (config.dev_mode) console.log("SessionMasterLanding: Waiting on server connection...");
    },[server?.connected])

    async function connectToSpotify() {
        disableButton(true);
        try {
            await authenticateSpotifyUser();
        } catch(err) {
            if (config.dev_mode) console.log(err);
            setErrorFlag(true);
        }
    }

    const parent = {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '80vh',
        width: '100%'
    }
    
    const container = {
        width: '80%',
        maxWidth: '400px',
        padding: 3
    }
    
    const title = {
        fontSize: 48,
        marginBottom: 40,
        marginTop: 20
    }
    
    const h2text = {
        fontSize: 24,
        marginBottom: 40,
    }
    
    const h3text = {
        fontSize: 16,
        marginBottom: 30,
        paddingLeft: 8,
        paddingRight: 8,
        textAlign: 'justify'
    }
    
    const h4text = {
        fontSize: 16,
        color: '#FFFFFF',
        paddingLeft: 8,
        paddingRight: 8,
        textAlign: 'justify'
    }

    const connectButton = {
        width: '100%',
        background: config.primary_color,
        borderWidth: '1px',
        borderColor: config.secondary_color,
        borderRadius: 30,
        marginTop: 30,
        marginBottom: 10
    }

    const cancelButtonStyle = {
        color: config.tertiary_color,
        background: 'none',
        border: 'none'
    }

    return <>
        <div style={parent}>
            <div style={container}>
                <h1 style={title}>Karaoke Machine</h1>
                <h2 style={h2text}>Connect as Session Master?</h2>
                <h3 style={h3text}>The session master hasn't joined this session yet. This applicaiton requires a connection to a Spotify Premium account to operate.</h3>
                <h3 style={h3text}>Hit the button below to connect the application to Spotify and join the session as session Master.</h3>
                <h4 style={h3text}>Don't worry. You can see the list of permissions we're requesting on the next page.</h4>
                <Button className="btn-primary" size="lg" style={connectButton} onClick={connectToSpotify} disabled={buttonDisabled}>Connect to Spotify</Button>
                <Button className="btn-primary" size="md" style={cancelButtonStyle} onClick={failedAction}>Cancel</Button>
            </div>
        </div>
    </>
}