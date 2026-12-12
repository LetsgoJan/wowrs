/** A line of straight pieces through points: lengths, points along it, and the nearest point to a position. */

export interface Point {
  x: number;
  y: number;
}

export function polylineLength(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return total;
}

/** The point at a distance along the line (clamped to its ends). */
export function pointAlong(points: readonly Point[], along: number): Point {
  let rest = Math.max(0, along);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (rest <= length || i === points.length - 1) {
      const t = length === 0 ? 0 : Math.min(1, rest / length);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    rest -= length;
  }
  return { ...points[0] };
}

/**
 * The nearest point of the line to p, only looking at the part up to maxAlong: how far along the
 * line it is and how far p is from it.
 */
export function nearestOnPolyline(points: readonly Point[], p: Point, maxAlong = Infinity): { along: number; distance: number } {
  let best = { along: 0, distance: Infinity };
  let start = 0;
  for (let i = 1; i < points.length && start <= maxAlong; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const usable = Math.min(length, maxAlong - start);
    let t = length === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / (length * length);
    t = Math.max(0, Math.min(usable / (length || 1), t));
    const distance = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
    if (distance < best.distance) best = { along: start + t * length, distance };
    start += length;
  }
  return best;
}
