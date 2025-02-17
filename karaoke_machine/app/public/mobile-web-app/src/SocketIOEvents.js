import { useContext } from "react";
import GlobalVariablesContext from "./contexts/GlobalVariablesContext";
import KaraokeQueueContext from "./contexts/KaraokeQueueContext";

export function setupSocketEvents(socket, setConnectionStatusCallback, setErrorStatusCallback) {

    socket.on('NewScene', function (res) {
        if (DEBUG_MODE) console.log("Module response received!", res);
        CURRENTMODULE = res.scene;
        ERRFLAG = res.errFlag;
        ERRMSG = res.errMsg;
        MODULEREADY = true;
        REQUESTSTATUS = "resolved";
    });

    socket.on('KarokeQueueUpdate', res => {
        if (globalVars.devMode) console.log("Update to karaoke queue detected!", res);
        const [setGlobalVars] = useContext(GlobalVariablesContext);
    });

}