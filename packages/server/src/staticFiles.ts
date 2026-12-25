import { extname, resolve, sep } from "node:path";

/** Content types for the files a Vite build produces. Anything else is served as binary. */
const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

/** Is this file text, that gets a lot smaller by compressing it? Pictures and fonts are compressed already. */
export function isCompressible(file: string): boolean {
  return /^(text\/|application\/json|image\/svg)/.test(contentTypeFor(file));
}

/**
 * Maps a request URL to a file inside `root`, or null if the URL would point outside it.
 * "/" and paths ending in "/" map to index.html; the query string is ignored.
 */
export function resolveStaticPath(root: string, url: string): string | null {
  const base = resolve(root);
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(url, "http://localhost").pathname);
  } catch {
    return null; // malformed percent-encoding
  }
  if (pathname.includes("\0")) return null;
  if (pathname.endsWith("/")) pathname += "index.html";
  const file = resolve(base, "." + pathname);
  return file.startsWith(base + sep) ? file : null;
}

export function contentTypeFor(file: string): string {
  return CONTENT_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
}
