import { mapLandmarks, type GameMap, type LandmarkType } from "@wowrs/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/** The landmarks of the starter town (see Starter town in docs/DESIGN.md), seen from above. In units of their radius. */
export const LANDMARK_DRAWINGS: Record<LandmarkType, (s: Shapes) => void> = {
  fountain: (s) => {
    // A round stone basin with water, and a pillar in the middle that spouts.
    s.circle(0, 0, 1, "#a7a29a");
    s.circle(0, 0, 0.82, "#4f9fd6");
    s.circle(0, 0, 0.56, "#6cb8e6");
    s.circle(0, 0, 0.24, "#c9c4bb");
    s.circle(0, 0, 0.1, "#e8f5fd");
  },
  well: (s) => {
    // A ring of stones around a dark shaft, a wooden beam across with a bucket on its rope.
    s.circle(0, 0, 1, "#8f8a82");
    s.circle(0, 0, 0.62, "#1c2730");
    s.line([-1.15, 0, 1.15, 0], 0.2, "#6d4c2f");
    s.circle(0, 0.05, 0.22, "#8b5a2b");
  },
  marketStall: (s) => {
    // A striped awning over a table, and a few crates in front of it.
    s.poly([-1.1, -0.75, 1.1, -0.75, 1.1, 0.45, -1.1, 0.45], "#c0392b");
    for (const x of [-0.66, 0.22]) s.poly([x, -0.75, x + 0.44, -0.75, x + 0.44, 0.45, x, 0.45], "#f3ead0");
    s.poly([-0.75, 0.55, -0.25, 0.55, -0.25, 0.95, -0.75, 0.95], "#a1784a");
    s.poly([0.15, 0.55, 0.65, 0.55, 0.65, 0.95, 0.15, 0.95], "#a1784a");
    s.circle(-0.5, 0.75, 0.12, "#e67e22");
    s.circle(0.4, 0.75, 0.12, "#7cb342");
  },
  statue: (s) => {
    // A sailor of green bronze on a square pedestal, looking out to sea (east).
    s.poly([-0.95, -0.95, 0.95, -0.95, 0.95, 0.95, -0.95, 0.95], "#9e9a92");
    s.poly([-0.75, -0.75, 0.75, -0.75, 0.75, 0.75, -0.75, 0.75], "#b5b0a7");
    s.circle(0.32, 0.5, 0.17, "#5f8f7f");
    s.circle(0.32, -0.5, 0.17, "#5f8f7f");
    s.ellipse(0, 0, 0.36, 0.6, "#5f8f7f");
    s.circle(0.05, 0, 0.3, "#6e9c8a");
    s.ellipse(0.05, 0, 0.36, 0.2, "#4d7a6a");
  },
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

/** Which way each signpost points (radians, 0 is east): out of the town, along its road. */
const SIGNPOST_ANGLE: Record<string, number> = {
  Stonecrown: -Math.PI / 2,
  "Driftmoor Coast": Math.PI / 2,
  Eldergrove: Math.PI,
  "Beach and pier": 0,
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
    LANDMARK_DRAWINGS[l.type](canvasShapes(ctx, 1.2 / l.radius, "#2b2118"));
    ctx.restore();
  }
}
