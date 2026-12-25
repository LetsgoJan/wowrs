import { describe, expect, it } from "vitest";
import { serverUrl } from "./serverUrl";

describe("serverUrl", () => {
  it("uses ws on the page's own host and port for a plain http page", () => {
    expect(serverUrl({ protocol: "http:", host: "localhost:5173" })).toBe("ws://localhost:5173/ws");
  });

  it("uses wss for a page served over https", () => {
    expect(serverUrl({ protocol: "https:", host: "prymoris.fly.dev" })).toBe("wss://prymoris.fly.dev/ws");
  });
});
