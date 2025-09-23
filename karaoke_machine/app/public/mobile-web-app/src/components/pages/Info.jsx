
import React, { useContext, useEffect, useState } from 'react';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { Icon } from "@iconify/react";
import HeaderBar from '../misc/HeaderBar';
import { Table } from 'react-bootstrap';

export default function Info() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [sessionStats, setSessionStats] = useState([]);

    useEffect(() => {
        server.getKaraokeSessionStats().then((stats) => {
            setSessionStats(stats);
        })
    },[]);

    const parentStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        height: '80vh',
        width: '100%',
        maxWidth: 450,
        justifySelf: 'center'
    }

    const statTextStyle = {
        fontWeight: 120,
        fontSize: 16,
    }

    const footerStyle = {
        marginTop: 100,
        color: 'grey'
    }

    return <>
        <HeaderBar header={'Info'}/>
        <div style={parentStyle}>
            <p style={{marginTop:65}}>Session Statistics</p>
            {sessionStats.length > 0?<Table striped bordered variant="dark" style={{width:'100%'}}>
                <tbody>
                    {sessionStats.map(stat => <tr key={stat.metric}>
                        <td style={{textAlign:'left', ...statTextStyle}}>{stat.metric}</td>
                        <td style={{textAlign:'center', ...statTextStyle}}>{stat.value}</td>
                    </tr>)}
                </tbody>
            </Table>:<></>
            }
            <div style={footerStyle}>
                <p>Made with ❤️ in Wisconsin</p>
            </div>
        </div>
    </>
}
