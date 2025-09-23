import { Button, Card, Container, Placeholder } from "react-bootstrap";
import { getAlbumArtURLFromMetadata, getArtistsFromMetadata, getTitleFromMetadata, getTrackInfo } from "../../../../shared/spotifyUtils";
import defaultImage from "../../assets/music_note.svg";

export default function SongSearchResultsListItem({trackMetadata, selectSong}) {

    const defaultImageStyle = {
        height: 40,
        width: 40,
        marginRight: 10
    }

    const imageStyle = {
        height: 50,
        width: 50
    }

    const defaultBodyStyle = {
        display: 'flex',
        flexDirection: 'row',
        padding: 8
    }

    const containerStyle = {
        display: 'grid',
        alignSelf: 'center',
        margin: 0,
        paddingLeft: 8
    }
    
    const bodyStyle = {
        display: 'flex',
        flexDirection: 'row',
        padding: 8,
        paddingRight: 10
    }
    
    const placeholderStyle = {
        display: 'flex',
        flexDirection: 'column',
        alignSelf: 'center',
    }
    
    const titleStyle = {
        width: '110%',
        fontSize: 18,
        color:'white',
        padding: 0,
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
        padding: 0,
        marginTop: -3,
        justifySelf: 'start',
        textAlign: 'left',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis'
    }

    const buttonStyle = {
        border: 'none',
        background: 'none',
        marginBottom: 10,
        padding: 0
    }

    return <>
         <Button bg='dark' style={buttonStyle} onClick={() => selectSong(trackMetadata)}>
            {trackMetadata?
            <Card.Body style={bodyStyle}>
                    <Card.Img variant="top" src={getAlbumArtURLFromMetadata(trackMetadata)} style={imageStyle}/>
                <Container style={containerStyle}>
                    <Card.Text style={titleStyle}>{getTitleFromMetadata(trackMetadata)}</Card.Text>
                    <Card.Text style={artistStyle}>{getArtistsFromMetadata(trackMetadata, ', ')}</Card.Text>
                </Container>
            </Card.Body>
            :<Card.Body style={defaultBodyStyle}>
                <Card.Img variant="top" src={defaultImage} style={defaultImageStyle}/>
                <Placeholder as={Card.Text} animation="wave" style={placeholderStyle}>
                    <Placeholder bg="light" style={{ width: 180, marginBottom: 8 }}/>
                    <Placeholder bg="light" style={{ width: 100 }}/>
                </Placeholder>
            </Card.Body>
        }
         </Button>
    </>
}