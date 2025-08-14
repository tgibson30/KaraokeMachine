import config from "../../../../shared/client_config.json" with { type: 'json' };
import { useState } from "react";
import { Button, Card, Container, Form } from "react-bootstrap";
import { Icon } from "@iconify/react";
import { getAlbumArtURLFromMetadata, getArtistsFromMetadata, getTitleFromMetadata } from "../../../../shared/spotifyUtils";

export default function ErrorMessageOverlay({errorMessage, closeAction}) {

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

    const closeButtonStyle = {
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
                <Card.Text style={titleStyle}>{errorMessage}</Card.Text>
                <Container style={buttonContainerStyle}>
                    <Button className="btn-primary" size="md" style={closeButtonStyle} onClick={closeAction}>Close</Button>
                </Container>
            </Card.Body>
         </Card>
    </>
}