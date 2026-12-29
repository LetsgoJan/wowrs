import type { Note } from "./tunes";

/** The instruments of the music, made in code (see Audio in docs/DESIGN.md). */

const LUTE_SECONDS = 3;
const LUTE_VOLUME = 0.2;
const FLUTE_VOLUME = 0.075;
const DRONE_VOLUME = 0.022;
const HARP_SECONDS = 4;
const HARP_VOLUME = 0.23;
const FIDDLE_VOLUME = 0.05;
const HORN_VOLUME = 0.1;
const BELLS_VOLUME = 0.095;
const DRUM_VOLUME = 0.2;
const SQUEEZEBOX_VOLUME = 0.055;
const REED_VOLUME = 0.075;
const PANPIPE_VOLUME = 0.085;
const CHOIR_VOLUME = 0.16;
const XYLOPHONE_VOLUME = 0.13;
const DEEP_DRUM_VOLUME = 0.2;
const REVERB_SECONDS = 2.4;
/** How much of the music comes back from the walls of the hall. */
const REVERB_VOLUME = 0.5;

/**
 * A plucked string (Karplus-Strong): a short burst of noise goes round and round and gets softer
 * and duller. Returns the sound and the exact frequency it has (a whole number of samples per
 * round is never exactly `freq`). `softness` (0 to 1) is how dull the pluck starts: a finger on a
 * lute, or brighter for a harp.
 */
export function pluck(freq: number, sampleRate: number, seconds: number, random: () => number, softness = 0.6): { samples: Float32Array<ArrayBuffer>; freq: number } {
  const period = Math.round(sampleRate / freq);
  const samples = new Float32Array(Math.round(sampleRate * seconds));
  // Soft noise, like a finger instead of a pick.
  let last = 0;
  for (let i = 0; i < period; i++) {
    last = last * softness + (random() * 2 - 1) * (1 - softness);
    samples[i] = last;
  }
  const mean = samples.subarray(0, period).reduce((sum, v) => sum + v, 0) / period;
  let peak = 0;
  for (let i = 0; i < period; i++) {
    samples[i] -= mean;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < period; i++) samples[i] /= peak;
  for (let i = period; i < samples.length; i++) {
    samples[i] = 0.4985 * (samples[i - period] + samples[Math.max(0, i - period - 1)]);
  }
  // To silence at the end, without a click.
  const fade = Math.round(sampleRate * 0.3);
  for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade;
  return { samples, freq: sampleRate / (period + 0.5) };
}

/** Plays notes into `output`, with some echo of a hall. */
export class Instruments {
  private ctx: BaseAudioContext;
  private output: AudioNode;
  private wet: AudioNode;
  private fluteWave: PeriodicWave;
  private reedWave: PeriodicWave;
  /** A second of noise: breath, and the skin of a drum. */
  private noise: AudioBuffer;
  /** The plucked strings already made, by instrument and frequency. */
  private strings = new Map<string, { buffer: AudioBuffer; freq: number }>();

