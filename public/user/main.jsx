import React from "react";
import ReactDOM from 'react-dom/clien';

const metas = ReactDOM.getElementsByTagName('meta');
const sessionToken = "";

for (let i = 0; i < metas.length; i++) {
    if (metas[i].getAttribute("name") === "sessionToken") {
    sessionToken = metas[i].getAttribute('content');
    }
}

console.log(sessionToken);

ReactDOM.createRoot(document.getElementById('root')).render(
    <Base />
)
