import { ALTAR_RADIUS, ELEMENT_COLORS, type Element, type Marker } from "@wowrs/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/**
 * Altars are drawn as a big round stone seen from above, with the symbol of their element in
 * the middle, as big as the stone the server uses to block movement (ALTAR_RADIUS).
 */

/** The element of every altar. */
export const ALTAR_ELEMENTS: Partial<Record<Marker, Element>> = {
  natureAltar: "nature",
  steamAltar: "steam",
  lavaAltar: "lava",
  fireAltar: "fire",
  iceAltar: "ice",
  waterAltar: "water",
  earthAltar: "earth",
};

const STONE_COLOR = "#8e8a84";
const STONE_RIM_COLOR = "#6f6b66";
const STONE_TOP_COLOR = "#a19d97";
const STONE_OUTLINE = "#3f3c38";
const STONE_SHADOW = "rgba(0, 0, 0, 0.3)";
/** The symbol fits in a circle of this part of the stone's radius. */
const SYMBOL_SCALE = 0.55;

/**
 * The symbol of each element, in units of the symbol's radius (it fits in the unit circle), in
 * the element's color with a few lighter or darker parts.
 */
export const ELEMENT_SYMBOLS: Record<Element, (s: Shapes) => void> = {
  fire: (s) => {
    // A flame: a pointed drop with a yellow heart.
    s.poly([0, -1, 0.35, -0.4, 0.6, 0.15, 0.5, 0.6, 0, 0.9, -0.5, 0.6, -0.6, 0.15, -0.35, -0.4], ELEMENT_COLORS.fire);
    s.poly([0, -0.2, 0.25, 0.25, 0.2, 0.6, 0, 0.7, -0.2, 0.6, -0.25, 0.25], "#ffd54f");
  },
  water: (s) => {
    // A drop of water.
    s.poly([0, -1, 0.3, -0.45, 0.6, 0.05, 0.6, 0.45, 0.35, 0.8, 0, 0.9, -0.35, 0.8, -0.6, 0.45, -0.6, 0.05, -0.3, -0.45], ELEMENT_COLORS.water);
    s.ellipse(-0.25, 0.35, 0.1, 0.2, "#90caf9", 0.4);
  },
  earth: (s) => {
    // A mountain with a second one behind it.
    s.poly([-0.8, 0.55, -0.3, -0.45, 0.1, 0.25, 0.4, -0.15, 0.8, 0.55], ELEMENT_COLORS.earth);
    s.poly([-0.3, -0.45, -0.12, -0.1, -0.47, -0.1], "#c49a6c");
  },
  nature: (s) => {
    // A leaf with a stem and a vein.
    s.ellipse(0, -0.1, 0.45, 0.85, ELEMENT_COLORS.nature, 0.6);
    s.line([-0.45, 0.85, 0.35, -0.6], 0.1, "#1b5e20");
  },
  ice: (s) => {
    // A snowflake: three crossing lines with small branches.
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const c = Math.cos(a);
      const n = Math.sin(a);
      s.line([-c * 0.95, -n * 0.95, c * 0.95, n * 0.95], 0.16, ELEMENT_COLORS.ice);
      for (const end of [-1, 1]) {
        const x = c * 0.6 * end;
        const y = n * 0.6 * end;
        for (const turn of [-0.7, 0.7]) {
          const b = a + (end < 0 ? Math.PI : 0) + turn;
          s.line([x, y, x + Math.cos(b) * 0.3, y + Math.sin(b) * 0.3], 0.12, ELEMENT_COLORS.ice);
        }
      }
    }
  },
  lava: (s) => {
    // A pool of molten rock with a bright glow and dark crust.
    s.circle(0, 0, 0.85, ELEMENT_COLORS.lava);
    s.circle(0, 0, 0.6, "#ff6d00");
    s.circle(0.1, -0.1, 0.3, "#ffca28");
    s.circle(-0.35, 0.3, 0.13, "#4e1a00");
    s.circle(0.35, 0.35, 0.1, "#4e1a00");
  },
  steam: (s) => {
    // Three wavy plumes rising, white so they show on the grey stone (the steam color is grey).
    for (const x of [-0.5, 0, 0.5]) {
      s.line([x, 0.85, x + 0.18, 0.45, x - 0.18, 0.05, x + 0.18, -0.35, x, -0.8], 0.16, "#f5f5f5");
    }
  },
};

/** Draws an altar of `element` centered at world (x, y). */
export function drawAltar(ctx: CanvasRenderingContext2D, element: Element, x: number, y: number): void {
  ctx.save();
  // Shadow to the lower right, like the rest of the world (light from the upper left).
  ctx.beginPath();
  ctx.arc(x + 3, y + 3, ALTAR_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = STONE_SHADOW;
  ctx.fill();
  // The stone: a dark rim, a top that is lit from the upper left and a flat middle.
  ctx.translate(x, y);
  ctx.scale(ALTAR_RADIUS, ALTAR_RADIUS);
  const stone = canvasShapes(ctx, 1.5 / ALTAR_RADIUS, STONE_OUTLINE);
  stone.circle(0, 0, 1, STONE_RIM_COLOR);
  stone.circle(-0.06, -0.06, 0.86, STONE_TOP_COLOR);
  stone.circle(0, 0, 0.72, STONE_COLOR);
  ctx.scale(SYMBOL_SCALE, SYMBOL_SCALE);
  ELEMENT_SYMBOLS[element](canvasShapes(ctx, 1 / (ALTAR_RADIUS * SYMBOL_SCALE), STONE_OUTLINE));
  ctx.restore();
}

/**
 * Draws the symbol of `element` on a small round stone of radius `radius` centered at (x, y),
 * like the middle of its altar (used on the elemental spells). Any transform is kept.
 */
export function drawSymbolStone(ctx: CanvasRenderingContext2D, element: Element, x: number, y: number, radius: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  canvasShapes(ctx, 1.5 / radius, STONE_OUTLINE).circle(0, 0, 1, STONE_COLOR);
  const symbol = SYMBOL_SCALE / 0.72; // the symbol fills the stone like it fills the altar's middle
  ctx.scale(symbol, symbol);
  ELEMENT_SYMBOLS[element](canvasShapes(ctx, 1 / (radius * symbol), STONE_OUTLINE));
  ctx.restore();
}
