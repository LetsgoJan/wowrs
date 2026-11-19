import { WebSocketServer } from "ws";
import { TICK_MS } from "@wowrs/shared";

const wss = new WebSocketServer({ port: 2567 });

wss.on("connection", (socket) => {
  console.log("speler verbonden");
  socket.send(JSON.stringify({ type: "welcome", tickMs: TICK_MS }));
});

console.log("server draait op ws://localhost:2567");