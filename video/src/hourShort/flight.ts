import type { Element, HourShot } from "@prymoris/shared";
import type { Point } from "../shorts/draw";

/** What flies in the hall: it hangs still when the time does, and flies home when it runs back. */

/** How fast the time goes for what flies, from each moment on (1: as always, 0: it stands still, less: it runs back). */
export type Pace = readonly (readonly [from: number, pace: number])[];

/** How long something flew between two moments, in seconds of its own. */
export function flown(pace: Pace, from: number, to: number): number {
  return pace.reduce((sum, [start, speed], i) => sum + speed * Math.max(0, Math.min(to, pace[i + 1]?.[0] ?? Infinity) - Math.max(from, start)), 0);
}

export interface Bullet {
  from: Point;
  a: number;
  speed: number;
  /** When it was shot. */
  at: number;
  reach: number;
  mine?: boolean;
  element: Element;
  /** It hit something here, and is gone. */
  until?: number;
}

export const angleTo = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
export const along = (from: Point, a: number, far: number): Point => ({ x: from.x + Math.cos(a) * far, y: from.y + Math.sin(a) * far });

export function inTheAir(bullets: readonly Bullet[], pace: Pace, t: number): HourShot[] {
  return bullets.flatMap((b, id) => {
    if (t < b.at || (b.until !== undefined && t >= b.until)) return [];
    const far = b.speed * flown(pace, b.at, t);
    return far < 0 || far > b.reach ? [] : [shown(b, id, along(b.from, b.a, far))];
  });
}

const shown = (b: Bullet, id: number, place: Point): HourShot => ({ id, ...place, a: b.a, mine: !!b.mine, element: b.element, ...(b.mine ? { style: "ranged" as const } : {}), v: b.speed });

const STEP = 1 / 120;
/** The same at midnight, where the time crawls in the dark half: `dark` tells whether it is dark somewhere, and `where` it ended up. */
export function inTheDark(bullets: readonly Bullet[], dark: (at: Point, t: number) => boolean, t: number, where?: (b: Bullet, at: Point) => boolean): HourShot[] {
  return bullets.flatMap((b, id) => {
    if (t < b.at || (b.until !== undefined && t >= b.until)) return [];
    let far = 0;
    for (let now = b.at; now < t && far <= b.reach; now += STEP) far += Math.min(STEP, t - now) * b.speed * (dark(along(b.from, b.a, far), now) ? 0.065 : 1);
    const place = along(b.from, b.a, far);
    return far > b.reach || where?.(b, place) ? [] : [shown(b, id, place)];
  });
}
