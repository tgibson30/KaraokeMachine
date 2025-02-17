export function getSessionTokenFromHTML() {
    const metas = document.getElementsByTagName('meta');
    let htmlSessionToken = "";

    // get sessionToken from the HTML document if there is one
    for (let i = 0; i < metas.length; i++) {
        if (metas[i].getAttribute("name") === "sessionToken") {
            htmlSessionToken = JSON.parse(metas[i].getAttribute('content')).sessionToken;
        }
    }

    return htmlSessionToken;
}