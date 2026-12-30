/** The short about The Stopped Hour: when everything happens, in seconds, on the words of the voice-over (see out/voice/hour-short/cuts.json). */

export const SHORT_SECONDS = 37.6;
export const SOUND_FILE = "voice/hour-short-mix.wav";

export const AT = {
  stop: 0.68,
  turnBack: 2.2,
  /** "When time stops, every bullet freezes mid-air." */
  freeze: 3.41,
  frozen: 4.1,
  letGo: 7.55,
  atOnce: 8.4,
  /** "Then he turns back time." */
  rewind: 9.95,
  him: 11.62,
  pastSelf: 13.2,
  midnight: 15.05,
  darkness: 16.4,
  crawl: 18.2,
  slips: 20.42,
  twelfth: 24.45,
  /** "But you beat him and take his ring." */
  beat: 24.62,
  broken: 25.5,
  ring: 25.8,
  bend: 26.95,
  bent: 28.35,
  save: 29.35,
  deadly: 30.3,
  think: 31.62,
  end: 32.78,
} as const;

/** The end card, from AT.end on. */
export const END = { free: 1.3, address: 1.95, account: 3.1 } as const;

/** What is read along: from when, what, and whether it is a big word. */
export const CAPTIONS: readonly { at: number; text: string; big?: boolean }[] = [
  { at: -0.5, text: "THIS BOSS CAN" },
  { at: 0.62, text: "STOP TIME", big: true },
  { at: 1.92, text: "AND EVEN" },
  { at: 2.38, text: "TURN IT BACK", big: true },
  { at: 3.45, text: "WHEN TIME STOPS" },
  { at: 4.55, text: "EVERY BULLET" },
  { at: 5.45, text: "FREEZES MID-AIR", big: true },
  { at: 6.69, text: "AND THEN..." },
  { at: 7.5, text: "THEY ALL COME AT YOU" },
  { at: 8.4, text: "AT ONCE!", big: true },
  { at: 9.42, text: "THEN HE" },
  { at: 9.95, text: "TURNS BACK TIME", big: true },
  { at: 11.65, text: "NOW YOU'RE FIGHTING" },
  { at: 12.33, text: "HIM", big: true },
  { at: 13.25, text: "AND HIS" },
  { at: 13.6, text: "PAST SELF", big: true },
  { at: 15.15, text: "AT MIDNIGHT" },
  { at: 15.85, text: "HALF THE ARENA" },
  { at: 16.5, text: "FALLS INTO DARKNESS", big: true },
  { at: 18.25, text: "AND TIME SLOWS DOWN" },
  { at: 19.45, text: "TO A CRAWL", big: true },
  { at: 20.5, text: "HE SLIPS BETWEEN" },
  { at: 21.3, text: "NIGHT AND DAY", big: true },
  { at: 22.48, text: "MAKING HITTING HIM" },
  { at: 23.2, text: "ALMOST IMPOSSIBLE", big: true },
  { at: 24.66, text: "BUT YOU BEAT HIM" },
  { at: 25.65, text: "AND TAKE HIS RING", big: true },
  { at: 27.02, text: "NOW YOU HAVE THE ABILITY" },
  { at: 28.3, text: "TO BEND TIME", big: true },
  { at: 29.42, text: "ONE DAY IT MIGHT JUST" },
  { at: 30.35, text: "SAVE YOUR LIFE", big: true },
  { at: 31.68, text: "THINK YOU CAN" },
  { at: 32.12, text: "BEAT HIM?", big: true },
];

/** When the time stands still in his hall, and when it runs back: his clockwork and the snow follow it. */
const STOPS = [[AT.stop, AT.turnBack], [AT.frozen, AT.letGo], [24.62, 25]] as const;
const BACKS = [[AT.turnBack, AT.freeze], [AT.rewind, AT.him]] as const;
const within = (t: number, list: readonly (readonly [number, number])[]) => list.reduce((sum, [from, to]) => sum + Math.max(0, Math.min(t, to) - from), 0);
export const clockTime = (t: number) => t - within(t, STOPS) - 3 * within(t, BACKS);
