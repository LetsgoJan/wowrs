import type { BallState, CrewScene } from "@prymoris/shared";
import { c, mix, mixAngle } from "../solo/brush";
import type { CrewNow } from "./crewBuffer";

/** One frame of a crew job. Times are server times (ms); `s`: the same in seconds. */
export interface CrewFrame<S extends CrewScene = CrewScene> extends CrewNow<S> {
  time: number;
  s: number;
  myId: string | null;
  balls: ReadonlyMap<string, BallState>;
}

/** How one crew job is drawn: on its field, in the units of the field. */
export interface CrewArt<S extends CrewScene> {
  /** The ground, drawn once. */
  ground(): void;
  under(f: CrewFrame<S>): void;
  /** A thing in the way (a tree, a rock, a hut). */
  body?(ball: BallState, f: CrewFrame<S>): void;
  over(f: CrewFrame<S>): void;
}

/** The things of a list on their way to where they are next; angles `a` turn the short way. */
export function glide<T extends { id: number; x: number; y: number }>(now: readonly T[], next: readonly T[], k: number): T[] {
  const after = new Map(next.map((o) => [o.id, o]));
  return now.map((o) => {
    const to = after.get(o.id);
    return to ? { ...o, x: mix(o.x, to.x, k), y: mix(o.y, to.y, k) } : o;
  });
}

export { mixAngle };

const FONT = "system-ui, sans-serif";
/** A text with a dark edge. */
export function say(text: string, x: number, y: number, size: number, color = "#fff", align: CanvasTextAlign = "center", weight = 600): void {
  c.font = `${weight} ${size}px ${FONT}`;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.lineWidth = size / 5;
  c.strokeStyle = "#120d0bcc";
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

export function plate(x: number, y: number, w: number, h: number, color = "#120d0bd0"): void {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, 8);
  c.fill();
}

export function dashes(pattern: number[], draw: () => void): void {
  c.setLineDash(pattern);
  draw();
  c.setLineDash([]);
}

/** An arrow with its middle here. */
export function arrow(x: number, y: number, a: number, size: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(size / 100, size / 100);
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 14;
  c.beginPath();
  c.moveTo(-50, 0);
  c.lineTo(20, 0);
  c.stroke();
  c.beginPath();
  c.moveTo(14, -26);
  c.lineTo(52, 0);
  c.lineTo(14, 26);
  c.closePath();
  c.fill();
  c.restore();
}
