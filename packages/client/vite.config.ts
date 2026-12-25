import { defineConfig } from "vite";

// In development the client is served by Vite and the game server runs separately.
// Forwarding the WebSocket path lets the client always connect to its own host, as it does in production.
// Vite loads this file with plain Node, which cannot import @prymoris/shared (TypeScript source), so the
// values are repeated here; vite.config.test.ts checks that they match SERVER_PORT and WS_PATH.
export const DEV_SERVER_PORT = 2567;
export const DEV_WS_PATH = "/ws";

export default defineConfig({
  server: {
    proxy: {
      [DEV_WS_PATH]: { target: `ws://localhost:${DEV_SERVER_PORT}`, ws: true },
    },
  },
});
