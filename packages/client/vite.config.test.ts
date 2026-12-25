import { describe, expect, it } from "vitest";
import { SERVER_PORT, WS_PATH } from "@prymoris/shared";
import { DEV_SERVER_PORT, DEV_WS_PATH } from "./vite.config";

describe("vite dev proxy", () => {
  it("forwards to the game server's port and WebSocket path from shared", () => {
    expect(DEV_SERVER_PORT).toBe(SERVER_PORT);
    expect(DEV_WS_PATH).toBe(WS_PATH);
  });
});
