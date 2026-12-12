import { BREWING, ICE_SAWING, MINING, SMELTING, WOODCUTTING, pointAlong, woodRingRadius, type BallState, type JobView, type WorkState } from "@wowrs/shared";

/**
 * What the jobs look like in the world: what everybody sees (bubble spots, ...) and the minigame
 * of the own job (the line and bobber of fishing, ...). Drawn in world coordinates.
 */

const BUBBLE_COLOR = "rgba(255, 255, 255, 0.85)";
const BUBBLE_EDGE = "rgba(40, 90, 140, 0.8)";
const LINE_COLOR = "rgba(240, 240, 240, 0.9)";

/** Positions of the little bubbles of a bubble spot at a time: they rise and pop in turn. */
export function bubbleCircles(x: number, y: number, id: number, timeMs: number): { x: number; y: number; r: number }[] {
  return Array.from({ length: 5 }, (_, i) => {
    const phase = ((timeMs / 900 + i / 5 + id * 0.37) % 1 + 1) % 1; // 0..1: grows, then pops
    const a = i * 2.4 + id;
    const d = 3 + (i % 3) * 3;
    return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: 1 + phase * 2.5 };
  });
}

/** Draws what everybody sees of the jobs. */
export function drawWork(ctx: CanvasRenderingContext2D, work: WorkState, timeMs: number): void {
  ctx.save();
  ctx.lineWidth = 1;
  for (const b of work.bubbles) {
    for (const c of bubbleCircles(b.x, b.y, b.id, timeMs)) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = BUBBLE_COLOR;
      ctx.fill();
      ctx.strokeStyle = BUBBLE_EDGE;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Draws the minigame of the own job, around the own ball. */
export function drawOwnJob(ctx: CanvasRenderingContext2D, view: JobView, me: BallState, timeMs: number, startedAt = timeMs): void {
  ctx.save();
  if (view.job === "fishing") drawFishing(ctx, view, me, timeMs);
  else if (view.job === "cooking") drawCooking(ctx, view, timeMs);
  else if (view.job === "woodcutting") drawChopping(ctx, view, timeMs - startedAt);
  else if (view.job === "smelting") drawSmelting(ctx, view, me);
  else if (view.job === "iceSawing") drawIceSawing(ctx, view, me);
  else if (view.job === "brewing") drawBrewing(ctx, view, me, timeMs);
  else if (view.job === "mining") drawProgressDots(ctx, view.x, view.y - view.radius - 22, view.hits, MINING.hits);
  ctx.restore();
}

const RAW_FISH: [number, number, number] = [158, 158, 158];
const GOLDEN_FISH: [number, number, number] = [212, 160, 23];

/** Color of the fish on the fire: grey when raw, turning golden brown. */
export function fishColor(view: Extract<JobView, { job: "cooking" }>): string {
  const t = view.stage === "golden" ? 1 : Math.max(0, Math.min(1, view.progress));
  const [r, g, b] = RAW_FISH.map((v, i) => Math.round(v + (GOLDEN_FISH[i] - v) * t));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The fish lies over the fire; when it is golden brown it glows, pulsing: press E now. */
function drawCooking(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "cooking" }>, timeMs: number): void {
  const { x, y } = view;
  if (view.stage === "golden") {
    const pulse = 0.5 + 0.5 * Math.sin(timeMs / 80);
    ctx.beginPath();
    ctx.arc(x, y, 14 + pulse * 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 215, 64, ${0.25 + pulse * 0.3})`;
    ctx.fill();
  }
  const color = fishColor(view);
  // The body, the tail and an eye.
  ctx.beginPath();
  ctx.ellipse(x - 2, y, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#3b2a12";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 12, y - 5);
  ctx.lineTo(x + 12, y + 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 8, y - 1, 1.2, 0, Math.PI * 2);
  ctx.fillStyle = "#111";
  ctx.fill();
}

/** Whether the woodcutting ring is close enough to the trunk for a good chop (it turns green). */
export function ringInWindow(msSinceStart: number, trunkRadius: number): boolean {
  return Math.abs(woodRingRadius(msSinceStart) - trunkRadius) <= WOODCUTTING.window;
}

/** The shrinking ring around the tree, the band where E is a good chop, and dots for the good chops. */
function drawChopping(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "woodcutting" }>, msSinceStart: number): void {
  const { x, y, radius } = view;
  // The band of good chops around the trunk's edge.
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = WOODCUTTING.window * 2;
  ctx.stroke();
  // The ring.
  const good = ringInWindow(msSinceStart, radius);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, woodRingRadius(msSinceStart)), 0, Math.PI * 2);
  ctx.strokeStyle = good ? "#7cff6b" : "#ffffff";
  ctx.lineWidth = 3;
  ctx.stroke();
  // Good chops so far: filled dots above the tree.
  drawProgressDots(ctx, x, y - radius - 22, view.chops, WOODCUTTING.chops);
}

/** Where the temperature gauge of smelting is: above the own ball. */
export const GAUGE = { width: 70, height: 10, above: 34 } as const;

/** The x of a temperature (0 to 100) on the gauge, from its left edge. */
export function gaugeX(left: number, temperature: number): number {
  return left + (Math.max(0, Math.min(100, temperature)) / 100) * GAUGE.width;
}

/** A temperature gauge above the ball: the green zone, the slag zone, the temperature, and below it how far the bar is. */
function drawSmelting(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "smelting" }>, me: BallState): void {
  const left = me.x - GAUGE.width / 2;
  const top = me.y - me.radius - GAUGE.above;
  ctx.fillStyle = "rgba(20, 20, 20, 0.75)";
  ctx.fillRect(left - 2, top - 2, GAUGE.width + 4, GAUGE.height + 9);
  // Cold to hot.
  const g = ctx.createLinearGradient(left, 0, left + GAUGE.width, 0);
  g.addColorStop(0, "#3b5bdb");
  g.addColorStop(0.6, "#e8a33c");
  g.addColorStop(1, "#e03131");
  ctx.fillStyle = g;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(left, top, GAUGE.width, GAUGE.height);
  ctx.globalAlpha = 1;
  const green0 = gaugeX(left, SMELTING.greenMin);
  ctx.fillStyle = "rgba(81, 207, 102, 0.85)";
  ctx.fillRect(green0, top, gaugeX(left, SMELTING.greenMax) - green0, GAUGE.height);
  const slag = gaugeX(left, SMELTING.slag);
  ctx.fillStyle = "#7a0d0d";
  ctx.fillRect(slag, top, left + GAUGE.width - slag, GAUGE.height);
  // The temperature: a white needle.
  const t = gaugeX(left, view.temperature);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(t - 1.5, top - 3, 3, GAUGE.height + 6);
  // How far the bar is.
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.fillRect(left, top + GAUGE.height + 3, GAUGE.width, 3);
  ctx.fillStyle = "#ffd54f";
  ctx.fillRect(left, top + GAUGE.height + 3, GAUGE.width * view.progress, 3);
}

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
function drawIceSawing(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "iceSawing" }>, me: BallState): void {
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

/** The color of the pressure gauge: green, then orange, then red when it is nearly full. */
export function pressureColor(pressure: number): string {
  return pressure < 0.5 ? "#51cf66" : pressure < 0.8 ? "#ffa94d" : "#ff6b6b";
}

/** The valves around the kettle (the whistling one blowing steam), a pressure gauge above the ball and the releases. */
function drawBrewing(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "brewing" }>, me: BallState, timeMs: number): void {
  view.valves.forEach((v, i) => {
    const whistling = i === view.whistling;
    if (whistling) {
      // Steam puffs rise from it.
      for (let k = 0; k < 4; k++) {
        const t = ((timeMs / 700 + k / 4) % 1 + 1) % 1;
        const dx = (v.x - view.x) / 18;
        const dy = (v.y - view.y) / 18;
        ctx.beginPath();
        ctx.arc(v.x + dx * t * 20, v.y + dy * t * 20 - t * 10, 3 + t * 5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * (1 - t)})`;
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.arc(v.x, v.y, whistling ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = whistling ? "#ffd43b" : "#b08d57";
    ctx.fill();
    ctx.strokeStyle = "#3b2a12";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  // The pressure gauge.
  const w = GAUGE.width;
  const left = me.x - w / 2;
  const top = me.y - me.radius - GAUGE.above;
  ctx.fillStyle = "rgba(20, 20, 20, 0.75)";
  ctx.fillRect(left - 2, top - 2, w + 4, GAUGE.height + 4);
  ctx.fillStyle = pressureColor(view.pressure);
  ctx.fillRect(left, top, w * view.pressure, GAUGE.height);
  const rim = Math.hypot(view.valves[0].x - view.x, view.valves[0].y - view.y);
  drawProgressDots(ctx, view.x, view.y - rim - 22, view.releases, BREWING.releases);
}

/** A row of dots centered on (x, y): the first `done` of `total` filled. */
function drawProgressDots(ctx: CanvasRenderingContext2D, x: number, y: number, done: number, total: number): void {
  for (let i = 0; i < total; i++) {
    const dx = (i - (total - 1) / 2) * 12;
    ctx.beginPath();
    ctx.arc(x + dx, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = i < done ? "#ffd54f" : "rgba(0, 0, 0, 0.35)";
    ctx.fill();
    ctx.strokeStyle = "#3b2a12";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawFishing(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "fishing" }>, me: BallState, timeMs: number): void {
  // The line from the ball to the bobber.
  ctx.beginPath();
  ctx.moveTo(me.x, me.y);
  ctx.lineTo(view.x, view.y);
  ctx.strokeStyle = LINE_COLOR;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (view.dipping) {
    // The bobber is under: splash rings spread from it.
    for (let i = 0; i < 3; i++) {
      const r = 4 + ((timeMs / 6 + i * 6) % 18);
      ctx.beginPath();
      ctx.arc(view.x, view.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${1 - (r - 4) / 18})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    return;
  }
  // The bobber floats and bobs a little: red on top, white below.
  const bob = Math.sin(timeMs / 250) * 1;
  ctx.beginPath();
  ctx.arc(view.x, view.y + bob, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(view.x, view.y + bob, 4, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#e53935";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(view.x, view.y + bob, 4, 0, Math.PI * 2);
  ctx.strokeStyle = "#333";
  ctx.lineWidth = 1;
  ctx.stroke();
}
