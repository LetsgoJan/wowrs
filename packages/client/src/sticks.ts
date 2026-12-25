import { NO_INPUT, type MoveInput } from "@prymoris/shared";

/** How far (pixels) the knob of a stick goes from its middle, and from where the stick does something. */
export const STICK_RADIUS = 50;
export const STICK_DEAD_ZONE = 12;

interface Point {
  x: number;
  y: number;
}

/** A stick under a thumb (see Controls in docs/DESIGN.md): its middle is where the finger landed. */
export class Stick {
  readonly pointerId: number;
  readonly middle: Point;
  /** When the finger landed (ms). */
  readonly since: number;
  /** Where the finger is now. */
  finger: Point;
  /** Whether the finger went out of the dead zone: then it was not a tap. */
  pushed = false;
  /** Whether it already did something. */
  used = false;

  constructor(pointerId: number, middle: Point, since = 0) {
    this.since = since;
    this.pointerId = pointerId;
    this.middle = middle;
    this.finger = middle;
  }

  move(finger: Point): void {
    this.finger = finger;
    if (this.angle() !== null) this.pushed = true;
  }

  /** The direction it is pushed in (radians), or null: not far enough. */
  angle(): number | null {
    const [dx, dy] = [this.finger.x - this.middle.x, this.finger.y - this.middle.y];
    return Math.hypot(dx, dy) < STICK_DEAD_ZONE ? null : Math.atan2(dy, dx);
  }

  /** Where its knob is drawn: under the finger, but not outside the stick. */
  knob(): Point {
    const [dx, dy] = [this.finger.x - this.middle.x, this.finger.y - this.middle.y];
    const scale = Math.min(1, STICK_RADIUS / (Math.hypot(dx, dy) || 1));
    return { x: this.middle.x + dx * scale, y: this.middle.y + dy * scale };
  }
}

/** The movement keys that walk in the direction closest to this one, of the eight there are (null: none). */
export function keysTowards(angle: number | null): MoveInput {
  if (angle === null) return { ...NO_INPUT };
  const eighth = (Math.round(angle / (Math.PI / 4)) + 8) % 8; // 0: right, 2: down, 4: left, 6: up
  return {
    right: [7, 0, 1].includes(eighth),
    down: [1, 2, 3].includes(eighth),
    left: [3, 4, 5].includes(eighth),
    up: [5, 6, 7].includes(eighth),
  };
}

export interface VisibleStick {
  middle: Point;
  knob: Point;
}

/** Draws the sticks that are held. Expects a context in screen coordinates. */
export function drawSticks(ctx: CanvasRenderingContext2D, sticks: readonly VisibleStick[]): void {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
  ctx.lineWidth = 2;
  const circle = (at: Point, radius: number, color: string) => {
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  };
  for (const { middle, knob } of sticks) {
    circle(middle, STICK_RADIUS, "rgba(0, 0, 0, 0.25)");
    circle(knob, STICK_RADIUS * 0.45, "rgba(255, 255, 255, 0.45)");
  }
  ctx.restore();
}
