import { useContext } from "react";
import { Nav, Navbar } from "react-bootstrap";
import { NavLink } from "react-router-dom";
import GlobalVariablesContext from "../../contexts/GlobalVariablesContext";
import { Icon } from "@iconify/react";

export default function KaraokeNavbar(props) {
    const [config] = useContext(GlobalVariablesContext);
    //TODO: only show session master controls to session master

    function navLinkActiveStyling(isActive) {
        return {
            fontSize: 12,
            color: isActive?config.secondary_color:'grey',
            textDecoration: 'none',
            marginLeft: 20,
            marginRight: 20,
            fontWeight: 100
        }
    }

    function liveLinkActiveStyling(isActive) {
        console.log(isActive)
        return isActive?<Icon icon="iconamoon:lightning-2-fill" width="24" height="24" />:<Icon icon="material-symbols:bolt-outline-rounded" width="24" height="24" />
    }

    return <Navbar fixed="bottom" style={{backgroundColor: '#222222', width: '100%', justifySelf:'center'}}>
        <Nav className='m-auto'>
            <NavLink to="/" style={({isActive}) => navLinkActiveStyling(isActive)}><Icon icon="ei:navicon" width="24" height="24" /><p style={{margin: 0}}>Queue</p></NavLink>
            <NavLink to="/add-song" style={({isActive}) => navLinkActiveStyling(isActive)}><Icon icon="iconamoon:sign-plus-fill" width="24" height="24" /><p style={{margin: 0}}>Add Song</p></NavLink>
            <NavLink to="/live-event" style={({isActive}) => navLinkActiveStyling(isActive)}><Icon icon="material-symbols:bolt-outline-rounded" width="24" height="24" /><p style={{margin: 0}}>Live</p></NavLink>
            <NavLink to="/master-controls" style={({isActive}) => navLinkActiveStyling(isActive)}><Icon icon="oui:controls-horizontal" width="24" height="24" /><p style={{margin: 0}}>Controls</p></NavLink>
            <NavLink to="/info" style={({isActive}) => navLinkActiveStyling(isActive)}><Icon icon="mdi:information-variant-circle-outline" width="24" height="24" /><p style={{margin: 0}}>Info</p></NavLink>
        </Nav>
    </Navbar>
}

