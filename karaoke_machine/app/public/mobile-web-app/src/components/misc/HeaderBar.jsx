import { useEffect, useState } from "react";
import { loadSessionVariables } from "../../../../shared/sessionVariableUtils";
import UserIcon from "./UserIcon";

export default function HeaderBar({header}) {
    const [userData, setUserData] = useState(undefined);

    const headerStyle = {
        alignContent: 'center',
        position: 'fixed',
        width: '100%',
        left: '50%',
        transform: 'translate(-50%, 0)',
        maxWidth: 450,
        zIndex: 9999,
        backgroundImage: 'linear-gradient(rgba(6,0,28,1) 80%, rgba(6,0,28,0))'
    }

    const headerIconStyle = {
        position: 'relative',
        height: 0,
        justifySelf: 'left',
        top: -50, right: '-90%'
    }

    const titleStyle = {
        fontSize: 24,
        paddingTop: 15,
        paddingBottom: 10,
        paddingRight: 20,
        marginLeft: 'auto',
        marginRight: 'auto'
    }

    useEffect(() => {
        const savedSessionVars = loadSessionVariables();
        if (savedSessionVars?.name && savedSessionVars?.iconColor) setUserData({name: savedSessionVars.name, imageSrc: savedSessionVars.imageSrc, iconColor: savedSessionVars.iconColor});
    },[]);

    return  <>
        <div style={{width: '100%', alignContent:'center'}}>
            <div style={headerStyle}>
                <h1 style={titleStyle}>{header}</h1>
                {userData?<div style={headerIconStyle}><UserIcon userData={userData} size={72}/></div>:<></>}
            </div>
        </div>
    </>
}