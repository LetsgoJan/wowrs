/**
 * Makes sounds in code with the Web Audio API (see Audio in docs/DESIGN.md): tones and filtered
 * noise, each with a short fade in and a fade out to silence. There are no sound files.
 */

/** What a sound recipe is made of. Times are in seconds from the start of the sound. */
export interface SoundOut {
  /** A tone of `freq` Hz (gliding to `freqEnd`), `duration` long, starting at `at`. */
  tone(o: { freq: number; freqEnd?: number; duration: number; at?: number; volume?: number; wave?: OscillatorType; attack?: number }): void;
  /** Noise through a filter at `freq` Hz (gliding to `freqEnd`), `duration` long, starting at `at`. */
  noise(o: { duration: number; at?: number; volume?: number; filter?: BiquadFilterType; freq?: number; freqEnd?: number; attack?: number }): void;
}

export type SoundRecipe = (out: SoundOut) => void;

/** Everything together is this loud, so several sounds at once do not clip. */
const MASTER_VOLUME = 0.5;
const SILENT = 0.0001;

export class Synth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  /** Starts the sound; must be called from a click (browsers only play sound after one). */
  start(): void {
    if (typeof AudioContext === "undefined") return;
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
  }

  /** Plays a sound at `gain` (0 to 1) and `pan` (-1 left to 1 right). Does nothing before start. */
  play(recipe: SoundRecipe, gain = 1, pan = 0): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    const output = ctx.createGain();
    output.gain.value = gain * MASTER_VOLUME;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    output.connect(panner).connect(ctx.destination);
    const now = ctx.currentTime;

    const envelope = (start: number, duration: number, volume: number, attack: number) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(SILENT, start);
      g.gain.exponentialRampToValueAtTime(Math.max(volume, SILENT * 2), start + attack);
      g.gain.exponentialRampToValueAtTime(SILENT, start + duration);
      g.connect(output);
      return g;
    };

    recipe({
      tone: ({ freq, freqEnd, duration, at = 0, volume = 0.3, wave = "sine", attack = 0.005 }) => {
        const start = now + at;
        const osc = ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, start);
        if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
        osc.connect(envelope(start, duration, volume, attack));
        osc.start(start);
        osc.stop(start + duration + 0.05);
      },
      noise: ({ duration, at = 0, volume = 0.3, filter = "lowpass", freq = 1000, freqEnd, attack = 0.005 }) => {
        const start = now + at;
        const source = ctx.createBufferSource();
        source.buffer = this.noise(ctx);
        source.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = filter;
        f.frequency.setValueAtTime(freq, start);
        if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
        source.connect(f).connect(envelope(start, duration, volume, attack));
        source.start(start);
        source.stop(start + duration + 0.05);
      },
    });
  }

  /** One second of white noise, made once. */
  private noise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }
}
