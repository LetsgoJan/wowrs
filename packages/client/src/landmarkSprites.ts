import { mapLandmarks, type GameMap, type LandmarkType } from "@prymoris/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/** The landmarks of the starter town (see Starter town in docs/DESIGN.md), seen from above. In units of their radius. */
export const LANDMARK_DRAWINGS: Record<LandmarkType, (s: Shapes) => void> = {
  fountain: (s) => {
    // A round basin of stone with a wide rim, water, a second, smaller basin on a pillar in the middle, and its spout.
    s.circle(0, 0, 1, "#a7a29a");
    s.circle(0, 0, 0.88, "#bdb8af");
    s.circle(0, 0, 0.8, "#3f8fc8");
    s.circle(0, 0, 0.62, "#58a8dc");
    s.circle(0, 0, 0.34, "#b5b0a7");
    s.circle(0, 0, 0.27, "#6cb8e6");
    s.circle(0, 0, 0.09, "#e8f5fd");
  },
  well: (s) => {
    // A ring of stones around a dark shaft, a wooden beam across with a bucket on its rope.
    s.circle(0, 0, 1, "#8f8a82");
    s.circle(0, 0, 0.62, "#1c2730");
    s.line([-1.15, 0, 1.15, 0], 0.2, "#6d4c2f");
    s.circle(0, 0.05, 0.22, "#8b5a2b");
  },
  // A market stall is drawn by drawMarketStall, in one of its looks.
  marketStall: (s) => drawMarketStall(s, 0),
  lighthouse: (s) => {
    // An eight-sided stone foot, the white tower with its dark gallery, the lamp, and its light out to sea.
    const foot: number[] = [];
    for (let i = 0; i < 8; i++) foot.push(Math.cos(((i + 0.5) / 8) * Math.PI * 2), Math.sin(((i + 0.5) / 8) * Math.PI * 2));
    s.poly(foot, "#8f8a82");
    s.circle(0, 0, 0.72, "#f4f1ea");
    s.circle(0, 0, 0.48, "#37474f");
    s.circle(0, 0, 0.3, "#ffd54f");
    s.translucent();
    s.poly([0.3, -0.12, 1.5, -0.4, 1.5, 0.4, 0.3, 0.12], "#fff59d");
    s.opaque();
  },
  campfire: (s) => {
    // A ring of stones around the fire, and logs to sit on around it.
    for (const angle of [0.3, 2.4, 4.4]) {
      s.ellipse(Math.cos(angle) * 1.15, Math.sin(angle) * 1.15, 0.42, 0.15, "#7a5230", angle + Math.PI / 2);
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      s.circle(Math.cos(angle) * 0.55, Math.sin(angle) * 0.55, 0.15, "#8a857d");
    }
    s.line([-0.3, -0.3, 0.3, 0.3], 0.14, "#5a3a1c");
    s.line([-0.3, 0.3, 0.3, -0.3], 0.14, "#5a3a1c");
    s.poly([0, -0.4, 0.25, -0.05, 0.3, 0.2, 0, 0.35, -0.3, 0.2, -0.25, -0.05], "#f57c00");
    s.poly([0, -0.18, 0.13, 0.05, 0, 0.2, -0.13, 0.05], "#ffd54f");
  },
  signpost: (s) => {
    // A post with a board that points along its road.
    s.poly([-1.1, -0.38, 0.9, -0.38, 1.3, 0, 0.9, 0.38, -1.1, 0.38], "#a1784a");
    s.line([-0.8, 0, 0.6, 0], 0.08, "#6d4c2f");
    s.circle(-0.6, 0, 0.32, "#6d4c2f");
  },
};

/** The looks of the market stalls: the colors of the awning, and what is for sale. */
const STALL_LOOKS: readonly { awning: string; stripes: string; goods: (s: Shapes) => void }[] = [
  // Fruit: apples and pears.
  { awning: "#c0392b", stripes: "#f3ead0", goods: (s) => { for (const [x, c] of [[-0.6, "#d84315"], [-0.3, "#9ccc65"], [0, "#d84315"], [0.3, "#fdd835"], [0.6, "#9ccc65"]] as const) s.circle(x, 0.72, 0.13, c); } },
  // Fish on a bed of ice.
  { awning: "#1f5fa8", stripes: "#e8eef5", goods: (s) => { s.poly([-0.8, 0.55, 0.8, 0.55, 0.8, 0.95, -0.8, 0.95], "#dbeef7"); for (const x of [-0.45, 0.1]) { s.ellipse(x, 0.75, 0.25, 0.09, "#90a4ae"); s.poly([x + 0.25, 0.75, x + 0.38, 0.65, x + 0.38, 0.85], "#90a4ae"); } } },
  // Rolls of cloth.
  { awning: "#6a1b9a", stripes: "#f1e4f7", goods: (s) => { for (const [x, c] of [[-0.55, "#ef6c00"], [-0.18, "#00897b"], [0.19, "#fbc02d"], [0.56, "#c2185b"]] as const) s.ellipse(x, 0.75, 0.16, 0.24, c); } },
  // Pots and jugs.
  { awning: "#2e7d32", stripes: "#f2e9a0", goods: (s) => { for (const [x, r] of [[-0.55, 0.17], [-0.12, 0.22], [0.35, 0.16]] as const) { s.circle(x, 0.75, r, "#b5653a"); s.circle(x, 0.75, r * 0.45, "#5d3220"); } } },
  // Bread and cheese.
  { awning: "#e08a1e", stripes: "#fff3d6", goods: (s) => { s.ellipse(-0.45, 0.75, 0.3, 0.15, "#c8913f"); s.ellipse(0.05, 0.75, 0.15, 0.15, "#d9a55a"); s.poly([0.3, 0.6, 0.75, 0.75, 0.3, 0.9], "#f6d55c"); } },
  // Flowers in buckets.
  { awning: "#ad1457", stripes: "#fde4ec", goods: (s) => { for (const [x, c] of [[-0.5, "#ffeb3b"], [0, "#e91e63"], [0.5, "#ffffff"]] as const) { s.circle(x, 0.78, 0.17, "#6d8a96"); s.circle(x - 0.07, 0.7, 0.08, c); s.circle(x + 0.07, 0.72, 0.08, c); s.circle(x, 0.84, 0.08, c); } } },
];

