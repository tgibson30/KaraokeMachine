
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Camera } from "react-camera-pro";
import { Button, Form } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { loadSessionVariables, saveSessionVariables } from '../../../../shared/sessionVariableUtils';
import { generateRandomColor } from '../../utils/generateRandomColor';
import { Icon } from '@iconify/react/dist/iconify.js';
import ActionButton from '../misc/ActionButton';
import ErrorContext from '../../contexts/ErrorContext';

export default function GetUserInfo({joinSession}) {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [setErrorFlag] = useContext(ErrorContext);

    const savedSessionVars = loadSessionVariables();
    const isStageMaster = savedSessionVars.sessionMasterId === server.clientId;

    const cameraOverlayCanvasRef = useRef(null);
    const userImageDisplayCanvasRef = useRef(null);
    const camera = useRef(null);
    const ringSize = Math.min(window.innerWidth,400);
    const outputImageSize = 380;
    const userIconColor = generateRandomColor();

    const [userReady, setUserReady] = useState(false);
    const [userImage, setUserImage] = useState(undefined);
    const [processedUserImage, setProcessedUserImage] = useState(undefined);
    const [flashEnabled, setFlashEnabled] = useState(false);
    const [skipUserImage, setSkipUserImage] = useState(false);
    const [confirmImage, setConfrimImage] = useState(false);
    const [saveImage, setSaveImage] = useState(false);
    const [nameInput, setNameInput] = useState('');

    useEffect(() => {
        if (!cameraOverlayCanvasRef?.current) return;
        
        const yoffset = 0;
        const canvasHeight = window.innerHeight * 2;
        const canvasWidth = window.innerWidth + 1.5;
        const ringThickness = confirmImage?15:5;

        const canvas = cameraOverlayCanvasRef.current;
        const ctx = canvas.getContext('2d');
        canvas.style.width = canvasWidth + 'px';
        canvas.style.height = canvasHeight + 'px';
        
        canvas.width = canvasWidth * 2;
        canvas.height = canvasHeight * 2;

        ctx.save();

        ctx.clearRect(0,0,window.innerWidth,window.innerHeight);
        ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2);
        
        if (confirmImage) ctx.fillStyle = userIconColor;
        else ctx.fillStyle = '#fff';

        ctx.beginPath();
        if (flashEnabled) {
            ctx.arc(0, yoffset, canvasHeight, 0, 2*Math.PI, false);
        } else {
            ctx.arc(0, yoffset, ringSize, 0, 2*Math.PI, false);
        }
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, yoffset, ringSize-ringThickness, 0, 2*Math.PI, false);
        ctx.closePath();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fill();

        ctx.restore();
    },[isStageMaster, userReady, flashEnabled, confirmImage])

    useEffect(() => {
        if (!userImageDisplayCanvasRef?.current || !userImage) return;

        const inputImage = new Image();
        inputImage.src = userImage;

        inputImage.onload = function () {
            const inputImageCropSize = ringSize*0.75;
            const inputWidth = inputImage.naturalWidth;
            const inputHeight = inputImage.naturalHeight;
            const sx = (inputWidth-inputImageCropSize)/2;
            const sy = (inputHeight-inputImageCropSize)/2;
            
            const outputImage = userImageDisplayCanvasRef.current;
            outputImage.width = outputImageSize;
            outputImage.height = outputImageSize;

            const ctx = outputImage.getContext('2d');
            ctx.fillStyle = userIconColor;

            ctx.beginPath();
            ctx.roundRect(0, 0, outputImageSize, outputImageSize, outputImageSize/2);
            ctx.closePath();
            ctx.clip();

            ctx.drawImage(inputImage, sx, sy, inputImageCropSize, inputImageCropSize, 0, 0, outputImageSize, outputImageSize);
            
            if (saveImage) {
                const base64Image = outputImage.toDataURL('image/png');
                setProcessedUserImage(base64Image);
            }

        }
    },[userImage, saveImage])

    function handleTakePhoto() {
        const photo = camera.current.takePhoto();
        setUserImage(photo);
        setConfrimImage(true);
    }

    function handleRetryPhoto() {
        setFlashEnabled(false);
        setUserImage(undefined);
        setConfrimImage(false);
    }

    async function handleUserNameSubmit(event) {
        event.preventDefault();

        let name = nameInput?nameInput:'Unknown';
        let imageSrc = '';

        if (!skipUserImage) {
            const origin = document.location.origin;
            const url = `${origin}/KaraokeMachine/internal/userImage/${server.clientId}`;
            console.log("Sending user image to server. URL:", url);
            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json', // Or appropriate content type for your backend
                    },
                    body: JSON.stringify({ image: processedUserImage }),
                });
            
                if (res.status === 200) {
                    const data = await res.json();
                    imageSrc = `${origin}/${data.src}`;
                    console.log("Image uploaded successfully!", imageSrc);

                } else {
                    const data = await res.json();
                    const errMsg = `Error uploading image: ${data.msg}`
                    console.error(errMsg);
                    setErrorFlag({errMsg: data.msg});
                }
            } catch (err) {
                const errMsg = `Error uploading image: ${err}`
                console.error(errMsg);
                setErrorFlag({errMsg: errMsg});
            }
        }

        server.sendRequest("UserJoined", {name: name, imageSrc: imageSrc, iconColor: userIconColor});
        saveSessionVariables({userJoined: true, name: name, imageSrc: imageSrc, iconColor: userIconColor});
        joinSession(true);
    }

    const submitButton = {
        width: '100%',
        background: config.primary_color,
        borderWidth: '1px',
        borderColor: (nameInput.length > 0)?config.secondary_color:config.primary_color,
        borderRadius: 30,
        marginTop: 20
    }

    function setNumberOfCameras(value) {
    //    if (value <= 0) setSkipUserImage(true);
    //    else setSkipUserImage(false);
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

    const cameraTrayContainerStyle = {
        position: 'fixed',
        bottom: 50,
        display: 'flex',
        justifySelf: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '80%',
        maxWidth: '350px',
        zindex: 9999
    }
    
    const cameraButtonStyle = {
        position: 'relative',
        iconPostion: {top: '-92%', bottom: '0%', left: '0%', right: '0%', transform: 'translate(0%, 0%)'}
    }

    const flashButtonStyle = {
        position: 'relative',
        iconPostion: {top: '-100%', bottom: '0%', left: '0%', right: '0%', transform: 'translate(0%, 0%)'}
    }

    const retryTrayContainerStyle = {
        position: 'fixed',
        bottom: 50,
        left: '50%',
        transform: 'translate(-50%, 0%)',
        display: 'flex',
        justifySelf: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '40%',
        maxWidth: '175px',
        zindex: 9999
    }

    const retryButtonStyle = {
        position: 'relative',
        iconPostion: {top: '-97%', bottom: '0%', left: '1%', right: '0%', transform: 'translate(0%, 0%)'},
    }


    const confirmButtonStyle = {
        position: 'relative',
        iconPostion: {top: '-95%', bottom: '0%', left: '1%', right: '0%', transform: 'translate(0%, 0%)'},
    }
    
    const title = {
        fontSize: 32,
        marginTop: 80
    }
    
    const fixedTitle = {
        position: 'fixed',
        width: '100%',
        top: 20,
        zindex: 9999,
        left: '50%',
        transform: 'translate(-50%, 0%)'
    }
    
    const cameraOverlyCanvasStyle = {
        position: 'fixed',
        zindex: 9999,
        top: '45%',
        left: '50%',
        transform: 'translate(-50%, -50%)'
    }

    const userImageDisplayCanvasStyle = {
        position: 'fixed',
        zindex: 9999,
        top: '45%',
        left: '50%',
        transform: 'translate(-50%, -50%)'
    }
    
    const h2text = {
        fontSize: 24,
        marginTop: 20,
        textAlign: 'start',
        fontWeight: 100
    }

    const h3text = {
        fontSize: 18,
        textAlign: 'start',
        fontWeight: 100,
    }
    
    const input  = {
        marginLeft: 3,
        marginRight: 3,
        fontSize: 52,
        borderRadius: 30,
        textAlign: 'center'
    }
    
    const buttonStyle = {
        width: '100%',
        background: config.primary_color,
        borderWidth: '1px',
        borderColor: config.secondary_color,
        borderRadius: 30,
        marginTop: 30,
        marginBottom: 10
    }

    return <>
        <div style={parent}>
            <Form style={container}>
            {(!isStageMaster && !userReady)?
            <>
                <h1 style={title}>Hello There! 👋</h1>
                <h2 style={h2text}>Consider me your personal party connection.</h2>
                <h2 style={{...h2text, marginTop: 25}}>I can help you...</h2>
                <ul>
                <li style={h3text}>Request your favorite karaoke songs 🎤</li>
                <li style={h3text}>Answer trivia questions 🤔</li>
                <li style={h3text}>Even show you lyrics as they are playing on the screen ▶️</li>
                </ul>
                
                <h2 style={{...h3text, marginTop: 50}}>Before we can join in on the fun, I got a couple quick things for you. When you're ready, give the button below a tap to begin 👇</h2>
                <Button className="btn-primary" size="lg" style={buttonStyle} onClick={() => setUserReady(true)}>Let's Go!</Button>
            </>
            :(!(userImage || skipUserImage))?
            <div>
                <Camera ref={camera} facingMode='user' aspectRatio="cover" numberOfCamerasCallback={setNumberOfCameras}/>
                <canvas style={cameraOverlyCanvasStyle} ref={cameraOverlayCanvasRef} />
                <h1 style={{...fixedTitle, color:flashEnabled?'grey':'white'}}>Let's Take a Selfie</h1>
                <div style={cameraTrayContainerStyle}>
                    {flashEnabled?<ActionButton action={() => setFlashEnabled(false)} style={flashButtonStyle} size={42} iconSize={36} icon="famicons:flash-off" buttonColor="#fff" iconColor='grey' buttonRing={true}/>:<ActionButton action={() => setFlashEnabled(true)} style={flashButtonStyle} size={42} iconSize={36} icon="famicons:flash" buttonColor="#fff" iconColor='grey' buttonRing={true}/>}
                    <ActionButton action={handleTakePhoto} style={cameraButtonStyle} size={54} iconSize={42} icon="mdi:camera" buttonColor="#fff" iconColor='grey' buttonRing={true}/>
                    <ActionButton action={() => setSkipUserImage(true)} style={flashButtonStyle} size={42} iconSize={36} icon="radix-icons:cross-2" buttonColor="#fff" iconColor='grey' buttonRing={true}/>
                </div>

            </div>
            :(confirmImage && !processedUserImage)?
            <>
                <h1 style={fixedTitle}>You Look Great! 😉</h1>
                <canvas style={userImageDisplayCanvasStyle} ref={userImageDisplayCanvasRef} />
                <canvas style={cameraOverlyCanvasStyle} ref={cameraOverlayCanvasRef} />
                <div style={retryTrayContainerStyle}>
                    <ActionButton action={handleRetryPhoto} style={retryButtonStyle} size={54} iconSize={48} icon="stash:arrow-retry-duotone" buttonColor="#fff" iconColor='grey' buttonRing={true}/>
                    <ActionButton action={() =>  setSaveImage(true)} style={confirmButtonStyle} size={54} iconSize={42} icon="fluent:checkmark-24-filled" buttonColor={config.secondary_color}iconColor="grey" buttonRing={true}/>
                </div>

            </>
            :<>
                <h1 style={title}>Just one more thing...</h1>
                <Form.Label style={h2text}>Who are you?</Form.Label>
                <Form.Control style={input} onChange={(e) => setNameInput(e.target.value)} maxLength={50}></Form.Control>
                <Button className="btn-primary" size="lg" style={submitButton} onClick={handleUserNameSubmit} disabled={nameInput.length <= 0}>Let's Sing!</Button>
            </>
            }
            </Form>
        </div>
    </>
}