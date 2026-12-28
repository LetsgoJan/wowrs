import { ARENA_MIDDLE, arenaDepth, type BallState, type Bolt, type Mark, type Ring, type SceneryType, type SoloBoss } from "@prymoris/shared";
import type { VisibleProjectile } from "../projectiles";
import type { SceneNow } from "./sceneBuffer";
import { DRAWINGS } from "../scenery/drawings";
import { materialFill, type MaterialName } from "../scenery/materials";
import { Pen, SHARP } from "../scenery/pen";
import { TAU, c } from "./brush";

/** What there is to draw of a fight at one moment. */
export interface Frame extends SceneNow {
  balls: readonly BallState[];
  me: { x: number; y: number } | null;
  /** The time of the server that is shown (ms), and the same in seconds. */
  time: number;
  s: number;
  /** The direction the boss looks. */
  faces: number;
}

/** How one boss and its arena are drawn. */
export interface SoloArt {
  /** The ground, that never changes: painted once, on the part of the world of GROUND. */
  ground(): void;
  /** What moves on the ground, under the warnings and the balls. */
  under(frame: Frame): void;
  /** The boss, when it is not one ball: over the warnings, under the balls. */
  figure?(frame: Frame): void;
  body(ball: BallState, frame: Frame): void;
  /** What goes over the balls. */
  over(frame: Frame): void;
  /** Under a shot of the player. */
  shot?(shot: VisibleProjectile, frame: Frame): void;
  /** What the player has to know now, in one line under the bar of the boss. */
  note?(frame: Frame): string | null;
  bolt(bolt: Bolt, x: number, y: number, frame: Frame): void;
  ring?(ring: Ring, r: number, frame: Frame): void;
  /** One of the small things that fly after the player, with its front to the right. */
  sting(id: number, s: number): void;
  /** Something landed; `u` from 0 to 1. */
  landed?(mark: Mark, u: number, frame: Frame): void;
}

/** The part of the world that the ground of an arena is painted for: wider than any screen shows. */
export const GROUND = { x: ARENA_MIDDLE.x - 850, y: ARENA_MIDDLE.y - 600, w: 1700, h: 1200 };

/** Lays a material of the world over all of the ground, or over a shape: the same sand, stone and ice as outside. */
export function lay(material: MaterialName, color: string, points?: readonly (readonly [number, number])[], alpha = 1): void {
  c.save();
  c.globalAlpha *= alpha;
  c.beginPath();
  if (points) points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  else c.rect(GROUND.x, GROUND.y, GROUND.w, GROUND.h);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  const made = materialFill(c, material, 0, 1);
  if (made) {
    c.fillStyle = made.fill;
    c.fill();
  }
  c.restore();
}

/** Something of the scenery of the world, as a part of the ground. */
export function stand(type: SceneryType, x: number, y: number, { look = 0, turn = 0, scale = 1 } = {}): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(scale, scale);
  DRAWINGS[type].draw(new Pen(c, turn, scale * SHARP), look);
  c.restore();
}

/** The edge of the floor of an arena, this much bigger (1: the edge itself). */
export function floorEdge(boss: SoloBoss, size = 1, points = 120): [number, number][] {
  return Array.from({ length: points }, (_, i) => {
    const a = (i / points) * TAU;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const r = (size * 100) / arenaDepth(boss, ARENA_MIDDLE.x + dx * 100, ARENA_MIDDLE.y + dy * 100);
    return [ARENA_MIDDLE.x + dx * r, ARENA_MIDDLE.y + dy * r];
  });
}

/** Moves the drawing so that a point of the sketches of the bosses (720 x 460) is at its place in the arena. */
export const SKETCH = { x: ARENA_MIDDLE.x - 360, y: ARENA_MIDDLE.y - 230 };
