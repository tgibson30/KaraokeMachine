import config from "../../../../shared/client_config.json" with { type: 'json' };
import { Button, Card } from "react-bootstrap";
import { Icon } from "@iconify/react";

export default function ErrorOverlay({header, body, warning, close}) {
    const cardStyle = {
        width: '90%',
        maxWidth: '400px',
        alignSelf: 'center',
        position: 'fixed',
        background: '#222222',
        marginTop: 95,
        borderColor: 'grey'
    }

    const headingStyle = {
        fontSize: 24,
        color: 'white',
        marginBottom: 20,
        marginTop: 10
    }

    const textStyle = {
        fontSize: 16,
        fontWeight: 100,
        padding: 0,
        color: 'white'
    }

    const buttonStyle = {
        color: config.tertiary_color,
        background: 'none',
        border: 'none'
    }

    return <>
         <Card style={cardStyle}>
            <Card.Body>
                <Icon color={warning?'#FED000':config.tertiary_color} icon={warning?"clarity:warning-line":"clarity:error-line"} width="60" height="60" />
                <Card.Title style={headingStyle}>{header}</Card.Title>
                <Card.Text style={textStyle}>{body}</Card.Text>
                <Button className="btn-primary" size="md" style={buttonStyle} onClick={close}>Close</Button>
            </Card.Body>
         </Card>
    </>
}