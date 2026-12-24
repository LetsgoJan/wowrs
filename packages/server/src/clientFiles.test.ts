import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { createServer, request, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ClientFiles, chooseEncoding } from "./clientFiles";

describe("chooseEncoding", () => {
  it("takes brotli when the browser knows it, else gzip, else nothing", () => {
    expect(chooseEncoding("gzip, deflate, br, zstd")).toBe("br");
    expect(chooseEncoding("gzip, deflate")).toBe("gzip");
    expect(chooseEncoding("deflate")).toBeNull();
    expect(chooseEncoding(undefined)).toBeNull();
  });

  it("does not use what the browser refuses", () => {
    expect(chooseEncoding("br;q=0, gzip;q=0.5")).toBe("gzip");
    expect(chooseEncoding("br; q=0.0")).toBeNull();
  });
});

describe("ClientFiles", () => {
  const SCRIPT = "console.log('hello');\n".repeat(500);
  const FONT = Buffer.from([1, 2, 3, 4]);
  let root: string;
  let server: Server;

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), "client-files-"));
    mkdirSync(join(root, "assets"));
    writeFileSync(join(root, "index.html"), "<p>one</p>");
    writeFileSync(join(root, "assets", "a.js"), SCRIPT);
    writeFileSync(join(root, "assets", "f.woff2"), FONT);
    const files = new ClientFiles(root);
    server = createServer((req, res) => void files.handle(req, res));
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  });

  afterAll(async () => {
    await new Promise((done) => server.close(done));
    rmSync(root, { recursive: true });
  });

  /** A request whose answer is not unpacked, unlike that of fetch. */
  function get(path: string, encoding?: string, method = "GET"): Promise<{ status?: number; headers: IncomingHttpHeaders; body: Buffer }> {
    return new Promise((done, fail) => {
      const { port } = server.address() as AddressInfo;
      const headers = encoding ? { "Accept-Encoding": encoding } : {};
      request({ host: "127.0.0.1", port, path, method, headers, agent: false }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => done({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      })
        .on("error", fail)
        .end();
    });
  }

  it("sends a script compressed, also the second time", async () => {
    for (let i = 0; i < 2; i++) {
      const { status, headers, body } = await get("/assets/a.js", "gzip, br");
      expect([status, headers["content-encoding"], headers.vary]).toEqual([200, "br", "Accept-Encoding"]);
      expect(headers["content-type"]).toBe("text/javascript; charset=utf-8");
      expect(headers["cache-control"]).toContain("immutable");
      expect(Number(headers["content-length"])).toBe(body.length);
      expect(body.length).toBeLessThan(SCRIPT.length / 10);
      expect(brotliDecompressSync(body).toString()).toBe(SCRIPT);
    }
    const { headers, body } = await get("/assets/a.js", "gzip");
    expect(headers["content-encoding"]).toBe("gzip");
    expect(gunzipSync(body).toString()).toBe(SCRIPT);
  });

  it("sends it as it is to who cannot unpack it", async () => {
    const { headers, body } = await get("/assets/a.js");
    expect([headers["content-encoding"], headers.vary]).toEqual([undefined, "Accept-Encoding"]);
    expect(body.toString()).toBe(SCRIPT);
  });

  it("does not compress a font: it is compressed already", async () => {
    const { headers, body } = await get("/assets/f.woff2", "br");
    expect(headers["content-encoding"]).toBeUndefined();
    expect(body).toEqual(FONT);
  });

  it("sends the new page after a new build", async () => {
    expect(brotliDecompressSync((await get("/", "br")).body).toString()).toBe("<p>one</p>");
    writeFileSync(join(root, "index.html"), "<p>two</p>");
    utimesSync(join(root, "index.html"), new Date(), new Date(Date.now() + 5000));
    const { headers, body } = await get("/", "br");
    expect(headers["cache-control"]).toBe("no-cache");
    expect(brotliDecompressSync(body).toString()).toBe("<p>two</p>");
  });

  it("answers HEAD without the file, and refuses what is not there or not a GET", async () => {
    const head = await get("/assets/a.js", "br", "HEAD");
    expect([head.status, head.headers["content-encoding"], head.body.length]).toEqual([200, "br", 0]);
    expect((await get("/nothing.js", "br")).status).toBe(404);
    expect((await get("/assets", "br")).status).toBe(404);
    expect((await get("/", "br", "POST")).status).toBe(405);
  });
});
