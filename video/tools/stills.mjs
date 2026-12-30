import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { VIDEO } from "./audio.mjs";

// node tools/stills.mjs <composition> <seconds> <seconds> ...
// Draws moments of a video next to each other in out/stills/<composition>.png, to check it without rendering all of it.

const require = createRequire(import.meta.url);
const { bundle } = require("@remotion/bundler");
const { selectComposition, renderStill } = require("@remotion/renderer");
const FPS = 60;

const [id, ...moments] = process.argv.slice(2);
if (!id || moments.length === 0) throw new Error("Usage: node tools/stills.mjs <composition> <seconds> ...");
const output = path.join(VIDEO, "out", "stills", `${id}.png`);
mkdirSync(path.dirname(output), { recursive: true });

const serveUrl = await bundle({ entryPoint: path.join(VIDEO, "src", "index.ts") });
const inputProps = { id, frames: moments.map((m) => Math.round(Number(m) * FPS)) };
const composition = await selectComposition({ serveUrl, id: "Sheet", inputProps });
await renderStill({ composition, serveUrl, inputProps, output, timeoutInMilliseconds: 120_000 });
console.log(output);
process.exit(0);
