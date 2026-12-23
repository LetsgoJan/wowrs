/**
 * Where the name labels go (see Name label in docs/DESIGN.md), so that they never cover each other: one that would moves
 * up, one that finds no place gets shorter, and then hides. Everything here is in pixels, with y down.
 */

/** The height of a label, and the room between its bottom and the top of its ball. */
export const LABEL_HEIGHT = 20;
export const LABEL_GAP = 5;
/** The room between a label and what it must not cover. */
const SPACE = 2;
/** A label moves up at most this far: two rows. */
const MAX_LIFT = 2 * (LABEL_HEIGHT + SPACE);
/** A better place must have this much more room, or a label that is on its edge would jump to and fro. */
const MARGIN = 6;
/** Labels glide to a new place, and fade in and out: after this time about a third of the way is left (ms). */
const GLIDE_MS = 60;

/** Who gets a place first. */
export type LabelRank = "own" | "pointed" | "fighting" | "player" | "friendly" | "other";
const RANKS: readonly LabelRank[] = ["own", "pointed", "fighting", "player", "friendly", "other"];

export interface Label {
  id: string;
  rank: LabelRank;
  /** The middle and the top of the ball. */
  x: number;
  top: number;
  /** How far the ball is from the middle of the view. */
  distance: number;
  text: string;
  /** What is left of the text when there is no room for all of it ("(3)"), or null. */
  short: string | null;
}

/** Something labels must not cover, of this ball. Its own label has its usual place below or above it, but does not move into it. */
export interface Obstacle {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PlacedLabel {
  id: string;
  text: string;
  x: number;
  /** The middle of the text. */
  y: number;
  /** How far it is above its usual place. */
  lift: number;
  alpha: number;
}

interface Shown {
  text: string;
  /** Where it goes to, and where it is. */
  target: number;
  lift: number;
  alpha: number;
}

/** `own`: of the ball of the label itself. */
type Box = Omit<Obstacle, "id"> & { own?: boolean };

function boxAt(label: Label, width: number, lift: number): Box {
  const bottom = label.top - LABEL_GAP - lift;
  return { left: label.x - width / 2, right: label.x + width / 2, top: bottom - LABEL_HEIGHT, bottom };
}

/** Remembers where the labels were, so that they keep their place while it is free. */
export class LabelLayout {
  private shown = new Map<string, Shown>();
  private updatedAt: number | null = null;

  /** The labels to draw at `now` (ms), the most important last. `measure` gives the width of a text. */
  place(now: number, labels: readonly Label[], obstacles: readonly Obstacle[], measure: (text: string) => number): PlacedLabel[] {
    const left = this.updatedAt === null ? 0 : Math.exp(-Math.max(0, now - this.updatedAt) / GLIDE_MS);
    this.updatedAt = now;
    // Of two that are about as far, the one that shows its name keeps it.
    const order = (l: Label) => l.distance * (this.shown.get(l.id)?.text === l.text ? 0.8 : 1);
    const sorted = [...labels].sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || order(a) - order(b));
    const taken: Box[] = [];
    const shown = new Map<string, Shown>();
    const out: PlacedLabel[] = [];
    for (const label of sorted) {
      const before = this.shown.get(label.id);
      const place = this.find(label, before, [...taken, ...obstacles.map((o) => ({ ...o, own: o.id === label.id }))], measure);
      if (place) taken.push(boxAt(label, measure(place.text), place.lift));
      // Without a place it fades out where it was.
      const next: Shown | null = place
        ? {
            text: place.text,
            target: place.lift,
            lift: before ? place.lift + (before.lift - place.lift) * left : place.lift,
            alpha: before ? 1 + (before.alpha - 1) * left : 1,
          }
        : before
          ? { ...before, alpha: before.alpha * left }
          : null;
      if (!next || next.alpha < 0.02) continue;
      if (Math.abs(next.lift - next.target) < 0.3) next.lift = next.target;
      shown.set(label.id, next);
      out.push({ id: label.id, text: next.text, x: label.x, y: label.top - LABEL_GAP - LABEL_HEIGHT / 2 - next.lift, lift: next.lift, alpha: next.alpha });
    }
    this.shown = shown;
    return out.reverse();
  }

  private find(label: Label, before: Shown | undefined, others: readonly Box[], measure: (text: string) => number): { text: string; lift: number } | null {
    // The own label is always at its place; the whole name of who is pointed at always shows, how far up it has to be.
    if (label.rank === "own") return { text: label.text, lift: 0 };
    const pointed = label.rank === "pointed";
    const wasThere = before !== undefined && before.alpha > 0.5;
    for (const text of label.short && !pointed ? [label.text, label.short] : [label.text]) {
      const lift = lowest(label, measure(text), others, pointed ? Infinity : MAX_LIFT, wasThere && before.text === text ? before.target : null, wasThere);
      if (lift !== null) return { text, lift };
    }
    return null;
  }
}

/**
 * The smallest lift at which a label of this width is free, or null. `current` is where it is now (null: this text does
 * not show now); it only goes from there, or from another text (`hesitant`), for a place with some room to spare.
 */
function lowest(label: Label, width: number, others: readonly Box[], max: number, current: number | null, hesitant: boolean): number | null {
  const near = others.filter((o) => o.left < label.x + width / 2 + SPACE + MARGIN && o.right > label.x - width / 2 - SPACE - MARGIN);
  const free = (lift: number, room: number) => {
    const box = boxAt(label, width, lift);
    return near.every((o) => (o.own && lift === 0) || o.right + room <= box.left || o.left - room >= box.right || o.bottom + SPACE <= box.top + 0.001 || o.top - SPACE >= box.bottom - 0.001);
  };
  const stays = current !== null && free(current, SPACE);
  const room = stays || (current === null && hesitant) ? SPACE + MARGIN : SPACE;
  // Its usual place, or right above something.
  const lifts = [0, ...near.map((o) => label.top - LABEL_GAP - (o.top - SPACE))].filter((l) => l >= 0 && l <= max).sort((a, b) => a - b);
  const best = lifts.find((l) => (!stays || l < current - MARGIN || l === 0) && free(l, room));
  if (stays) return best !== undefined && best < current ? best : current;
  return best ?? null;
}
