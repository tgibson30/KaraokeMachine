
import React, { useContext, useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import GlobalVariablesContext from '../contexts/GlobalVariablesContext';
import ServerContext from '../contexts/ServerContext';

export default function KaraokeQueue() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);

    const [name, setName] = useState('');

    return <>
        <div style={parent}>
            <div style={container}>
                <h1 style={title}>Karaoke Queue</h1>
            </div>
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