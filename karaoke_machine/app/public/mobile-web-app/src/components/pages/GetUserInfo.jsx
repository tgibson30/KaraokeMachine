
import React, { useContext, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { saveSessionVariables } from '../../../../shared/sessionVariableUtils';

export default function GetUserInfo({joinSession}) {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    const [name, setName] = useState('');


    function handleSubmit() {
        server.sendRequest("UserJoined", {name: name});
        saveSessionVariables({userJoined: true, name: name});
        joinSession(true);
    }

    const submitButton = {
        width: '100%',
        background: config.primary_color,
        borderWidth: '1px',
        borderColor: (name.length > 0)?config.secondary_color:config.primary_color,
        borderRadius: 30,
        marginTop: 20
    }

    return <>
        <div style={parent}>
            <Form style={container}>
                <h1 style={title}>Just one more thing.</h1>
                <Form.Label style={h2text}>Who are you?</Form.Label>
                <Form.Control style={input} onChange={(e) => setName(e.target.value)}></Form.Control>
                <Button className="btn-primary" size="lg" style={submitButton} onClick={handleSubmit} disabled={name.length <= 0}>Let's Sing!</Button>
            </Form>
        </div>
    </>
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
    fontSize: 32,
    marginTop: 80
}

const h2text = {
    fontSize: 24,
    marginTop: 20
}

const input  = {
    marginLeft: 3,
    marginRight: 3,
    fontSize: 52,
    borderRadius: 30,
    textAlign: 'center'
}