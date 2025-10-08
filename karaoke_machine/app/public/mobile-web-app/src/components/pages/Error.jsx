
import React, { useContext } from 'react';
import { Button } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';

export default function Error(params) {
    const [config] = useContext(GlobalVariablesContext);

    const errorMessage = params?.errMsg?params.errMsg:params.defaultErrorMessage;
    const buttonText = params?.continueText?params.continueText:params.defaultContinueText;
    const buttonAction = params?.continueAction?params.continueAction:params.defaultAction;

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
    
    const h3text = {
        fontSize: 16,
        marginBottom: 30,
        paddingLeft: 8,
        paddingRight: 8,
        textAlign: 'justify'
    }
    
    const cancelButtonStyle = {
        color: config.tertiary_color,
        background: 'none',
        border: 'none',
        marginTop: -40
    }

    return <>
        <div style={parent}>
            <div style={container}>
                <h1 style={title}>Karaoke Machine</h1>
                <h2 style={{...h3text, justifySelf:'center'}}>{errorMessage}</h2>
                <Button className="btn-primary" size="md" style={cancelButtonStyle} onClick={buttonAction}>{buttonText}</Button>
            </div>
        </div>
    </>
}