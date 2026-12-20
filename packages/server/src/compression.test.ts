import { describe, it, expect } from "vitest";
import { once } from "node:events";
import { WebSocket, WebSocketServer } from "ws";
import { COMPRESSION } from "./compression";

describe("compression", () => {
  it("makes repeating state messages much smaller on the wire", async () => {
    const server = new WebSocketServer({ port: 0, perMessageDeflate: COMPRESSION });
    await once(server, "listening");
    const port = (server.address() as { port: number }).port;
    const messages = Array.from({ length: 100 }, (_, i) =>
      JSON.stringify({ type: "state", mapId: "frelyord", time: 1000 + i * 50, changed: [{ id: "player-1", x: 3946.67 + i * 3.33, inputSeq: 600 + i * 3, vx: 200 }] }),
    );
    server.on("connection", (socket) => {
      for (const msg of messages) socket.send(msg);
    });
    const client = new WebSocket(`ws://localhost:${port}`);
    let received = 0;
    const done = new Promise<void>((resolve) => client.on("message", () => ++received === messages.length && resolve()));
    await once(client, "open");
    expect(client.extensions).toContain("permessage-deflate");
    const before = (client as unknown as { _socket: { bytesRead: number } })._socket.bytesRead;
    await done;
    const onWire = (client as unknown as { _socket: { bytesRead: number } })._socket.bytesRead - before;
    const raw = messages.reduce((sum, m) => sum + m.length, 0);
    expect(onWire).toBeLessThan(raw / 2);
    client.close();
    server.close();
  });
});
