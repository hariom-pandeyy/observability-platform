"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const socket_io_client_1 = require("socket.io-client");
const socket = (0, socket_io_client_1.io)("https://observability-platform-xzrf.onrender.com");
socket.on("connect", () => {
    console.log("Connected to server:", socket.id);
});
socket.on("monitor:update", (data) => {
    console.log("Realtime update:", data);
});
socket.on("disconnect", () => {
    console.log("Disconnected");
});
//# sourceMappingURL=test-socket.js.map