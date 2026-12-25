import { PET_RADIUS, type Element } from "@prymoris/shared";
import { canvasShapes, type Shapes } from "./npcSprites";
import type { PetPose } from "./petMotion";

/**
 * The pets (see Pets in docs/DESIGN.md), seen from above with simple shapes. A drawing is made in units of
 * PET_RADIUS and faces east: (1, 0) is the front edge of its circle.
 */

const OUTLINE = "#222";
const SHADOW = "rgba(0, 0, 0, 0.25)";
const EYE = "#2b1d14";

/** Two eyes at (x, ±y). */
function eyes(s: Shapes, x: number, y: number, r: number, color = EYE): void {
  s.circle(x, -y, r, color);
  s.circle(x, y, r, color);
}

export const PET_DRAWINGS: Record<Element, (s: Shapes) => void> = {
  fire: (s) => {
    // A little flame with eyes: its tip trails behind it.
    s.poly([-1.3, 0, -0.5, -0.45, -0.1, -0.7, -0.1, 0.7, -0.5, 0.45], "#ff7043");
    s.circle(0.2, 0, 0.72, "#ff7043");
    s.circle(0.3, 0, 0.42, "#ffd54f");
    eyes(s, 0.55, 0.2, 0.1);
  },
  lava: (s) => {
    // A glowing slug with two eye stalks.
    s.ellipse(-0.1, 0, 1.1, 0.5, "#bf360c");
    for (const [x, y] of [[-0.6, 0.1], [-0.15, -0.15], [0.3, 0.12]]) s.circle(x, y, 0.13, "#ffab00");
    s.line([0.75, -0.15, 1.15, -0.4], 0.1, "#bf360c");
    s.line([0.75, 0.15, 1.15, 0.4], 0.1, "#bf360c");
    eyes(s, 1.15, 0.4, 0.12, "#ffcc80");
  },
  earth: (s) => {
    // A pebble with four little legs.
    for (const x of [-0.45, 0.45]) for (const y of [-0.75, 0.75]) s.circle(x, y, 0.2, "#5d4037");
    s.poly([-0.95, -0.2, -0.5, -0.7, 0.3, -0.75, 0.9, -0.3, 0.95, 0.3, 0.4, 0.75, -0.4, 0.7, -0.9, 0.35], "#8d7b6a");
    s.circle(-0.3, 0.2, 0.12, "#6d5e50");
    eyes(s, 0.6, 0.22, 0.1);
  },
  nature: (s) => {
    // A beetle with a leaf on its back.
    for (const x of [-0.4, 0, 0.4]) s.line([x, -0.9, x, 0.9], 0.1, "#1b5e20");
    s.ellipse(-0.1, 0, 0.8, 0.6, "#2e7d32");
    s.circle(0.75, 0, 0.32, "#1b5e20");
    s.ellipse(-0.15, 0, 0.55, 0.25, "#8bc34a", 0.5);
    eyes(s, 0.9, 0.15, 0.07, "#c5e1a5");
  },
  ice: (s) => {
    // A little penguin: black back and head, flippers, orange beak and feet.
    for (const y of [-0.25, 0.25]) s.circle(-0.8, y, 0.15, "#ffa000");
    for (const side of [-1, 1]) s.ellipse(-0.05, side * 0.72, 0.42, 0.15, "#37474f");
    s.ellipse(-0.1, 0, 0.85, 0.65, "#263238");
    s.circle(0.55, 0, 0.45, "#263238");
    s.poly([0.92, -0.12, 1.3, 0, 0.92, 0.12], "#ffa000");
    eyes(s, 0.72, 0.18, 0.08, "#fff");
  },
  water: (s) => {
    // A little fish in an air bubble.
    s.translucent();
    s.circle(0, 0, 1, "#bbdefb");
    s.opaque();
    s.poly([-0.35, 0, -0.75, -0.3, -0.75, 0.3], "#1e63d6");
    s.ellipse(0.1, 0, 0.5, 0.26, "#1e63d6");
    s.circle(0.4, -0.08, 0.07, "#fff");
    s.circle(0.45, -0.55, 0.14, "#fff");
  },
  air: (s) => {
    // A little cloud that puffs: small puffs drift behind it.
    s.translucent();
    s.circle(-1.15, 0.05, 0.22, "#eceff1");
    s.circle(-1.42, -0.15, 0.13, "#eceff1");
    s.opaque();
    s.circle(-0.4, 0.1, 0.5, "#eceff1");
    s.circle(0.1, -0.28, 0.52, "#eceff1");
    s.circle(0.4, 0.2, 0.5, "#eceff1");
    s.circle(-0.05, 0.3, 0.45, "#eceff1");
    eyes(s, 0.6, 0.18, 0.08);
  },
};

/** Draws the pet of this element at its pose: a shadow on the ground, the pet above it (bobbing). */
export function drawPet(ctx: CanvasRenderingContext2D, pet: Element, pose: PetPose): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(pose.x + 1.5, pose.y + 2.5, PET_RADIUS * 0.85, PET_RADIUS * 0.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = SHADOW;
  ctx.fill();
  ctx.translate(pose.x, pose.y + pose.bob);
  ctx.rotate(pose.angle);
  ctx.scale(PET_RADIUS, PET_RADIUS);
  PET_DRAWINGS[pet](canvasShapes(ctx, 0.9 / PET_RADIUS, OUTLINE));
  ctx.restore();
}
