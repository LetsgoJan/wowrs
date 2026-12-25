import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contentTypeFor, resolveStaticPath } from "./staticFiles";

const root = resolve("some", "dist");

describe("resolveStaticPath", () => {
  it("maps the root to index.html", () => {
    expect(resolveStaticPath(root, "/")).toBe(join(root, "index.html"));
  });

  it("maps a file path inside the root and ignores the query string", () => {
    expect(resolveStaticPath(root, "/assets/index-abc.js?v=1")).toBe(join(root, "assets", "index-abc.js"));
  });

  it("maps a directory path to its index.html", () => {
    expect(resolveStaticPath(root, "/assets/")).toBe(join(root, "assets", "index.html"));
  });

  it("decodes percent-encoded characters", () => {
    expect(resolveStaticPath(root, "/my%20file.txt")).toBe(join(root, "my file.txt"));
  });

  it("never leaves the root", () => {
    for (const url of [
      "/../secret.txt",
      "/%2e%2e/secret.txt",
      "/..%2Fsecret.txt",
      "/assets/..%2F..%2Fsecret.txt",
      "/..%5Csecret.txt",
      "/%2e%2e%5C%2e%2e%5Csecret.txt",
    ]) {
      const file = resolveStaticPath(root, url);
      if (file !== null) expect(file.startsWith(root)).toBe(true);
      expect(file).not.toBe(resolve(root, "..", "secret.txt"));
    }
  });

  it("rejects the parent directory itself", () => {
    expect(resolveStaticPath(root, "/..%2F")).toBeNull();
  });

  it("rejects malformed encoding and null bytes", () => {
    expect(resolveStaticPath(root, "/%E0%A4%A")).toBeNull();
    expect(resolveStaticPath(root, "/index.html%00.js")).toBeNull();
  });
});

describe("contentTypeFor", () => {
  it("knows the types a Vite build produces", () => {
    expect(contentTypeFor("index.html")).toBe("text/html; charset=utf-8");
    expect(contentTypeFor("app.JS")).toBe("text/javascript; charset=utf-8");
    expect(contentTypeFor("style.css")).toBe("text/css; charset=utf-8");
    expect(contentTypeFor("manifest.webmanifest")).toBe("application/manifest+json; charset=utf-8");
  });

  it("falls back to binary", () => {
    expect(contentTypeFor("data.bin")).toBe("application/octet-stream");
  });
});
