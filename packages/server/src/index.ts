import { randomUUID } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import { SERVER_PORT, TICK_MS, WS_PATH, parseClientMessage, type ServerMessage } from "@wowrs/shared";
import { World } from "./world";
import { handleMessage } from "./handleMessage";
import { contentTypeFor, resolveStaticPath } from "./staticFiles";

/** No client message comes near this; it stops anyone from filling memory with huge messages. */
const MAX_MESSAGE_BYTES = 4096;
/** The built client (npm run build), served when present. In development Vite serves it instead. */
const CLIENT_DIST = resolve(import.meta.dirname, "../../client/dist");
/** Hosting platforms such as Fly.io pass the port to listen on in PORT. */
const port = Number(process.env.PORT) || SERVER_PORT;

const world = new World();
world.spawnNpcs();
world.spawnWizards();
const options = { debug: process.env.NODE_ENV !== "production" };
const sockets = new Map<string, WebSocket>();

function send(socket: WebSocket, msg: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

const httpServer = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405).end();
    return;
  }
  const file = resolveStaticPath(CLIENT_DIST, req.url ?? "/");
  let isFile = false;
  try {
    isFile = file !== null && statSync(file).isFile();
  } catch {
    // missing file
  }
  if (!file || !isFile) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
    return;
  }
  res.writeHead(200, {
    "Content-Type": contentTypeFor(file),
    // Vite puts a content hash in the names of files under assets/, so those never change.
    "Cache-Control": req.url?.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
  });
  if (req.method === "HEAD") res.end();
  else createReadStream(file).pipe(res);
});

const wss = new WebSocketServer({ server: httpServer, path: WS_PATH, maxPayload: MAX_MESSAGE_BYTES });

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

  // A bad frame from a client (too large, malformed) emits an error; without a handler it crashes the server.
  // ws closes the socket itself, so the "close" handler below still cleans up.
  socket.on("error", (err) => console.log(`connection error: ${err.message}`));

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

httpServer.listen(port, () => {
  const debug = options.debug ? " (debug features enabled)" : "";
  console.log(`server running on http://localhost:${port}, WebSocket on ${WS_PATH}${debug}`);
});
