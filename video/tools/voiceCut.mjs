import path from "node:path";
import { readJson, readSound, writeWav } from "./audio.mjs";

// node tools/voiceCut.mjs <cuts.json> <out.wav>
// Joins the chosen takes into one voice-over, all equally loud, and prints when each line starts and ends.
// cuts.json: [{ "file": "take.mp4", "from": 4.04, "to": 7.04, "pause": 0.35, "text": "..." }]
// (times in seconds, from voiceTakes; pause: the silence after the line; file: absolute, or relative to cuts.json)

const RATE = 48000;
/** A bit of sound kept before and after each line, in seconds. */
const BEFORE = 0.04;
const AFTER = 0.1;
const LOUDNESS = 0.1;

const [list, out] = process.argv.slice(2);
if (!list || !out) throw new Error("Usage: node tools/voiceCut.mjs <cuts.json> <out.wav>");
const sounds = new Map();
const joined = [new Float32Array(RATE * 0.1)];
let at = 0.1;
for (const { file, from, to, pause, text } of readJson(list)) {
  const source = path.resolve(path.dirname(list), file);
  if (!sounds.has(source)) sounds.set(source, readSound(source, RATE));
  const line = sounds.get(source).slice(Math.max(0, Math.round((from - BEFORE) * RATE)), Math.round((to + AFTER) * RATE));
  // Only the speech counts for the loudness, not the silence in it.
  let sum = 0;
  let count = 0;
  for (let i = 0; i + 480 <= line.length; i += 480) {
    const power = line.subarray(i, i + 480).reduce((s, v) => s + v * v, 0) / 480;
    if (power > 1e-4) {
      sum += power;
      count++;
    }
  }
  if (count === 0) throw new Error(`Nothing is spoken from ${from} to ${to} in ${file}`);
  const gain = Math.min(3, LOUDNESS / Math.sqrt(sum / count));
  const cut = line.map((v, i) => Math.tanh(v * gain * Math.min(1, i / 480, (line.length - 1 - i) / 960) * 1.1) / 1.1);
  const silence = new Float32Array(Math.round(Math.max(0, pause - BEFORE - AFTER) * RATE));
  console.log(`${(at + BEFORE).toFixed(2)} - ${(at + BEFORE + to - from).toFixed(2)}  ${text}`);
  joined.push(cut, silence);
  at += (cut.length + silence.length) / RATE;
}
const all = new Float32Array(joined.reduce((n, part) => n + part.length, 0));
let offset = 0;
for (const part of joined) {
  all.set(part, offset);
  offset += part.length;
}
writeWav(out, all, RATE);
console.log(`${out}: ${(all.length / RATE).toFixed(2)} s`);
