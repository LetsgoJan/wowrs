import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { SERVER_PORT, TICK_MS, parseClientMessage, type ServerMessage } from "@wowrs/shared";
import { World } from "./world";
import { handleMessage } from "./handleMessage";

const world = new World();
world.spawnNpcs();
world.spawnWizards();
const options = { debug: process.env.NODE_ENV !== "production" };
const sockets = new Map<string, WebSocket>();

function send(socket: WebSocket, msg: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

const wss = new WebSocketServer({ port: SERVER_PORT });

wss.on("connection", (socket) => {
  const id = randomUUID();
  sockets.set(id, socket);

  socket.on("message", (data) => {
    const msg = parseClientMessage(data.toString());
    if (!msg) return;
    const reply = handleMessage(world, id, msg, options);
    if (reply) send(socket, reply);
    if (reply?.type === "joined") console.log(`player joined (${sockets.size} connections)`);
  });

  socket.on("close", () => {
    sockets.delete(id);
    world.removePlayer(id);
  });
});

let last = performance.now();
setInterval(() => {
  const now = performance.now();
  world.tick(now - last);
  last = now;

  for (const id of world.takeDeaths()) {
    const socket = sockets.get(id);
    if (socket) send(socket, { type: "died" });
  }

  const { shots, hits } = world.takeBulletEvents();
  const state = JSON.stringify({ type: "state", time: world.time, balls: world.snapshot(), shots, hits } satisfies ServerMessage);
  for (const [id, socket] of sockets) {
    if (world.hasBall(id) && socket.readyState === WebSocket.OPEN) socket.send(state);
  }
}, TICK_MS);

console.log(`server running on ws://localhost:${SERVER_PORT}${options.debug ? " (debug features enabled)" : ""}`);
