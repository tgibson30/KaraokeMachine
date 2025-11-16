import { Card, Container, Placeholder } from "react-bootstrap";
import { getAlbumArtURLFromMetadata, getArtistsFromMetadata, getTitleFromMetadata, getTrackInfo } from "../../../../shared/spotifyUtils";
import { useContext, useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import defaultImage from "../../assets/music_note.svg";
import UserIcon from "./UserIcon";
import ServerContext from "../../contexts/ServerContext";
import RequestStatusIndicator from "./RequestStatusIndicator";

//TODO: fix handling of long titles and artists (ex we don't talk about bruno)

export default function SongRequestListItem(params) {
    const [trackMetadata, setTrackMetadata] = useState();
    const [userData, setUserData] = useState();

    const [server] = useContext(ServerContext);

    const errObj = {
        header: "Unable to process this track",
        body: params?.errorMessage,
        warning: params.status === 'failed' && params.fallbackStatus === 'not attempted'
    }

    const parentStyle = {
        marginBottom: 10,
        padding: 0,
        width: '94%',
        opacity: (params.status==='played' || (params.status==='failed' && params.fallbackStatus==='failed'))?0.4:1
    }

    const defaultImageStyle = {
        height: 40,
        width: 40,
        marginRight: 10
    }
    
    const iconStyle = {
        width: 56,
        height: 56,
        color: 'white',
        alignSelf: 'center',
        paddingTop: 0,
        paddingBottom: 0,
        paddingLeft: 3,
        marginRight: 5
    }

    const imageStyle = {
        height: 50,
        width: 50,
        marginLeft: -5,
        borderRadius: 5
    }

    const defaultBodyStyle = {
        display: 'flex',
        flexDirection: 'row',
        padding: 8
    }

    const spacerStyle = {
        opacity:0,
        height: 100,
        padding: 8
    }

    const containerStyle = {
        display: 'grid',
        alignSelf: 'center',
        margin: 0,
        paddingLeft: 8,
        width: '100%'
    }
    
    const bodyStyle = {
        display: 'flex',
        flexDirection: 'row',
        paddingRight: 8,
        paddingLeft: 15,
        paddingTop: 8,
        paddingBottom: 8
    }
    
    const placeholderStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignSelf: 'center',
    }
    
    const titleStyle = {
        width: '120%',
        fontSize: 18,
        color:'white',
        paddingLeft: 5,
        paddingRight: 5,
        margin: 0,
        justifySelf: 'start',
        textAlign: 'left',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis'
    }
    
    const artistStyle = {
        width: '110%',
        fontSize: 14,
        fontWeight: 100,
        color:'white',
        paddingLeft: 5,
        paddingRight: 5,
        marginTop: -3,
        justifySelf: 'start',
        textAlign: 'left',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis'
    }

    useEffect(() => {
        if (params?.spacer) return;

        getTrackInfo(params.trackId, params.webAuthToken)
        .then((res) => {
            setTrackMetadata({
                title: getTitleFromMetadata(res),
                artists: getArtistsFromMetadata(res),
                albumArtSrc: getAlbumArtURLFromMetadata(res)
            });
            params.loadedCallback();
        })

        server.requestUserData(params.clientId)
        .then(
            (res) => {
                setUserData({
                    name: res?.name?res.name:'Unknown',
                    iconColor: res?.iconColor?res.iconColor:'black',
                    imageSrc: res.imageSrc
                });
            });
    },[]);

    return <>
        {params?.spacer?<Card id={params?.id} bg='dark' style={spacerStyle}></Card>
        :<Card id={params?.id} bg='dark' style={parentStyle}>
            {trackMetadata?<>
                {(params.secret && ['playing', 'played'].indexOf(params.status) === -1)?
                <Card.Body style={{...bodyStyle, paddingTop: 5, paddingBottom: 5}}>
                    <Icon style={iconStyle} icon="simple-line-icons:present" />
                    <Container style={containerStyle}>
                        <Card.Text style={titleStyle}>???</Card.Text>
                        <Card.Text style={artistStyle}>{`Surprise song from ${userData.name}`}</Card.Text>
                    </Container>
                    {params.status!=='played'?<RequestStatusIndicator status={(params.status === 'failed' && params.fallbackStatus === 'not attempted')?'fallback':params.status} size={28} onClick={['failed','fallback'].includes(params.status)?() => params.errorPushCallback(errObj):undefined}/>:<></>}
                    <UserIcon style={{marginLeft: 8}} userData={userData} size={64}/>
                </Card.Body>
                :<Card.Body style={bodyStyle}>
                    <Card.Img variant="top" src={trackMetadata.albumArtSrc} style={imageStyle}/>
                    <Container style={containerStyle}>
                        <Card.Text style={titleStyle}>{trackMetadata.title}</Card.Text>
                        <Card.Text style={artistStyle}>{trackMetadata.artists}</Card.Text>
                    </Container>
                    {params.status!=='played'?<RequestStatusIndicator status={(params.status === 'failed' && params.fallbackStatus === 'not attempted')?'fallback':params.status} size={28} onClick={['failed','fallback'].includes(params.status)?() => params.errorPushCallback(errObj):undefined}/>:<></>}
                    <UserIcon style={{marginLeft: 8}} userData={userData} size={64}/>
                </Card.Body>}
            </>
            :<Card.Body style={defaultBodyStyle}>
                <Card.Img variant="top" src={defaultImage} style={defaultImageStyle}/>
                <Placeholder as={Card.Text} animation="wave" style={placeholderStyle}>
                    <Placeholder bg="light" style={{ width: 180, marginBottom: 8 }}/>
                    <Placeholder bg="light" style={{ width: 100 }}/>
                </Placeholder>
            </Card.Body>
        }
        </Card>}
    </>
}