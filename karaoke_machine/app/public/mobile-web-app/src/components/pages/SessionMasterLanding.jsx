
import React, { useContext, useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { authenticateSpotifyUser, getSpotifyWebToken } from '../../../../shared/spotifyUtils';
import { saveSessionVariables } from '../../../../shared/sessionVariableUtils';

export default function SessionMasterLanding({setSessionMasterId}) {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    const [buttonDisabled, disableButton] = useState(false);

    useEffect(() => {
        if (server?.connected) {
            if (config.dev_mode) console.log("Checking URL for authorization code parameter");

            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get("code")) {
                if (config.dev_mode) console.log('Authorization code found');

                getSpotifyWebToken().then((tokens) => {
                    if (tokens?.access_token && tokens?.refresh_token) {
                        server.sendRequest("WebAuthTokens",tokens);
                        if (config.dev_mode) console.log("Spotify web token successfully generated and sent to server");
                        setSessionMasterId(server.clientId);
                        saveSessionVariables({sessionMasterId: server.clientId});
                    } else {
                        if (config.dev_mode) console.log("There was an issue generating the web token");
                    }
                });
            } else if (config.dev_mode) console.log("No authorization code found");
        } else if (config.dev_mode) console.log("SessionMasterLanding: Waiting on server connection...");
    },[server?.connected])

    function connectToSpotify() {
        authenticateSpotifyUser();
        disableButton(true);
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
        marginTop: 20,
        marginBottom: 20
    }

    return <>
        <div style={parent}>
            <div style={container}>
                <h1 style={title}>Karaoke Machine</h1>
                <h2 style={h2text}>Connect as Session Master?</h2>
                <h3 style={h3text}>The session master hasn't joined this session yet. This applicaiton requires a connection to a Spotify Premium account to operate.</h3>
                <h3 style={h3text}>Hit the button below to connect the application to Spotify and join the session as session Master.</h3>
                <Button className="btn-primary" size="lg" style={connectButton} onClick={connectToSpotify} disabled={buttonDisabled}>Connect to Spotify</Button>
                <h4 style={h4text}>Don't worry. You can see the list of permissions we're requesting on the next page.</h4>
            </div>
        </div>
    </>
}