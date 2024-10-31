import { saveSessionVariables } from "../shared/utilities.js";
import { DEBUG_MODE } from "../shared/settings.js";

export function setupSocketEvents(socket) {

    socket.on('InitializeResponse', function(res) {
        if (DEBUG_MODE) console.log("Initialize response received!", res);
        CLIENTID = res.clientId;
        SESSIONTOKEN = res.sessionToken;
        saveSessionVariables({clientId:res.clientId, sessionToken:res.sessionToken})
        REQUESTSTATUS = "resolved";
        INITIALIZED = true;
        
        if (CLIENTID && SESSIONTOKEN) {
            if (DEBUG_MODE) console.log("Session initialized successfully!");
        } else {
            ERRFLAG = true;
            ERRMSG = "Unable to initiate session with the server.";
            if (DEBUG_MODE) console.log(ERRMSG);
        }
    });

    socket.on('ModuleResponse', function(res) {
        if (DEBUG_MODE) console.log("Module response received!", res);
        CURRENTMODULE = res.module;
        saveSessionVariables({CURRENTMODULE:res.module});

        CONTINUEPROGRAM = res.continueProgram;
        ERRFLAG = res.errFlag;
        ERRMSG = res.errMsg;
        MODULEREADY = true;
        REQUESTSTATUS = "resolved";
    });

    socket.on('UserConnected', function(res) {
        if (DEBUG_MODE) console.log("A user connected! clientId: ", res.clientId);
        if (!USERLIST.some(user => user.clientId === res.clientId)) USERLIST.push({
            clientId: res.clientId,
            userData:JSON.parse(JSON.stringify(res.userData))
        });
        saveSessionVariables({USERLIST:USERLIST});
    });

    socket.on("StartSession", function(res) {
        if (DEBUG_MODE) console.log("Start session request recieved");
        RUNSESSION = true;
        saveSessionVariables({RUNSESSION:RUNSESSION});
    });
}