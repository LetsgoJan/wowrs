import {
  ICE_SAWING,
  TILE_SIZE,
  nearestOnPolyline,
  polylineLength,
  terrainAt,
  type GameMap,
  type IceSawingView,
  type Point,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import type { JobFactory, JobGame, JobOutcome } from "./jobs";
import type { Random } from "./world";

/** Ice sawing: follow a dotted line on the ice to its end (see Jobs in docs/DESIGN.md). */

/** A line of ICE_SAWING.pieces pieces from `start`, each turning left or right from the one before. */
export function randomSawLine(start: Point, random: Random): Point[] {
  const pieceLength = ICE_SAWING.length / ICE_SAWING.pieces;
  const points = [{ ...start }];
  let angle = random() * Math.PI * 2;
  for (let i = 0; i < ICE_SAWING.pieces; i++) {
    if (i > 0) {
      const turn = ICE_SAWING.turnMin + random() * (ICE_SAWING.turnMax - ICE_SAWING.turnMin);
      angle += ((random() < 0.5 ? -1 : 1) * turn * Math.PI) / 180;
    }
    const last = points[points.length - 1];
    points.push({ x: last.x + Math.cos(angle) * pieceLength, y: last.y + Math.sin(angle) * pieceLength });
  }
  return points;
}

/** Whether the whole line, and the room a ball needs around it, is on the frozen lake. */
export function lineOnIce(map: GameMap, points: readonly Point[], margin: number): boolean {
  const total = polylineLength(points);
  for (let along = 0; along <= total; along += 5) {
    const { x, y } = pointOn(points, along);
    for (const [dx, dy] of [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]]) {
      if (terrainAt(map, Math.floor((x + dx) / TILE_SIZE), Math.floor((y + dy) / TILE_SIZE)) !== "frozenLake") return false;
    }
  }
  return true;
}

function pointOn(points: readonly Point[], along: number): Point {
  let rest = along;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (rest <= length) return { x: a.x + ((b.x - a.x) * rest) / length, y: a.y + ((b.y - a.y) * rest) / length };
    rest -= length;
  }
  return points[points.length - 1];
}

/** A line on the ice from `start` (a few tries; the last try when none fits). */
export function sawLineOnIce(map: GameMap, start: Point, random: Random, margin: number): Point[] {
  let line = randomSawLine(start, random);
  for (let i = 0; i < 40 && !lineOnIce(map, line, margin); i++) line = randomSawLine(start, random);
  return line;
}

export class IceSawingGame implements JobGame {
  /** Sawing the line takes the player away from the spot: only the distance to the line counts. */
  readonly roams = true;
  private sawn = 0;
  private elapsed = 0;
  private total: number;

  constructor(
    private spot: Point,
    private points: Point[],
  ) {
    this.total = polylineLength(points);
  }

  tick(dtMs: number, player: Ball): JobOutcome {
    this.elapsed += dtMs;
    if (nearestOnPolyline(this.points, player).distance > ICE_SAWING.maxDistance) return "fail";
    // Saw on: the nearest point of the line not far past what is sawn already (no shortcuts).
    const ahead = nearestOnPolyline(this.points, player, this.sawn + ICE_SAWING.maxDistance * 1.5);
    if (ahead.distance <= ICE_SAWING.maxDistance) this.sawn = Math.max(this.sawn, ahead.along);
    if (this.sawn >= this.total - ICE_SAWING.endSlack) return "success";
    return this.elapsed >= ICE_SAWING.timeMs ? "fail" : null;
  }

  key(): JobOutcome {
    return null;
  }

  view(): IceSawingView {
    return {
      job: "iceSawing",
      x: this.spot.x,
      y: this.spot.y,
      points: this.points.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) })),
      sawn: Math.round(this.sawn),
      msLeft: Math.max(0, ICE_SAWING.timeMs - this.elapsed),
    };
  }
}

/** Starts sawing at an ice spot: the line starts at the player. */
export function iceSawingFactory(map: GameMap, random: Random): JobFactory {
  return (spot, player) => new IceSawingGame(spot, sawLineOnIce(map, { x: player.x, y: player.y }, random, player.radius));
}
