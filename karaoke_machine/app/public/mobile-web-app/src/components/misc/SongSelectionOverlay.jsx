import config from "../../../../shared/client_config.json" with { type: 'json' };
import { Button, Card, Container } from "react-bootstrap";
import { getAlbumArtURLFromMetadata, getArtistsFromMetadata, getTitleFromMetadata } from "../../../../shared/spotifyUtils";

export default function SongSelectionOverlay({trackMetadata, confirmSongSelection, cancelSongSelection}) {

    const cardStyle = {
        width: '90%',
        maxWidth: '400px',
        alignSelf: 'center',
        position: 'fixed',
        background: '#222222',
        marginTop: 100,
        borderColor: 'grey'
    }

    const bodyStyle = {
    }

    const imageStyle = {
        height: 230,
        width: 230,
        borderRadius: 5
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

    return <>
         <Card style={cardStyle}>
            <Card.Body style={bodyStyle}>
                <Card.Title style={headingStyle}>Confirm Selection</Card.Title>
                <Card.Img variant="top" src={getAlbumArtURLFromMetadata(trackMetadata)} style={imageStyle}/>
                <Card.Text style={titleStyle}>{getTitleFromMetadata(trackMetadata)}</Card.Text>
                <Card.Text style={artistStyle}>{getArtistsFromMetadata(trackMetadata)}</Card.Text>
                <Container style={buttonContainerStyle}>
                    <Button className="btn-primary" size="md" style={confirmButtonStyle} onClick={confirmSongSelection}>Add Song</Button>
                    <Button className="btn-primary" size="md" style={cancelButtonStyle} onClick={cancelSongSelection}>Cancel</Button>
                </Container>
            </Card.Body>
         </Card>
    </>
}