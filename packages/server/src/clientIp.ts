import type { IncomingMessage } from "node:http";

/**
 * The IP address of the player behind a connection. On Fly.io the connection comes from Fly's
 * proxy, which puts the real address in the Fly-Client-IP header (and overwrites any value the
 * client sent). Elsewhere the header could be faked, so the socket's address is used.
 */
export function clientIp(req: IncomingMessage, behindFlyProxy: boolean): string {
  const header = req.headers["fly-client-ip"];
  if (behindFlyProxy && typeof header === "string" && header.trim() !== "") return header.trim();
  return req.socket.remoteAddress ?? "unknown";
}
