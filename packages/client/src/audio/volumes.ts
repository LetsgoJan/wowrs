/** How loud each kind of sound is, set with the sliders in the settings (see Menu in docs/DESIGN.md). */

export const SOUND_CHANNELS = ["music", "ambient", "effects"] as const;
export type SoundChannel = (typeof SOUND_CHANNELS)[number];

/** A whole number from 0 (silent) to MAX_VOLUME per kind of sound. */
export type Volumes = Record<SoundChannel, number>;

export const MAX_VOLUME = 100;

/** The volumes until the player moves the sliders. */
export const DEFAULT_VOLUMES: Readonly<Volumes> = { music: 55, ambient: 30, effects: 60 };

const KEY = "wowrs-volumes";

type VolumeStorage = Pick<Storage, "getItem" | "setItem">;

/** The volumes kept in this browser; the default for what is missing or not valid. */
export function loadVolumes(storage: () => VolumeStorage): Volumes {
  let saved: Partial<Record<SoundChannel, unknown>> | null = null;
  try {
    saved = JSON.parse(storage().getItem(KEY) ?? "null") as typeof saved;
  } catch {
    // not readable, or the browser blocks storage
  }
  const volume = (channel: SoundChannel) => {
    const v = saved?.[channel];
    return typeof v === "number" && v >= 0 && v <= MAX_VOLUME ? Math.round(v) : DEFAULT_VOLUMES[channel];
  };
  return { music: volume("music"), ambient: volume("ambient"), effects: volume("effects") };
}

export function saveVolumes(storage: () => VolumeStorage, volumes: Volumes): void {
  try {
    storage().setItem(KEY, JSON.stringify(volumes));
  } catch {
    // The browser blocks storage: the volumes only last as long as this visit.
  }
}

/** The gain (0 to 1) of a volume. Squared, because that sounds like an even slider to our ears. */
export function volumeGain(volume: number): number {
  return (volume / MAX_VOLUME) ** 2;
}
