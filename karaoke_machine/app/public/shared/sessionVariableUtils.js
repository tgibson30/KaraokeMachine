export function saveSessionVariables(varObj) {
    for (const attr in varObj) {
        sessionStorage.setItem(attr,JSON.stringify(varObj[attr]));
    }
}

export function loadSessionVariables() {
    const sessionVars = {};
    for (let key of Object.keys(sessionStorage)) {
        sessionVars[key] = JSON.parse(sessionStorage.getItem(key));
    }
    return sessionVars;
}

export function clearSessionVariables(key) {
    const keys = Object.keys(sessionStorage);
    for (let currentKey of keys) {
        if (currentKey === key) sessionStorage.removeItem(currentKey);
    }
}

export function clearAllSessionVariables() {
    const keys = Object.keys(sessionStorage);
    for (let key of keys) {
        sessionStorage.removeItem(key);
    }
}