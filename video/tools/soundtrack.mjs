import { build } from "esbuild";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readSound, VIDEO, writeWav } from "./audio.mjs";

// node tools/soundtrack.mjs <folder of the short in src> <out.wav>
// Mixes the voice-over of a short with the sounds and the music that its sound.ts tells, made as the game makes its own (client/audio/synth.ts).

const RATE = 48000;
const SILENT = 0.0001;
const [short, out] = process.argv.slice(2);
if (!short || !out) throw new Error("Usage: node tools/soundtrack.mjs <short> <out.wav>");
const bundled = path.join(VIDEO, ".cache", `${short}-sound.mjs`);
await build({ entryPoints: [path.join(VIDEO, "src", short, "sound.ts")], outfile: bundled, bundle: true, format: "esm", platform: "node", logLevel: "error" });
const { SECONDS, VOICE, effects, music, silent = [], backwards = [] } = await import(pathToFileURL(bundled).href);
const LENGTH = Math.round(SECONDS * RATE);

let seed = 7;
const noise = Float32Array.from({ length: RATE }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1);
const glide = (from, to, v) => from * (to / from) ** v;
const WAVES = { sine: (p) => Math.sin(p * Math.PI * 2), triangle: (p) => 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5), square: (p) => (p % 1 < 0.5 ? 1 : -1), sawtooth: (p) => 2 * (p % 1) - 1 };

function render(cues) {
  const track = new Float32Array(LENGTH);
  for (const [start, recipe, gain] of cues) {
    const add = (at, duration, volume, attack, sample) => {
      const first = Math.round((start + at) * RATE);
      const count = Math.round(duration * RATE);
      for (let i = 0; i < count; i++) {
        const t = i / RATE;
        const loud = t < attack ? glide(SILENT, volume, t / attack) : glide(volume, SILENT, (t - attack) / (duration - attack));
        const v = sample(i / count) * loud * gain;
        if (first + i >= 0 && first + i < LENGTH) track[first + i] += v;
      }
    };
    recipe({
      tone({ freq, freqEnd = freq, duration, at = 0, volume = 0.3, wave = "sine", attack = 0.005 }) {
        let phase = 0;
        add(at, duration, volume, attack, (v) => WAVES[wave]((phase += glide(freq, freqEnd, v) / RATE)));
      },
      noise({ duration, at = 0, volume = 0.3, filter = "lowpass", freq = 1000, freqEnd = freq, attack = 0.005 }) {
        let [n, x1, x2, y1, y2] = [0, 0, 0, 0, 0];
        add(at, duration, volume, attack, (v) => {
          // The filter of the Web Audio API, with its usual width.
          const w = (2 * Math.PI * Math.min(glide(freq, freqEnd, v), RATE * 0.45)) / RATE;
          const [cos, alpha] = [Math.cos(w), Math.sin(w) / 2 / (filter === "bandpass" ? 1 : 10 ** (1 / 20))];
          const [b0, b1, b2] = filter === "bandpass" ? [alpha, 0, -alpha] : filter === "highpass" ? [(1 + cos) / 2, -1 - cos, (1 + cos) / 2] : [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
          const x = noise[n++ % RATE];
          const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / (1 + alpha);
          [x2, x1, y2, y1] = [x1, x, y1, y];
          return y;
        });
      },
    });
  }
  return track;
}
/** 1 in every part, with soft edges. */
const inside = (parts, t) => Math.max(0, ...parts.map(([from, to]) => Math.min(1, (t - from) / 0.05, (to - t) / 0.05)));

const voice = readSound(path.join(VIDEO, "public", "voice", VOICE), RATE);
const [effect, tune] = [render(effects), render(music)];
const mixed = new Float32Array(LENGTH);
const loud = { voice: 0, effects: 0, music: 0 };
let speaks = 0;
let peak = 0;
for (let i = 0; i < LENGTH; i++) {
  const t = i / RATE;
  // Everything else steps back while somebody speaks.
  speaks = Math.max(Math.abs(voice[i] ?? 0), speaks * (1 - 1 / (RATE * 0.12)));
  const room = 1 - 0.45 * Math.min(1, speaks / 0.12);
  const turned = backwards.find(([from, to]) => t >= from && t < to);
  const played = turned ? tune[Math.max(0, Math.round((2 * turned[0] - t) * RATE))] * 1.3 : tune[i] * (1 - 0.95 * inside(silent, t));
  const parts = { voice: (voice[i] ?? 0) * 1.25, effects: effect[i] * 0.45 * room, music: played * 0.26 * room };
  for (const [name, v] of Object.entries(parts)) loud[name] += v * v;
  const end = Math.min(1, (SECONDS - t) / 0.4);
  mixed[i] = Math.tanh((parts.voice + parts.effects + parts.music) * 1.05) * 0.95 * end;
  peak = Math.max(peak, Math.abs(mixed[i]));
}
writeWav(out, mixed, RATE);
for (const [name, sum] of Object.entries(loud)) console.log(`${name}: ${(10 * Math.log10(sum / LENGTH)).toFixed(1)} dB`);
console.log(`${out}: ${SECONDS} s, peak ${peak.toFixed(2)}`);
