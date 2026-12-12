const mongoose = require('mongoose');
const { Server } = require('socket.io'); // docs: https://socket.io/docs/v4/

let io = null;

// Start Socket.IO on the same server as Express.
// Each browser tells us which beach it is viewing, and joins that beach's "room".
const initSocket = (httpServer) => {
    io = new Server(httpServer);

    io.on('connection', (socket) => {
        socket.on('watchBeach', (beachId) => {
            // Leave the previous beach's room (every socket is also in a room named after its own id)
            for (const room of socket.rooms) {
                if (room !== socket.id) {
                    socket.leave(room);
                }
            }

            if (typeof beachId === 'string' && mongoose.isValidObjectId(beachId)) {
                socket.join(`beach:${beachId}`);
            }
        });
    });

    return io;
};

// Send an event to everyone currently viewing a beach.
// Events used: 'report:created', 'report:updated', 'report:deleted'
const emitToBeach = (beachId, event, data) => {
    if (io) {
        io.to(`beach:${beachId}`).emit(event, data);
    }
};

module.exports = { initSocket, emitToBeach };