/** A striped awning over the table (at the back, -y), with the goods in front (+y). */
function drawMarketStall(s: Shapes, look: number): void {
  const { awning, stripes, goods } = STALL_LOOKS[look % STALL_LOOKS.length];
  s.poly([-0.85, 0.45, 0.85, 0.45, 0.85, 1, -0.85, 1], "#a1784a");
  goods(s);
  s.poly([-1.1, -0.85, 1.1, -0.85, 1.1, 0.45, -1.1, 0.45], awning);
  for (const x of [-0.66, 0.22]) s.poly([x, -0.85, x + 0.44, -0.85, x + 0.44, 0.45, x, 0.45], stripes);
  s.line([-1.1, 0.45, 1.1, 0.45], 0.08, "#3e2a17");
}

/** Which way each signpost points (radians, 0 is east): out of the town, along its road. */
const SIGNPOST_ANGLE: Record<string, number> = {
  Stonecrown: -Math.PI / 2,
  "Driftmoor Coast": Math.PI / 2,
  Eldergrove: Math.PI,
};

/** Draws the landmarks of this map, in world coordinates. */
export function drawLandmarks(ctx: CanvasRenderingContext2D, map: GameMap): void {
  for (const l of mapLandmarks(map)) {
    ctx.save();
    if (l.type !== "campfire") {
      ctx.beginPath();
      ctx.ellipse(l.x + 2, l.y + 3, l.radius * 1.05, l.radius * 1.05, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
      ctx.fill();
    }
    ctx.translate(l.x, l.y);
    ctx.scale(l.radius, l.radius);
    if (l.type === "signpost") ctx.rotate(SIGNPOST_ANGLE[l.label ?? ""] ?? 0);
    // A stall is drawn with its front (+y) to where it faces.
    if (l.type === "marketStall") ctx.rotate((l.facing ?? Math.PI / 2) - Math.PI / 2);
    const shapes = canvasShapes(ctx, 1.2 / l.radius, "#2b2118");
    if (l.type === "marketStall") drawMarketStall(shapes, l.look ?? 0);
    else LANDMARK_DRAWINGS[l.type](shapes);
    ctx.restore();
  }
}

/** How many drops of water fly at a time from the spout of a fountain. */
const FOUNTAIN_DROPS = 24;
/** How long a drop flies, from the spout to the water of the basin (ms). */
const DROP_FLIGHT_MS = 1100;

/**
 * The moving water of the fountains, every frame (the rest of a landmark is part of the terrain): drops that spout up
 * from the middle and fall into the basin, where they make rings that spread and fade. Only visual, the same for everyone.
 */
export function drawFountainWater(ctx: CanvasRenderingContext2D, map: GameMap, timeMs: number): void {
  for (const l of mapLandmarks(map)) {
    if (l.type !== "fountain") continue;
    ctx.save();
    ctx.translate(l.x, l.y);
    for (let i = 0; i < FOUNTAIN_DROPS; i++) {
      const phase = ((timeMs + (i * DROP_FLIGHT_MS) / FOUNTAIN_DROPS) % DROP_FLIGHT_MS) / DROP_FLIGHT_MS;
      const round = Math.floor((timeMs + (i * DROP_FLIGHT_MS) / FOUNTAIN_DROPS) / DROP_FLIGHT_MS);
      // Every round a drop takes another direction and distance (from a hash, not random, so it is smooth).
      const angle = ((i * 2.399 + round * 1.3) % (Math.PI * 2));
      const reach = l.radius * (0.38 + 0.22 * (((i * 7 + round * 3) % 5) / 4));
      const d = reach * phase;
      const up = Math.sin(phase * Math.PI); // seen from above, a high drop looks bigger
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * d, Math.sin(angle) * d - up * 4, 1.2 + up * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(230, 245, 255, ${0.55 + 0.4 * up})`;
      ctx.fill();
      // Where it fell, a ring spreads on the water.
      if (phase > 0.85) {
        const t = (phase - 0.85) / 0.15;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * reach, Math.sin(angle) * reach, 1.5 + t * 5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(225, 242, 252, ${0.6 * (1 - t)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
