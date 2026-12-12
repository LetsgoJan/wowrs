import type { IncomingMessage } from "node:http";
import { describe, it, expect } from "vitest";
import { clientIp } from "./clientIp";

function request(headers: Record<string, string>, remoteAddress?: string): IncomingMessage {
  return { headers, socket: { remoteAddress } } as unknown as IncomingMessage;
}

describe("clientIp", () => {
  it("uses Fly's header behind the Fly proxy", () => {
    expect(clientIp(request({ "fly-client-ip": "203.0.113.7" }, "172.16.0.2"), true)).toBe("203.0.113.7");
  });

  it("uses the socket's address when not behind Fly, so the header cannot be faked", () => {
    expect(clientIp(request({ "fly-client-ip": "203.0.113.7" }, "127.0.0.1"), false)).toBe("127.0.0.1");
  });

  it("falls back to the socket's address without the header", () => {
    expect(clientIp(request({}, "::1"), true)).toBe("::1");
    expect(clientIp(request({}), false)).toBe("unknown");
  });
});
