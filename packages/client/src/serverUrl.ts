import { WS_PATH } from "@prymoris/shared";

/**
 * The game server's WebSocket URL: the host that served the page, on WS_PATH.
 * Pages served over https must use a secure WebSocket (wss).
 */
export function serverUrl(location: { protocol: string; host: string }): string {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}${WS_PATH}`;
}
