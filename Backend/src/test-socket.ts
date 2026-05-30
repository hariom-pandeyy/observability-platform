import { io } from "socket.io-client";

const socket = io("http://localhost:5000");

socket.on("connect", () => {
  console.log("Connected to server:", socket.id);
});
socket.on("monitor:update", (data) => {
  console.log("Realtime update:", data);
});

socket.on("disconnect", () => {
  console.log("Disconnected");
});