  constructor(ctx: BaseAudioContext, output: AudioNode) {
    this.ctx = ctx;
    this.output = output;
    // Mostly the pure tone, with a little of the next ones: a wooden flute.
    this.fluteWave = ctx.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, 0.22, 0.1, 0.02]));
    // Mostly the odd tones: hollow and a little nasal, like a pipe with a reed.
    this.reedWave = ctx.createPeriodicWave(new Float32Array(10), new Float32Array([0, 1, 0.06, 0.55, 0.05, 0.3, 0.04, 0.14, 0.02, 0.06]));
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const noise = this.noise.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
    const reverb = ctx.createConvolver();
    reverb.buffer = hall(ctx);
    const level = ctx.createGain();
    level.gain.value = REVERB_VOLUME;
    reverb.connect(level).connect(output);
    this.wet = reverb;
  }

  /** Plays a note at `start` (time of the audio context), through `bus` (made by `bus()`). */
  play(note: Note, start: number, bus: AudioNode): void {
    this[note.instrument](note, start, bus);
  }

  /** A volume of its own for one tune, so it can fade out. */
  bus(): GainNode {
    const bus = this.ctx.createGain();
    bus.connect(this.output);
    bus.connect(this.wet);
    return bus;
  }

  private lute(note: Note, start: number, bus: AudioNode): void {
    this.string(note, start, bus, { seconds: LUTE_SECONDS, softness: 0.6, volume: LUTE_VOLUME, ring: 0.25 });
  }

  /** Brighter than the lute, and its strings ring on for longer. */
  private harp(note: Note, start: number, bus: AudioNode): void {
    this.string(note, start, bus, { seconds: HARP_SECONDS, softness: 0.35, volume: HARP_VOLUME, ring: 0.7 });
  }

  /** A plucked string; `ring`: how slowly it dies out after the note (s). */
  private string(note: Note, start: number, bus: AudioNode, { seconds, softness, volume, ring }: { seconds: number; softness: number; volume: number; ring: number }): void {
    const key = `${note.instrument} ${note.freq}`;
    let string = this.strings.get(key);
    if (!string) {
      const { samples, freq } = pluck(note.freq, this.ctx.sampleRate, seconds, Math.random, softness);
      const buffer = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      string = { buffer, freq };
      this.strings.set(key, string);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = string.buffer;
    source.playbackRate.value = note.freq / string.freq;
    const gain = this.ctx.createGain();
    // Set right away, not at `start`: the first sample could come before it at full volume (a click).
    gain.gain.value = volume * note.volume;
    gain.gain.setTargetAtTime(0, start + note.duration, ring);
    source.connect(gain).connect(bus);
    source.start(start);
    source.stop(start + note.duration + ring * 6);
  }

  private flute(note: Note, start: number, bus: AudioNode): void {
    const osc = this.ctx.createOscillator();
    osc.setPeriodicWave(this.fluteWave);
    osc.frequency.value = note.freq;
    // Long notes start to tremble a little.
    const vibrato = this.ctx.createOscillator();
    vibrato.frequency.value = 4.8;
    const depth = this.ctx.createGain();
    depth.gain.setValueAtTime(0, start);
    depth.gain.setTargetAtTime(note.freq * 0.004, start + 0.35, 0.3);
    vibrato.connect(depth).connect(osc.frequency);

    const gain = this.ctx.createGain();
    const end = start + note.duration;
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(FLUTE_VOLUME * note.volume, start + 0.09);
    gain.gain.setTargetAtTime(FLUTE_VOLUME * note.volume * 0.75, start + 0.09, 0.5);
    gain.gain.setTargetAtTime(0, end - 0.08, 0.06);
    osc.connect(gain).connect(bus);
    for (const o of [osc, vibrato]) {
      o.start(start);
      o.stop(end + 0.5);
    }
  }

  /** A bowed string: a rough tone in a wooden body, that swells and trembles. */
  private fiddle(note: Note, start: number, bus: AudioNode): void {
    const end = start + note.duration;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(FIDDLE_VOLUME * note.volume * 0.8, start + 0.12);
    gain.gain.linearRampToValueAtTime(FIDDLE_VOLUME * note.volume, start + Math.max(0.13, note.duration * 0.5));
    gain.gain.setTargetAtTime(0, end - 0.06, 0.08);
    const dull = this.ctx.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 2200;
    const body = this.ctx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 480;
    body.Q.value = 1.2;
    body.gain.value = 5;
    dull.connect(body).connect(gain).connect(bus);
    const vibrato = this.ctx.createOscillator();
    vibrato.frequency.value = 5.4;
    const depth = this.ctx.createGain();
    depth.gain.setValueAtTime(0, start);
    depth.gain.setTargetAtTime(note.freq * 0.005, start + 0.25, 0.25);
    vibrato.connect(depth);
    vibrato.start(start);
    vibrato.stop(end + 0.6);
    for (const detune of [-3, 3]) {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = note.freq;
      osc.detune.value = detune;
      depth.connect(osc.frequency);
      osc.connect(dull);
      osc.start(start);
      osc.stop(end + 0.6);
    }
  }

  /** A horn far away: round, and brighter in the middle of a note than at its start. */
  private horn(note: Note, start: number, bus: AudioNode): void {
    const end = start + note.duration;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = note.freq;
    const bright = this.ctx.createBiquadFilter();
    bright.type = "lowpass";
    bright.frequency.setValueAtTime(note.freq * 1.2, start);
    bright.frequency.linearRampToValueAtTime(note.freq * 3.5, start + 0.16);
    bright.frequency.setTargetAtTime(note.freq * 2.2, start + 0.16, 0.4);
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(HORN_VOLUME * note.volume, start + 0.1);
    gain.gain.setTargetAtTime(HORN_VOLUME * note.volume * 0.8, start + 0.1, 0.4);
    gain.gain.setTargetAtTime(0, end - 0.08, 0.07);
    osc.connect(bright).connect(gain).connect(bus);
    osc.start(start);
    osc.stop(end + 0.6);
  }

  /** Small bells of glass: pure tones that die out one by one, the high ones first. */
  private bells(note: Note, start: number, bus: AudioNode): void {
    for (const { ratio, volume, ring } of [
      { ratio: 1, volume: 1, ring: 1.1 },
      { ratio: 2, volume: 0.35, ring: 0.7 },
      { ratio: 3.01, volume: 0.16, ring: 0.35 },
      { ratio: 5.43, volume: 0.07, ring: 0.12 },
    ]) {
      const osc = this.ctx.createOscillator();
      osc.frequency.value = note.freq * ratio;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(BELLS_VOLUME * note.volume * volume, start + 0.006);
      gain.gain.setTargetAtTime(0, start + 0.006, ring);
      osc.connect(gain).connect(bus);
      osc.start(start);
      osc.stop(start + ring * 7);
    }
  }

  /** A big frame drum, hit with a soft stick: the tone falls a little. */
  private drum(note: Note, start: number, bus: AudioNode): void {
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(note.freq * 1.7, start);
    osc.frequency.exponentialRampToValueAtTime(note.freq, start + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(DRUM_VOLUME * note.volume, start + 0.008);
    gain.gain.setTargetAtTime(0, start + 0.008, 0.13);
    osc.connect(gain).connect(bus);
    osc.start(start);
    osc.stop(start + 1);
  }

  /** A squeezebox: two rows of reeds that are not quite the same, so it shimmers, with air pushed in at the start of a note. */
  private squeezebox(note: Note, start: number, bus: AudioNode): void {
    const end = start + note.duration;
    const gain = this.swell(start, end, SQUEEZEBOX_VOLUME * note.volume, 0.05, 0.05);
    const box = this.ctx.createBiquadFilter();
    box.type = "lowpass";
    box.frequency.setValueAtTime(1500, start);
    box.frequency.linearRampToValueAtTime(2600, start + 0.12);
    box.connect(gain).connect(bus);
    for (const { ratio, detune, volume } of [
      { ratio: 1, detune: -6, volume: 1 },
      { ratio: 1, detune: 6, volume: 1 },
      { ratio: 0.5, detune: 0, volume: 0.5 },
    ]) {
      const level = this.ctx.createGain();
      level.gain.value = volume;
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = note.freq * ratio;
      osc.detune.value = detune;
      osc.connect(level).connect(box);
      osc.start(start);
      osc.stop(end + 0.5);
    }
  }

  /** A pipe with a reed: low and hollow, it slides up into its note. */
  private reed(note: Note, start: number, bus: AudioNode): void {
    const end = start + note.duration;
    const osc = this.ctx.createOscillator();
    osc.setPeriodicWave(this.reedWave);
    osc.frequency.setValueAtTime(note.freq * 0.965, start);
    osc.frequency.linearRampToValueAtTime(note.freq, start + 0.12);
    this.tremble(osc, note.freq * 0.005, 5, start, end);
    osc.connect(this.swell(start, end, REED_VOLUME * note.volume, 0.08, 0.06)).connect(bus);
    osc.start(start);
    osc.stop(end + 0.5);
  }

  /** Pan pipes: a pure tone with a lot of breath, the most at the start. */
  private panpipe(note: Note, start: number, bus: AudioNode): void {
    const end = start + note.duration;
    const gain = this.swell(start, end, PANPIPE_VOLUME * note.volume, 0.06, 0.09);
    gain.connect(bus);
    for (const { ratio, volume } of [
      { ratio: 1, volume: 1 },
      { ratio: 3, volume: 0.07 },
    ]) {
      const level = this.ctx.createGain();
      level.gain.value = volume;
      const osc = this.ctx.createOscillator();
      osc.frequency.value = note.freq * ratio;
      this.tremble(osc, note.freq * ratio * 0.003, 4.4, start, end);
      osc.connect(level).connect(gain);
      osc.start(start);
      osc.stop(end + 0.7);
    }
    const breath = this.ctx.createBufferSource();
    breath.buffer = this.noise;
    breath.loop = true;
    const pipe = this.ctx.createBiquadFilter();
    pipe.type = "bandpass";
    pipe.frequency.value = note.freq * 2;
    pipe.Q.value = 3;
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(1.1, start);
    level.gain.setTargetAtTime(0.25, start + 0.05, 0.08);
    breath.connect(pipe).connect(level).connect(gain);
    breath.start(start);
    breath.stop(end + 0.7);
  }

  /** Low voices that sing "oh": a few singers who are not quite together, through the two tones of a mouth. */
  private choir(note: Note, start: number, bus: AudioNode): void {
    const end = start + note.duration;
    const gain = this.swell(start, end, CHOIR_VOLUME * note.volume, Math.min(0.45, note.duration * 0.4), 0.22);
    gain.connect(bus);
    const throat = this.ctx.createGain();
    for (const { freq, q, volume } of [
      { freq: 430, q: 2.5, volume: 1 },
      { freq: 820, q: 5, volume: 0.45 },
    ]) {
      const mouth = this.ctx.createBiquadFilter();
      mouth.type = "bandpass";
      mouth.frequency.value = freq;
      mouth.Q.value = q;
      const level = this.ctx.createGain();
      level.gain.value = volume;
      throat.connect(mouth).connect(level).connect(gain);
    }
    for (const { detune, vibrato } of [
      { detune: -11, vibrato: 4.3 },
      { detune: 0, vibrato: 5.1 },
      { detune: 9, vibrato: 4.7 },
    ]) {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = note.freq;
      osc.detune.value = detune;
      this.tremble(osc, note.freq * 0.006, vibrato, start, end);
      osc.connect(throat);
      osc.start(start);
      osc.stop(end + 1.6);
    }
  }

  /** Bars of wood, hit with a soft stick: a short round tone with a tick. */
  private xylophone(note: Note, start: number, bus: AudioNode): void {
    for (const { ratio, volume, ring } of [
      { ratio: 1, volume: 1, ring: 0.16 },
      { ratio: 3.93, volume: 0.25, ring: 0.045 },
      { ratio: 9.2, volume: 0.07, ring: 0.015 },
    ]) {
      const osc = this.ctx.createOscillator();
      osc.frequency.value = note.freq * ratio;
      osc.connect(this.hit(start, XYLOPHONE_VOLUME * note.volume * volume, ring)).connect(bus);
      osc.start(start);
      osc.stop(start + ring * 8);
    }
  }

  /** A very big drum: lower and longer than the other one, with the slap of its skin (which small speakers play too). */
  private deepDrum(note: Note, start: number, bus: AudioNode): void {
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(note.freq * 1.5, start);
    osc.frequency.exponentialRampToValueAtTime(note.freq * 0.68, start + 0.14);
    osc.connect(this.hit(start, DEEP_DRUM_VOLUME * note.volume, 0.24)).connect(bus);
    osc.start(start);
    osc.stop(start + 2);
    const skin = this.ctx.createBufferSource();
    skin.buffer = this.noise;
    const dull = this.ctx.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 420;
    skin.connect(dull).connect(this.hit(start, DEEP_DRUM_VOLUME * note.volume * 0.7, 0.05)).connect(bus);
    skin.start(start);
    skin.stop(start + 0.4);
  }

  /** The volume of a note that is blown or sung: it comes up in `attack` and goes away in about `release` (s). */
  private swell(start: number, end: number, volume: number, attack: number, release: number): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.setTargetAtTime(volume * 0.8, start + attack, 0.5);
    gain.gain.setTargetAtTime(0, Math.max(start + attack, end - release), release);
    return gain;
  }

  /** The volume of something that is hit: at once, and then it dies out. */
  private hit(start: number, volume: number, ring: number): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.005);
    gain.gain.setTargetAtTime(0, start + 0.005, ring);
    return gain;
  }

  /** Lets a long note tremble, `depth` Hz up and down. */
  private tremble(osc: OscillatorNode, depth: number, speed: number, start: number, end: number): void {
    const vibrato = this.ctx.createOscillator();
    vibrato.frequency.value = speed;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.setTargetAtTime(depth, start + 0.3, 0.3);
    vibrato.connect(gain).connect(osc.frequency);
    vibrato.start(start);
    vibrato.stop(end + 1.6);
  }

  private drone(note: Note, start: number, bus: AudioNode): void {
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 480;
    const gain = this.ctx.createGain();
    const swell = note.duration * 0.35;
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(DRONE_VOLUME * note.volume, start + swell);
    gain.gain.setValueAtTime(DRONE_VOLUME * note.volume, start + note.duration - swell);
    gain.gain.linearRampToValueAtTime(0, start + note.duration);
    filter.connect(gain).connect(bus);
    // Two strings that are not quite the same.
    for (const detune of [-4, 4]) {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = note.freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(start);
      osc.stop(start + note.duration + 0.05);
    }
  }
}

/** The echo of a stone hall: noise that dies out, a little different left and right. */
function hall(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.round(ctx.sampleRate * REVERB_SECONDS);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let dull = 0;
    for (let i = 0; i < length; i++) {
      dull = dull * 0.5 + (Math.random() * 2 - 1) * 0.5;
      data[i] = dull * (1 - i / length) ** 3;
    }
  }
  return buffer;
}
