import { DEBUG_MODE, URL } from "../../../config.js";

export class ServerRequestHandler {
    sessionToken = "";
    clientId = "";
    status = "pending";
    errMsg = undefined;

    constructor(document,clientType) {
        fetch(URL, {
            method: "POST",
            body: JSON.stringify({
                clientId: this.getClientIdCookie(document),
                sessionToken: "",
                clientType: clientType
            })
        })
        .then(res => {
            if (res.status === 200 || res.status === 304) {
                return res.json();
            }
            else {
                throw new Error();
            }
        })
        .then(data => {
            this.clientId = data.clientId;
            this.setClientIdCookie(data.clientId);
            this.sessionToken = data.sessionToken;
            this.status = "resolved";

            if (DEBUG_MODE) console.log("Client ID: " + this.getClientId(), "Session Token: " + this.getSessionToken());
        })
        .catch(err => {
            this.errMsg = "Error communicating with the server: " + err;
            console.log(this.errMsg);
            this.status = "error";
        })
    }

    getClientIdCookie(document) {
        let coookieName = "karaokemachine=";
        let decodedCookie = decodeURIComponent(document.cookie);
        let cookiearray = decodedCookie.split(';');
        for(let i = 0; i < cookiearray.length; i++) {
            let cookie = cookiearray[i];
            while (cookie.charAt(0) == ' ') {
                cookie = cookie.substring(1);
            }
            if (cookie.indexOf(coookieName) == 0) {
                return cookie.substring(coookieName.length, cookie.length);
            }
        }
        return "";
    }

    setClientIdCookie(clientId) {
        const d = new Date();
        d.setTime(d.getTime() + (24*60*60*1000)); // expires after 1 day
        let expires = "expires="+ d.toUTCString();
        //document.cookie = "karaokemachine=" + clientId + ";" + expires + ";path=/";
        document.cookie = "karaokemachine=" + clientId + ";" + "path=/";
    }

    getSessionToken() {
        return this.sessionToken;
    }

    getClientId() {
        return this.clientId;
    }

    getStatus() {
        return this.status;
    }

    error() {
        return this.errMsg;
    }

}