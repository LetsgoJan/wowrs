import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@wowrs/shared";

/**
 * The ambient sound (see Audio in docs/DESIGN.md): wind, waves, leaves and lava, as loud as there is
 * of their terrain around the player, with now and then a bird or a bubble of lava.
 */

export const AMBIENT_LAYERS = ["wind", "waves", "leaves", "lava"] as const;
export type AmbientLayer = (typeof AMBIENT_LAYERS)[number];
export type AmbientLevels = Record<AmbientLayer, number>;

/** What is heard of each terrain. */
const TERRAIN_SOUNDS: Partial<Record<Terrain, Partial<AmbientLevels>>> = {
  water: { waves: 1 },
  shallowWater: { waves: 1 },
  snowyMountain: { wind: 1 },
  snow: { wind: 1 },
  snowyGround: { wind: 1 },
  frozenLake: { wind: 1 },
  rock: { wind: 0.6 },
  inactiveVolcano: { wind: 0.5 },
  stone: { wind: 0.3 },
  forest: { leaves: 1 },
  darkGrass: { leaves: 0.8 },
  grass: { leaves: 0.8 },
  lightGrass: { leaves: 0.8 },
  lava: { lava: 1 },
  superHotFloor: { lava: 1 },
  activeVolcano: { lava: 0.8 },
  hotFloor: { lava: 0.5 },
};

/** Terrain this far from the player (tiles) is not heard; nearer is louder. */
const HEARING_TILES = 45;
const RING_TILES = 5;
const DIRECTIONS = 16;
/** A terrain that fills this part of the surroundings is heard at full volume. */
const FULL_SHARE = 0.4;
/** There is always a breath of wind. */
const LEAST_WIND = 0.12;

export const SILENCE: AmbientLevels = { wind: 0, waves: 0, leaves: 0, lava: 0 };

/** How loud (0 to 1) each kind of ambient sound is at a place on a map. */
export function ambientLevels(map: GameMap, x: number, y: number): AmbientLevels {
  const sums = { ...SILENCE };
  let total = 0;
  const tileX = x / TILE_SIZE;
  const tileY = y / TILE_SIZE;
  for (let r = 0; r < HEARING_TILES; r += RING_TILES) {
    const weight = 1 - r / HEARING_TILES;
    for (let d = 0; d < DIRECTIONS; d++) {
      const angle = (d / DIRECTIONS) * Math.PI * 2;
      const terrain = terrainAt(map, Math.floor(tileX + Math.cos(angle) * r), Math.floor(tileY + Math.sin(angle) * r));
      if (!terrain) continue; // outside the map
      total += weight;
      const heard = TERRAIN_SOUNDS[terrain];
      if (heard) for (const layer of AMBIENT_LAYERS) sums[layer] += weight * (heard[layer] ?? 0);
    }
  }
  const level = (layer: AmbientLayer) => (total > 0 ? Math.min(1, sums[layer] / total / FULL_SHARE) : 0);
  return { wind: Math.max(LEAST_WIND, level("wind")), waves: level("waves"), leaves: level("leaves"), lava: level("lava") };
}

/** How each layer is made: noise through a filter, that swells and sinks every `swell` seconds. */
const LAYER_SOUNDS: Record<AmbientLayer, { filter: BiquadFilterType; freq: number; q: number; volume: number; swell: number; glide: number }> = {
  wind: { filter: "bandpass", freq: 420, q: 1.1, volume: 0.55, swell: 9, glide: 170 },
  waves: { filter: "lowpass", freq: 620, q: 0.3, volume: 0.36, swell: 6.5, glide: 260 },
  leaves: { filter: "bandpass", freq: 2600, q: 0.5, volume: 0.1, swell: 7.5, glide: 500 },
  lava: { filter: "lowpass", freq: 110, q: 0.8, volume: 0.9, swell: 5, glide: 25 },
};
const NOISE_SECONDS = 7;
/** Moving around changes the volumes this smoothly (s). */
const SMOOTH = 1.2;

