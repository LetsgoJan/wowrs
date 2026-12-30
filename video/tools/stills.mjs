import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { VIDEO } from "./audio.mjs";

// node tools/stills.mjs <composition> <seconds> <seconds> ...
// Draws moments of a video next to each other in out/stills/<composition>.png, to check it without rendering all of it.

const require = createRequire(import.meta.url);
const { bundle } = require("@remotion/bundler");
const { selectComposition, renderStill, openBrowser } = require("@remotion/renderer");

const [id, ...moments] = process.argv.slice(2);
if (!id || moments.length === 0) throw new Error("Usage: node tools/stills.mjs <composition> <seconds> ...");
const folder = path.join(VIDEO, "out", "stills", id);
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.join(VIDEO, "src", "index.ts") });
const browser = await openBrowser("chrome");
const composition = await selectComposition({ serveUrl, id, puppeteerInstance: browser });
let next = 0;
async function drawRest() {
  while (next < moments.length) {
    const n = next++;
    await renderStill({
      composition,
      serveUrl,
      puppeteerInstance: browser,
      frame: Math.round(Number(moments[n]) * composition.fps),
      scale: 360 / composition.width,
      output: path.join(folder, `${String(n).padStart(2, "0")}.png`),
    });
  }
}
await Promise.all([drawRest(), drawRest(), drawRest()]);
await browser.close({ silent: true });
execFileSync("powershell.exe", [
  "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(VIDEO, "tools", "contactSheet.ps1"), "-Folder", folder, "-Out", `${folder}.png`,
]);
console.log(`${folder}.png`);
process.exit(0);
