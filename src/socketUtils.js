const { getAllSocketConnectionIdsForSession } = require("./SQL");

async function broadcastToAllClients(sessionToken, message, payload) {
    const clientSocketIds = await getAllSocketConnectionIdsForSession(sessionToken);
    for (const client of clientSocketIds) {
        global.io.to(client.socketConnectionId).emit(message, payload);
    }
}

module.exports = { broadcastToAllClients }