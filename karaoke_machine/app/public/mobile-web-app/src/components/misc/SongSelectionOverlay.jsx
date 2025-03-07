import config from "../../../../shared/client_config.json" with { type: 'json' };
import { useState } from "react";
import { Button, Card, Container, Form } from "react-bootstrap";
import { Icon } from "@iconify/react";
import { getAlbumArtURLFromMetadata, getArtistsFromMetadata, getTitleFromMetadata } from "../../../../shared/spotifyUtils";

export default function SongSelectionOverlay({trackMetadata, suggestedSongFlag, confirmSongSelection, cancelAction}) {

    const [secret, setSecret] = useState(false);

    const cardStyle = {
        width: '90%',
        maxWidth: '400px',
        alignSelf: 'center',
        position: 'fixed',
        background: '#222222',
        marginTop: 95,
        borderColor: 'grey'
    }

    const bodyStyle = {
    }

    const imageStyle = {
        height: 230,
        width: 230,
        borderRadius: 5
    }

    const iconStyle = {
        color: 'white',
        paddingBottom: 2,
        width: 24,
        height: 24,
        marginLeft: 6,
        alignSelf: 'center'
    }

    const headingStyle = {
        fontSize: 24,
        color: 'white',
        marginBottom: 20
    }

    const titleStyle = {
        fontSize: 24,
        fontWeight: 100,
        padding: 0,
        marginTop: 10,
        marginBottom: 0,
        color: 'white'
    }

    const artistStyle = {
        fontSize: 16,
        fontWeight: 100,
        padding: 0,
        marginTop: -3,
         color: 'white'
    }

    const formStyle = {
        marginLeft: 15,
        display: 'flex',
        flexDirection: 'row'
    }

    const buttonContainerStyle = {
        marginTop: 20,
        display: 'flex',
        flexDirection: 'column'
    }

    const confirmButtonStyle = {
        color: '#222222',
        background: config.secondary_color,
        border: 'none'
    }

    const cancelButtonStyle = {
        color: config.tertiary_color,
        background: 'none',
        border: 'none'
    }

    const handleChange = (e) => {
        setSecret(e.target.checked);
    };

    return <>
         <Card style={cardStyle}>
            <Card.Body style={bodyStyle}>
                {suggestedSongFlag?<Card.Title style={headingStyle}>How about...</Card.Title>:<Card.Title style={headingStyle}>Confirm Selection</Card.Title>}
                <Card.Img variant="top" src={getAlbumArtURLFromMetadata(trackMetadata)} style={imageStyle}/>
                <Card.Text style={titleStyle}>{getTitleFromMetadata(trackMetadata)}</Card.Text>
                <Card.Text style={artistStyle}>{getArtistsFromMetadata(trackMetadata)}</Card.Text>
                <Form style={formStyle}><Form.Check type="checkbox" checked={secret} onChange={handleChange}/><Icon style={iconStyle} icon="simple-line-icons:present" /></Form>
                <Container style={buttonContainerStyle}>
                    <Button className="btn-primary" size="md" style={confirmButtonStyle} onClick={() => confirmSongSelection(secret)}>Add Song</Button>
                    <Button className="btn-primary" size="md" style={cancelButtonStyle} onClick={cancelAction}>Cancel</Button>
                </Container>
            </Card.Body>
         </Card>
    </>
}