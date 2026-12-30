import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { readSound, VIDEO, writeWav } from "./audio.mjs";

// node tools/voiceTakes.mjs <recording> [loudness in dB that counts as speech, -50] [from] [to]   (seconds: only this part of it)
// Lists every spoken piece of a recording: from when to when, and what is said (heard by Whisper, on this computer).

const RATE = 16000;
const WINDOW = RATE / 100;
/** Silence this long ends a piece, in windows of 10 ms. */
const SILENCE = 35;
const TOGETHER = 3;

const [recording, loudness = "-50", start = "0", end = "Infinity"] = process.argv.slice(2);
if (!recording) throw new Error("Usage: node tools/voiceTakes.mjs <recording> [dB]");
const sound = readSound(recording, RATE);

const pieces = [];
for (let w = Math.round(Number(start) * 100); (w + 1) * WINDOW <= sound.length && w < Number(end) * 100; w++) {
  let sum = 0;
  for (let i = w * WINDOW; i < (w + 1) * WINDOW; i++) sum += sound[i] ** 2;
  if (10 * Math.log10(sum / WINDOW + 1e-12) < Number(loudness)) continue;
  const last = pieces.at(-1);
  if (last && w - last.to < SILENCE) last.to = w + 1;
  else pieces.push({ from: w, to: w + 1 });
}
const spoken = pieces.filter((p) => p.to - p.from > 15);
if (spoken.length === 0) throw new Error("Nothing is spoken in this recording");

const folder = mkdtempSync(path.join(tmpdir(), "takes-"));
try {
  const files = spoken.map((p, i) => {
    // Whisper misses words without some silence around them.
    const said = sound.subarray(Math.max(0, p.from * WINDOW - RATE * 0.15), p.to * WINDOW + RATE * 0.25);
    const padded = new Float32Array(said.length + RATE * 2.5);
    padded.set(said, RATE * 0.5);
    const file = path.join(folder, `${i}.wav`);
    writeWav(file, padded, RATE);
    return file;
  });
  const whisper = path.join(VIDEO, ".cache", "whisper");
  // Loading the model takes long: every Whisper gets a share of the pieces, and a few run next to each other.
  await Promise.all(Array.from({ length: TOGETHER }, async (_, n) => {
    const share = files.filter((_, i) => i % TOGETHER === n);
    if (share.length === 0) return;
    await promisify(execFile)(path.join(whisper, "whisper-cli.exe"), ["-m", path.join(whisper, "small.en.bin"), "-t", "4", "-nt", "-otxt", ...share], { maxBuffer: 2 ** 28 });
  }));
  spoken.forEach((p, i) => {
    const text = readFileSync(`${files[i]}.txt`, "utf8");
    console.log(`${(p.from / 100).toFixed(2)} - ${(p.to / 100).toFixed(2)}  ${text.replace(/\s+/g, " ").trim()}`);
  });
} finally {
  rmSync(folder, { recursive: true });
}
