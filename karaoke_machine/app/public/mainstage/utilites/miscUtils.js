export async function asyncDelay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function generateRandomColor() {
    return '#' + Math.floor(Math.random()*16777215).toString(16);
}