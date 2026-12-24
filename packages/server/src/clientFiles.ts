import { readFile, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import { contentTypeFor, isCompressible, resolveStaticPath } from "./staticFiles";

/** The ways to compress a file, the best one first. */
const ENCODINGS = ["br", "gzip"] as const;
export type FileEncoding = (typeof ENCODINGS)[number];

/** Nearly as small as the best quality (11), in a fraction of the time. */
const BROTLI_QUALITY = 9;

const compress: Record<FileEncoding, (data: Buffer) => Promise<Buffer>> = {
  br: (data) => promisify(brotliCompress)(data, { params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY } }),
  gzip: (data) => promisify(gzip)(data),
};

/** The best way to compress for a browser that sent this Accept-Encoding header, or null when it knows none of them. */
export function chooseEncoding(header: string | undefined): FileEncoding | null {
  const accepted = new Set<string>();
  for (const part of (header ?? "").toLowerCase().split(",")) {
    const [name, ...params] = part.split(";").map((s) => s.trim());
    const refused = params.some((p) => /^q=0(\.0*)?$/.test(p));
    if (!refused) accepted.add(name);
  }
  return ENCODINGS.find((e) => accepted.has(e)) ?? null;
}

/**
 * Serves the built client over HTTP. Text (scripts, styles, the page) goes compressed, which makes it a few times
 * smaller. A file is compressed once, off the main thread so the game goes on, and then kept in memory.
 */
export class ClientFiles {
  private root: string;
  /** The compressed files, by encoding and path. `version` changes with the file (a new build while the server runs). */
  private compressed = new Map<string, { version: string; body: Promise<Buffer> }>();

  constructor(root: string) {
    this.root = root;
  }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }
    const file = resolveStaticPath(this.root, req.url ?? "/");
    const info = file === null ? null : await stat(file).catch(() => null);
    if (file === null || !info?.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    const compressible = isCompressible(file);
    const encoding = compressible ? chooseEncoding(req.headers["accept-encoding"]) : null;
    const body = await (encoding ? this.compressedFile(file, encoding, `${info.mtimeMs} ${info.size}`) : readFile(file));
    res.writeHead(200, {
      "Content-Type": contentTypeFor(file),
      "Content-Length": body.length,
      // Vite puts a content hash in the names of files under assets/, so those never change.
      "Cache-Control": req.url?.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      ...(compressible ? { Vary: "Accept-Encoding" } : {}),
      ...(encoding ? { "Content-Encoding": encoding } : {}),
    });
    res.end(req.method === "HEAD" ? undefined : body);
  }

  private compressedFile(file: string, encoding: FileEncoding, version: string): Promise<Buffer> {
    const key = `${encoding} ${file}`;
    const known = this.compressed.get(key);
    if (known?.version === version) return known.body;
    const body = readFile(file).then(compress[encoding]);
    this.compressed.set(key, { version, body });
    // What failed is not kept: the next request tries again.
    body.catch(() => this.compressed.delete(key));
    return body;
  }
}
