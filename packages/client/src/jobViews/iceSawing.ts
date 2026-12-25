import { ICE_SAWING, pointAlong, type BallState, type JobView } from "@prymoris/shared";

/** The points of the sawn part of the line: from its start to `sawn` units along it. */
export function sawnPoints(points: readonly { x: number; y: number }[], sawn: number): { x: number; y: number }[] {
  const out = [points[0]];
  let start = 0;
  for (let i = 1; i < points.length; i++) {
    const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (start + length >= sawn) {
      out.push(pointAlong(points, sawn));
      return out;
    }
    out.push(points[i]);
    start += length;
  }
  return out;
}

/** The dotted line on the ice, the sawn part white, a ring at its end and the seconds left above the ball. */
export function drawIceSawing(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "iceSawing" }>, me: BallState): void {
  const path = (pts: readonly { x: number; y: number }[]) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Where the player may be: a faint band of 20 units on both sides.
  path(view.points);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
  ctx.lineWidth = ICE_SAWING.maxDistance * 2;
  ctx.stroke();
  path(view.points);
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = "#1c4f80";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.setLineDash([]);
  path(sawnPoints(view.points, view.sawn));
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.stroke();
  const end = view.points[view.points.length - 1];
  ctx.beginPath();
  ctx.arc(end.x, end.y, 7, 0, Math.PI * 2);
  ctx.strokeStyle = "#1c4f80";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Seconds left.
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.7)";
  const text = (view.msLeft / 1000).toFixed(1) + " s";
  ctx.strokeText(text, me.x, me.y - me.radius - 10);
  ctx.fillStyle = view.msLeft < 3000 ? "#ff8a80" : "#ffffff";
  ctx.fillText(text, me.x, me.y - me.radius - 10);
}
