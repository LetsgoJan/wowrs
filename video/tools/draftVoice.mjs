import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { readJson, readSound, writeWav } from "./audio.mjs";

// node tools/draftVoice.mjs <script.json> <out.wav> [voice, "Microsoft David Desktop"] [speed from -10 to 10, 1]
// Reads a script aloud with a voice of Windows, as a stand-in until the real voice-over is recorded. Next to the sound it writes
// <out>.json: when every line starts and ends, in seconds.

const RATE = 48000;
/** Silence after a line without a pause of its own, in seconds. */
const PAUSE = 0.35;

const [script, out, voice = "Microsoft David Desktop", speed = "1"] = process.argv.slice(2);
if (!script || !out) throw new Error("Usage: node tools/draftVoice.mjs <script.json> <out.wav> [voice] [speed]");
const lines = readJson(script).flatMap(({ part, lines }) => lines.map((line) => ({ ...line, part })));

const folder = mkdtempSync(path.join(tmpdir(), "draft-"));
try {
  const list = path.join(folder, "lines.json");
  writeFileSync(list, JSON.stringify(lines.map((line, i) => ({ file: path.join(folder, `${i}.wav`), text: line.say ?? line.text }))));
  const speak = `
    Add-Type -AssemblyName System.Speech
    $speech = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $speech.SelectVoice($env:DRAFT_VOICE)
    $speech.Rate = [int]$env:DRAFT_SPEED
    $lines = Get-Content -Raw -Encoding UTF8 $env:DRAFT_LINES | ConvertFrom-Json
    foreach ($line in $lines) { $speech.SetOutputToWaveFile($line.file); $speech.Speak($line.text) }
    $speech.Dispose()`;
  execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", speak], {
    env: { ...process.env, DRAFT_LINES: list, DRAFT_VOICE: voice, DRAFT_SPEED: speed },
    stdio: ["ignore", "inherit", "inherit"],
  });

  const pieces = [];
  const times = [];
  let at = 0;
  lines.forEach((line, i) => {
    const sound = trimmed(readSound(path.join(folder, `${i}.wav`), RATE));
    const silence = new Float32Array(Math.round((line.pause ?? PAUSE) * RATE));
    times.push({ id: line.id, part: line.part, from: seconds(at), to: seconds(at + sound.length), text: line.text });
    pieces.push(sound, silence);
    at += sound.length + silence.length;
  });
  const all = new Float32Array(at);
  let offset = 0;
  for (const piece of pieces) {
    all.set(piece, offset);
    offset += piece.length;
  }
  mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  writeWav(out, all, RATE);
  writeFileSync(out.replace(/\.wav$/, ".json"), `${JSON.stringify(times, null, 2)}\n`);
  for (const t of times) console.log(`${t.from.toFixed(2).padStart(7)} - ${t.to.toFixed(2).padStart(7)}  ${t.id}`);
  console.log(`Length: ${seconds(at)} s`);
} finally {
  rmSync(folder, { recursive: true });
}

/** Without the silence that the voice leaves before and after a line. */
function trimmed(sound) {
  const loud = (v) => Math.abs(v) > 0.01;
  const from = sound.findIndex(loud);
  return sound.subarray(Math.max(0, from), sound.findLastIndex(loud) + 1);
}

function seconds(samples) {
  return Math.round((samples / RATE) * 100) / 100;
}
