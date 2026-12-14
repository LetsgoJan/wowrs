import { describe, it, expect } from "vitest";
import { RECALL_SOUNDS, SOUNDS, SOUND_IDS } from "./sounds";
import type { SoundOut } from "./synth";

/** Records the tones and noise of a recipe. */
function parts(id: (typeof SOUND_IDS)[number]) {
  const list: { at: number; duration: number; volume: number; freqs: number[] }[] = [];
  const out: SoundOut = {
    tone: (o) => list.push({ at: o.at ?? 0, duration: o.duration, volume: o.volume ?? 0.3, freqs: [o.freq, o.freqEnd ?? o.freq] }),
    noise: (o) => list.push({ at: o.at ?? 0, duration: o.duration, volume: o.volume ?? 0.3, freqs: [o.freq ?? 1000, o.freqEnd ?? o.freq ?? 1000] }),
  };
  SOUNDS[id](out);
  return list;
}

/** The spell unlock goes on as long as its animation, so it has more and longer parts than the others. */
const LIMITS = { parts: 5, seconds: 1 };
const UNLOCK_LIMITS = { parts: 60, seconds: 3 };
/** The bell on the cape rings on for a while. */
const TOLL_LIMITS = { parts: 5, seconds: 3 };
/** The last note of a step of a recall rings on into the next step. */
const RECALL_LIMITS = { parts: 4, seconds: 1.5 };

describe("sound recipes", () => {
  it("every sound is a few short, audible parts that are not too loud", () => {
    for (const id of SOUND_IDS) {
      const p = parts(id);
      const limits = id === "spellUnlock" ? UNLOCK_LIMITS : id === "toll" ? TOLL_LIMITS : RECALL_SOUNDS.includes(id) ? RECALL_LIMITS : LIMITS;
      expect(p.length, id).toBeGreaterThanOrEqual(1);
      expect(p.length, id).toBeLessThanOrEqual(limits.parts);
      for (const part of p) {
        expect(part.at + part.duration, id).toBeLessThanOrEqual(limits.seconds);
        expect(part.duration, id).toBeGreaterThan(0);
        expect(part.volume, id).toBeGreaterThan(0);
        expect(part.volume, id).toBeLessThanOrEqual(0.6);
        for (const f of part.freqs) {
          expect(f, id).toBeGreaterThanOrEqual(40);
          expect(f, id).toBeLessThanOrEqual(8000);
        }
      }
    }
  });

  it("a recall is one run of notes upwards, evenly over its three seconds", () => {
    const notes = RECALL_SOUNDS.flatMap((id, step) => parts(id).map((p) => ({ at: step + p.at, freq: p.freqs[0] })));
    expect(notes.map((n) => n.at)).toEqual(Array.from({ length: 12 }, (_, i) => i / 4));
    for (let i = 1; i < notes.length; i++) expect(notes[i].freq).toBeGreaterThan(notes[i - 1].freq);
  });

  it("the level up is three rising notes", () => {
    const freqs = parts("levelUp").map((p) => p.freqs[0]);
    expect(freqs).toHaveLength(3);
    expect([...freqs].sort((a, b) => a - b)).toEqual(freqs);
  });
});