export class Ambience {
  private ctx: BaseAudioContext;
  private output: AudioNode;
  private gains: Record<AmbientLayer, GainNode>;
  private lastUpdate: number | null = null;

  constructor(ctx: BaseAudioContext, output: AudioNode) {
    this.ctx = ctx;
    this.output = output;
    const noise = this.makeNoise();
    this.gains = Object.fromEntries(AMBIENT_LAYERS.map((layer, i) => [layer, this.makeLayer(layer, noise, i)])) as Record<AmbientLayer, GainNode>;
  }

  /** Call this often (a few times per second) with what is heard around the player. */
  update(levels: AmbientLevels): void {
    const now = this.ctx.currentTime;
    const seconds = Math.min(1, now - (this.lastUpdate ?? now));
    this.lastUpdate = now;
    for (const layer of AMBIENT_LAYERS) this.gains[layer].gain.setTargetAtTime(levels[layer], now, SMOOTH);
    if (Math.random() < seconds * levels.leaves * 0.28) this.bird(now);
    if (Math.random() < seconds * levels.lava * 1.6) this.bubble(now);
  }

  private makeLayer(layer: AmbientLayer, noise: AudioBuffer, index: number): GainNode {
    const { ctx } = this;
    const sound = LAYER_SOUNDS[layer];
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = sound.filter;
    filter.frequency.value = sound.freq;
    filter.Q.value = sound.q;
    const swell = ctx.createGain();
    swell.gain.value = sound.volume * 0.65;
    // Two slow waves that never line up, so it does not sound like a machine.
    for (const [seconds, part] of [[sound.swell, 0.25], [sound.swell * 1.618, 0.1]]) {
      const wave = ctx.createOscillator();
      wave.frequency.value = 1 / seconds;
      const volume = ctx.createGain();
      volume.gain.value = sound.volume * part;
      const glide = ctx.createGain();
      glide.gain.value = sound.glide * part * 2;
      wave.connect(volume).connect(swell.gain);
      wave.connect(glide).connect(filter.frequency);
      wave.start();
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(swell).connect(gain).connect(this.output);
    source.start(0, (index * NOISE_SECONDS) / AMBIENT_LAYERS.length); // the layers do not share the same noise
    return gain;
  }

  /** A few seconds of noise that can be looped without a click: its end fades over into its start. */
  private makeNoise(): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const length = rate * NOISE_SECONDS;
    const fade = Math.round(rate * 0.5);
    const raw = Float32Array.from({ length: length + fade }, () => Math.random() * 2 - 1);
    const buffer = this.ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = Math.min(1, i / fade);
      data[i] = raw[i] * Math.sqrt(t) + raw[length + Math.min(i, fade - 1)] * Math.sqrt(1 - t);
    }
    return buffer;
  }

  /** A bird somewhere around: a few short whistles. */
  private bird(now: number): void {
    const pan = this.somewhere();
    const base = 2300 + Math.random() * 1500;
    const count = 2 + Math.floor(Math.random() * 4);
    const up = Math.random() < 0.5 ? 1.25 : 0.8;
    for (let i = 0; i < count; i++) {
      const freq = base * (1 + Math.random() * 0.12);
      this.whistle(now + 0.05 + i * (0.13 + Math.random() * 0.05), freq, freq * up, 0.09, 0.012 + Math.random() * 0.012, pan);
    }
  }

  /** A bubble of lava that bursts. */
  private bubble(now: number): void {
    const freq = 70 + Math.random() * 60;
    this.whistle(now + 0.05, freq, freq * 2.2, 0.16, 0.1 + Math.random() * 0.1, this.somewhere());
  }

  private whistle(start: number, freq: number, freqEnd: number, duration: number, volume: number, output: AudioNode): void {
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + duration * 0.3);
    gain.gain.linearRampToValueAtTime(0, start + duration);
    osc.connect(gain).connect(output);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** A random direction, left to right. */
  private somewhere(): AudioNode {
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.random() * 1.6 - 0.8;
    panner.connect(this.output);
    return panner;
  }
}
