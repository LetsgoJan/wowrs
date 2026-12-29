import { Instruments } from "./instruments";
import { TUNES, tuneNotes, type Instrument, type Note, type Tune, type TuneId } from "./tunes";

/** Notes are given to the browser this long before they sound (s): enough when a tab in the background runs slowly. */
const LOOK_AHEAD = 2;
/** Changing tune: the old one fades out (s) while the new one starts after a moment. */
const FADE = 2.5;
const NEXT_TUNE_AFTER = 1.5;
/** What is plucked or hit by hand is never exactly in time. */
const LOOSE: readonly Instrument[] = ["lute", "harp", "xylophone"];
/** Silence between the end of a tune and playing it again (s). */
export const PAUSE = 8;

/**
 * Where the notes of a tune that is played again and again are in time: gives every note once,
 * shortly before it sounds.
 */
export class NoteQueue {
  private index = 0;
  private start: number;
  private notes: readonly Note[];
  private period: number;

  /** The tune starts at time `start` and starts again every `period` (s). */
  constructor(notes: readonly Note[], period: number, start: number) {
    this.notes = notes;
    this.period = period;
    this.start = start;
  }

  /** The notes that sound before `until` and were not given yet. Those before `now` were missed: they are skipped. */
  take(now: number, until: number): { note: Note; at: number }[] {
    const due: { note: Note; at: number }[] = [];
    for (;;) {
      const note = this.notes[this.index];
      const at = this.start + note.at;
      if (at >= until) return due;
      if (at >= now) due.push({ note, at });
      if (++this.index === this.notes.length) {
        this.index = 0;
        this.start += this.period;
      }
    }
  }
}

/** Plays one tune at a time, over and over. */
export class Music {
  private ctx: AudioContext;
  private instruments: Instruments;
  private playing: { id: TuneId; queue: NoteQueue; bus: GainNode } | null = null;

  constructor(ctx: AudioContext, output: AudioNode) {
    this.ctx = ctx;
    this.instruments = new Instruments(ctx, output);
  }

  /** Call this often (a few times per second) with the tune to hear. */
  update(id: TuneId): void {
    const now = this.ctx.currentTime;
    if (this.playing?.id !== id) {
      const old = this.playing?.bus;
      if (old) {
        old.gain.setTargetAtTime(0, now, FADE / 4);
        setTimeout(() => old.disconnect(), (FADE + LOOK_AHEAD) * 1000);
      }
      const tune: Tune = TUNES[id];
      const { notes, length } = tuneNotes(tune);
      this.playing = { id, queue: new NoteQueue(notes, length + (tune.pause ?? PAUSE), now + (old ? NEXT_TUNE_AFTER : 0.3)), bus: this.instruments.bus() };
    }
    const { queue, bus } = this.playing!;
    for (const { note, at } of queue.take(now, now + LOOK_AHEAD)) {
      // Nobody plays exactly the same twice.
      const loose = LOOSE.includes(note.instrument) ? Math.random() * 0.018 : 0;
      this.instruments.play({ ...note, volume: note.volume * (0.88 + Math.random() * 0.2) }, at + loose, bus);
    }
  }
}
