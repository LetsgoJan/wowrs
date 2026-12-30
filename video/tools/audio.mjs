import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** What the voice-over tools share. Sound is mono, as samples from -1 to 1. */

export const VIDEO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FFMPEG = path.join(
  path.dirname(createRequire(import.meta.url).resolve("@remotion/compositor-win32-x64-msvc/package.json")),
  "ffmpeg.exe",
);

/** The sound of any recording (also a video). */
export function readSound(file, rate) {
  if (!existsSync(file)) throw new Error(`No such file: ${file}`);
  const wav = execFileSync(FFMPEG, ["-v", "error", "-i", file, "-vn", "-ac", "1", "-ar", String(rate), "-c:a", "pcm_s16le", "-f", "wav", "-"], {
    maxBuffer: 2 ** 30,
  });
  const raw = wav.subarray(wav.indexOf("data") + 8);
  return Float32Array.from({ length: raw.length >> 1 }, (_, i) => raw.readInt16LE(i * 2) / 32768);
}

export function writeWav(file, samples, rate) {
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples.length * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  writeFileSync(file, wav);
}

export const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
