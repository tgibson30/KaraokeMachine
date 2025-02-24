
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import ServerContext from '../../contexts/ServerContext';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';

export default function JoinSession({savedClientId, connAttempt}) {
    const fieldRefs = [useRef(), useRef(), useRef(), useRef()];
    const [sessionToken, setSessionToken] = useState('');
    const [activeField, setActiveField] = useState(0);
    const [isConnecting, setConnecting] = useState(false);

    const [server] = useContext(ServerContext);
    const [config] = useContext(GlobalVariablesContext);
    
    useEffect(() => {
        fieldRefs[activeField].current.focus();
    },[activeField]);

    function handleInput(e) {
        const input = e.target.value;
        if (input.match(/[A-Za-z0-9]/)) {
            let piece;
            if (typeof input === 'string') piece = input.toUpperCase();
            else piece = input;
            
            setSessionToken(token => token += piece);
            setActiveField(ndx => Math.min(ndx + 1, fieldRefs.length-1));
        }
    }

    useEffect(() => {
        setConnecting(false);
        setSessionToken('');
        setActiveField(0);
        fieldRefs[0].current.focus();
    },[connAttempt])

    function checkBackspace(e) {
        if (e.key === 'Backspace') {
            setSessionToken('');
            setActiveField(0);
            fieldRefs[0].current.focus();
        }
    }

    function handleSubmit() {
        setConnecting(true);
        server.connect(sessionToken, savedClientId);
    }

    const errorText = {
        fontSize: '15px',
        color: config.tertiary_color
    }

    const connectButton = {
        width: '100%',
        marginTop: 20,
        background: config.primary_color,
        borderWidth: '1px',
        borderColor: (sessionToken.length>=fieldRefs.length)?config.secondary_color:config.primary_color,
        borderRadius: 30
    }

    return <div style={parent}>
        <h1 style={title}>Karaoke Machine</h1>
        <Form style={formContainer}>
            {(connAttempt>0)?<h3 style={errorText}>Unable to connect to server. Try entering the session code again.</h3>:<></>}
            <h2 style={fieldHeader}>Session Code</h2>
            <div style={fieldContainer}>
            <Form.Control id="sessionToken_char1" ref={fieldRefs[0]} maxLength={1} value={sessionToken.charAt(0)} onChange={(e) => handleInput(e)} onKeyDown={(e) => checkBackspace(e)} style={formStyle}></Form.Control>
            <Form.Control id="sessionToken_char2" ref={fieldRefs[1]} maxLength={1} value={sessionToken.charAt(1)} onChange={(e) => handleInput(e)} onKeyDown={(e) => checkBackspace(e)} style={formStyle}></Form.Control>
            <Form.Control id="sessionToken_char3" ref={fieldRefs[2]} maxLength={1} value={sessionToken.charAt(2)} onChange={(e) => handleInput(e)} onKeyDown={(e) => checkBackspace(e)} style={formStyle}></Form.Control>
            <Form.Control id="sessionToken_char4" ref={fieldRefs[3]} maxLength={1} value={sessionToken.charAt(3)} onChange={(e) => handleInput(e)} onKeyDown={(e) => checkBackspace(e)} style={formStyle}></Form.Control>
            </div>
            <Button className="btn-primary" size="lg" style={connectButton} onClick={!isConnecting?handleSubmit:null} disabled={sessionToken.length<fieldRefs.length || isConnecting}>{isConnecting?"connecting...":"Join Room"}</Button>
        </Form>
    </div>
}

const parent = {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    width:'100%',
    height: '80vh'
}

const title = {
    fontSize: '50px',
    marginBottom: '20px'
}

const fieldHeader = {
    fontSize: '20px'
}

const formContainer = {
    width: '80%',
    maxWidth: '400px',
    padding: 3
}

const fieldContainer = {
    display: 'flex',
    justifyContent: 'center'
};

const formStyle  = {
    caretColor: 'transparent',
    marginLeft: 3,
    marginRight: 3,
    height: '100px',
    fontSize: '70px',
    borderRadius: 15,
    textAlign: 'center',
    padding: 0
}