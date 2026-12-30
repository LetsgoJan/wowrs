import { BALL_RADIUS } from "@prymoris/shared";

/**
 * Players are drawn as a very simple figure seen from above instead of a ball: shoulders (an
 * ellipse in the color of the element), a head in the middle and two hands in front of the
 * shoulders, with a black outline. The figure faces the direction it last moved in (NPCs are
 * drawn as what they are, see npcSprites, and turn the same way). This is only how it looks:
 * for the game rules a player is still a ball of BALL_RADIUS.
 */

/** Outline of a player figure and of an NPC figure. */
export const PLAYER_OUTLINE = "#000000";
export const NPC_OUTLINE = "#888";
/** A player doing a recall turns white; its outline this light, so it can still be seen on snow. */
const WHITE = "#ffffff";
const WHITE_OUTLINE = "#b0bec5";
/** Skin color of the head and the hands. */
export const SKIN_COLOR = "#f1c27d";
/** Half the width of the shoulders, and half their depth (front to back). */
export const SHOULDER_HALF_WIDTH = BALL_RADIUS;
export const SHOULDER_HALF_DEPTH = BALL_RADIUS * 0.55;
export const HEAD_RADIUS = BALL_RADIUS * 0.5;
export const HAND_RADIUS = BALL_RADIUS * 0.25;
/** A figure that has not moved yet faces down (towards the bottom of the screen). */
export const DEFAULT_FACING = Math.PI / 2;
/** Moves shorter than this (in world units per frame) do not turn the figure. */
const MIN_TURN_MOVE = 0.5;

/**
 * Remembers per character the direction it faces (in radians, 0 = right, PI / 2 = down): the
 * direction of its last move. Call `update` every frame with the drawn position.
 */
export class FacingTracker {
  private last = new Map<string, { x: number; y: number; angle: number }>();

  update(id: string, x: number, y: number): number {
    const prev = this.last.get(id);
    if (!prev) {
      this.last.set(id, { x, y, angle: DEFAULT_FACING });
      return DEFAULT_FACING;
    }
    const dx = x - prev.x;
    const dy = y - prev.y;
    if (Math.hypot(dx, dy) >= MIN_TURN_MOVE) {
      prev.angle = Math.atan2(dy, dx);
      prev.x = x;
      prev.y = y;
    }
    return prev.angle;
  }

  /** Forgets characters that are no longer there. */
  keepOnly(ids: Iterable<string>): void {
    const keep = new Set(ids);
    for (const id of this.last.keys()) if (!keep.has(id)) this.last.delete(id);
  }
}

/** Where the hands are, relative to the center of the figure, for a figure facing `angle`. */
export function handPositions(angle: number): { x: number; y: number }[] {
  const forward = SHOULDER_HALF_DEPTH;
  const side = SHOULDER_HALF_WIDTH * 0.8;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // Forward is (cos, sin), the side is (-sin, cos).
  return [-1, 1].map((s) => ({ x: forward * cos - s * side * sin, y: forward * sin + s * side * cos }));
}

/** What a figure has in its hands: where the hands are for a figure in the origin that faces right, and how it is drawn there. */
export interface Held {
  hands: readonly (readonly [x: number, y: number])[];
  /** `white` (0 to 1): how far it is on its way to white. */
  draw(ctx: CanvasRenderingContext2D, white: number): void;
}

/** The color `t` (0 to 1) of the way from `from` to `to`; both written as #rrggbb. */
export function mixColors(from: string, to: string, t: number): string {
  const channel = (color: string, i: number) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * t)).join(", ")})`;
}

/**
 * Draws the figure at (x, y) facing `angle`, with shoulders in `color` and the given outline (both
 * #rrggbb), `white` (0 to 1) of the way to completely white, and what it holds.
 */
export function drawFigure(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  outline: string,
  white = 0,
  held: Held | null = null,
): void {
  const skin = mixColors(SKIN_COLOR, WHITE, white);
  const edge = mixColors(outline, WHITE_OUTLINE, white);
  const drawHand = (hx: number, hy: number) => {
    ctx.beginPath();
    ctx.arc(hx, hy, HAND_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.stroke();
  };
  ctx.save();
  if (held) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    held.draw(ctx, white);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = edge;
    for (const [hx, hy] of held.hands) drawHand(hx, hy);
    ctx.restore();
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  if (!held) for (const h of handPositions(angle)) drawHand(x + h.x, y + h.y);

  ctx.beginPath();
  // The ellipse lies across the facing direction: its long axis is sideways.
  ctx.ellipse(x, y, SHOULDER_HALF_DEPTH, SHOULDER_HALF_WIDTH, angle, 0, Math.PI * 2);
  ctx.fillStyle = mixColors(color, WHITE, white);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, HEAD_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
