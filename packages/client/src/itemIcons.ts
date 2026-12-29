import { ARMOUR_ITEMS, BEST_ELEMENTS, ELEMENTS, ELEMENT_COLORS, armourMade, armourOf, isPlainItem, type ArmourItem, type ArmourPiece, type FusedItem, type ItemType, type PlainItem } from "@prymoris/shared";

/**
 * The pictures of the items in the inventory, made of simple shapes (see Jobs in docs/DESIGN.md).
 * Each is drawn around (0, 0) in units of half the picture's size: -1 to 1 is the whole picture.
 */

type Ctx = CanvasRenderingContext2D;
const OUTLINE = "#1e1a16";

function shape(ctx: Ctx, path: () => void, fill: string, width = 0.08): void {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

const circle = (ctx: Ctx, x: number, y: number, r: number, fill: string) => shape(ctx, () => ctx.arc(x, y, r, 0, Math.PI * 2), fill);
const ellipse = (ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0) =>
  shape(ctx, () => ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2), fill);
const poly = (ctx: Ctx, points: number[], fill: string) =>
  shape(
    ctx,
    () => {
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
    },
    fill,
  );

function fishIcon(ctx: Ctx): void {
  poly(ctx, [0.45, 0, 0.9, -0.4, 0.9, 0.4], "#7fa7c4");
  ellipse(ctx, -0.1, 0, 0.62, 0.32, "#a9c8de");
  circle(ctx, -0.48, -0.06, 0.07, "#111");
}

function lumpIcon(ctx: Ctx, fill: string, specks: string): void {
  poly(ctx, [-0.7, 0.2, -0.45, -0.45, 0.1, -0.6, 0.65, -0.3, 0.7, 0.3, 0.2, 0.6, -0.4, 0.55], fill);
  for (const [x, y] of [[-0.25, -0.15], [0.25, 0.1], [-0.05, 0.3], [0.35, -0.3]]) circle(ctx, x, y, 0.09, specks);
}

function steakIcon(ctx: Ctx, meat: string, fat: string): void {
  shape(ctx, () => ctx.ellipse(0, 0.05, 0.75, 0.55, -0.3, 0, Math.PI * 2), fat);
  ellipse(ctx, -0.02, 0.05, 0.6, 0.42, meat, -0.3);
  circle(ctx, 0.25, -0.05, 0.12, "#f3e5d8");
}

/** A folded sheet with a row of little gulls at the top; each line of writing has its height and where it ends. */
function letterIcon(ctx: Ctx, paper: string, writing: readonly (readonly [y: number, end: number])[]): void {
  poly(ctx, [-0.6, -0.8, 0.6, -0.8, 0.6, 0.8, -0.6, 0.8], paper);
  ctx.beginPath();
  for (const x of [-0.36, 0, 0.36]) {
    ctx.moveTo(x - 0.13, -0.6);
    ctx.lineTo(x, -0.48);
    ctx.lineTo(x + 0.13, -0.6);
  }
  for (const [y, end] of writing) {
    ctx.moveTo(-0.42, y);
    ctx.lineTo(end, y);
  }
  ctx.stroke();
}

/** A color halfway between `hex` ("#rrggbb") and white: the trim of a piece of armour. */
function lighter(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) / 2);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

/** The pieces of elemental armour: the same shape for every element, in the color of the element with a lighter trim. */
const ARMOUR_SHAPES: Record<ArmourPiece, (ctx: Ctx, color: string, trim: string) => void> = {
  // A round helmet with a brim and a dark slit to look through.
  Helmet: (ctx, color, trim) => {
    shape(ctx, () => ctx.arc(0, 0.2, 0.7, Math.PI, 0), color);
    shape(ctx, () => ctx.rect(-0.82, 0.2, 1.64, 0.26), trim);
    shape(ctx, () => ctx.rect(-0.45, -0.12, 0.9, 0.14), "#222");
    circle(ctx, 0, -0.55, 0.12, trim);
  },
  // A breastplate with shoulders and a band across the middle.
  Armour: (ctx, color, trim) => {
    poly(ctx, [-0.85, -0.6, -0.3, -0.75, 0, -0.55, 0.3, -0.75, 0.85, -0.6, 0.65, -0.1, 0.55, 0.8, -0.55, 0.8, -0.65, -0.1], color);
    shape(ctx, () => ctx.rect(-0.58, 0.12, 1.16, 0.18), trim);
    circle(ctx, 0, -0.2, 0.14, trim);
  },
  // Two legs under a waistband.
  Leggings: (ctx, color, trim) => {
    poly(ctx, [-0.6, -0.55, 0.6, -0.55, 0.62, 0.9, 0.12, 0.9, 0, -0.05, -0.12, 0.9, -0.62, 0.9], color);
    shape(ctx, () => ctx.rect(-0.64, -0.78, 1.28, 0.26), trim);
    for (const x of [-0.37, 0.37]) shape(ctx, () => ctx.rect(x - 0.25, 0.62, 0.5, 0.14), trim);
  },
  // Two gloves with a thumb and a cuff each.
  Gloves: (ctx, color, trim) => {
    for (const side of [-1, 1]) {
      const x = side * 0.42;
      ellipse(ctx, x + side * 0.24, 0.0, 0.1, 0.22, color, side * -0.6);
      ellipse(ctx, x, -0.18, 0.3, 0.42, color);
      shape(ctx, () => ctx.rect(x - 0.27, 0.22, 0.54, 0.3), trim);
    }
  },
  // Two boots, with the toes pointing outwards and a cuff at the top.
  Boots: (ctx, color, trim) => {
    for (const side of [-1, 1]) {
      const x = side * 0.42;
      poly(ctx, [x - side * 0.18, -0.6, x + side * 0.18, -0.6, x + side * 0.18, 0.3, x + side * 0.5, 0.42, x + side * 0.5, 0.75, x - side * 0.2, 0.75], color);
      shape(ctx, () => ctx.rect(x - 0.22, -0.78, 0.44, 0.24), trim);
    }
  },
};

function armourIcons(): Record<ArmourItem, (ctx: Ctx) => void> {
  return Object.fromEntries(
    ARMOUR_ITEMS.map((item) => {
      const { element, piece } = armourOf(item)!;
      const color = ELEMENT_COLORS[element];
      return [item, (ctx: Ctx) => ARMOUR_SHAPES[piece](ctx, color, lighter(color))];
    }),
  ) as Record<ArmourItem, (ctx: Ctx) => void>;
}

/** The colors of the elements that fused armour has the most of, the most first. */
export function fusedColors(item: string): string[] {
  const made = armourMade(item)?.made ?? {};
  return ELEMENTS.filter((e) => made[e])
    .sort((a, b) => made[b]! - made[a]!)
    .slice(0, BEST_ELEMENTS)
    .map((e) => ELEMENT_COLORS[e]);
}

/** Half the width of all bands of fused armour together, across them: the pictures fit in it. */
const BANDS_REACH = 0.8;

/** Fused armour: the shape of its piece in slanting bands of its elements (every piece shows them all, also two boots), with a golden trim. */
function fusedIcon(ctx: Ctx, item: FusedItem): void {
  const armour = armourMade(item);
  if (!armour) return;
  const colors = fusedColors(item);
  colors.forEach((color, i) => {
    // The first and the last band go on to the edge.
    const edge = (n: number) => (n === 0 ? -2 : n === colors.length ? 2 : BANDS_REACH * ((2 * n) / colors.length - 1));
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.rect(edge(i), -2, edge(i + 1) - edge(i), 4);
    ctx.rotate(-Math.PI / 4);
    ctx.clip();
    ARMOUR_SHAPES[armour.piece](ctx, color, "#f5c542");
    ctx.restore();
  });
}

/** The cord of a talisman, with a disc on it; what is on the disc comes after it. */
function talisman(ctx: Ctx, disc: string): void {
  poly(ctx, [-0.5, -0.9, -0.36, -0.9, 0, -0.35, 0.36, -0.9, 0.5, -0.9, 0.08, -0.2, -0.08, -0.2], "#6d4c2f");
  circle(ctx, 0, 0.25, 0.62, disc);
}

const ICONS: Record<PlainItem, (ctx: Ctx) => void> = {
  fish: fishIcon,
  log: (ctx) => {
    poly(ctx, [-0.8, -0.3, 0.55, -0.3, 0.55, 0.3, -0.8, 0.3], "#8d5a2b");
    ellipse(ctx, 0.55, 0, 0.18, 0.3, "#d7a86e");
    ellipse(ctx, 0.55, 0, 0.08, 0.14, "#b07f45");
  },
  copperOre: (ctx) => lumpIcon(ctx, "#8a7b6c", "#d9822b"),
  ironOre: (ctx) => lumpIcon(ctx, "#4a4a4f", "#8c8c94"),
  ironBar: (ctx) => {
    poly(ctx, [-0.8, 0.35, -0.55, -0.3, 0.55, -0.3, 0.8, 0.35], "#9ea7ad");
    poly(ctx, [-0.5, -0.3, -0.35, -0.5, 0.35, -0.5, 0.5, -0.3], "#c7cfd4");
  },
  rawMeat: (ctx) => steakIcon(ctx, "#c8423e", "#f0c8c0"),
  cookedMeat: (ctx) => steakIcon(ctx, "#8a4b22", "#c99a62"),
  burntMeat: (ctx) => steakIcon(ctx, "#241712", "#4d3a2e"),
  iceBlock: (ctx) => {
    poly(ctx, [-0.6, -0.25, 0.25, -0.25, 0.25, 0.65, -0.6, 0.65], "#b9e6f7");
    poly(ctx, [-0.6, -0.25, -0.25, -0.6, 0.6, -0.6, 0.25, -0.25], "#e3f6fd");
    poly(ctx, [0.25, -0.25, 0.6, -0.6, 0.6, 0.3, 0.25, 0.65], "#8fd0ea");
  },
  malt: (ctx) => {
    ellipse(ctx, 0, 0.15, 0.6, 0.6, "#d9b97a");
    poly(ctx, [-0.25, -0.4, 0.25, -0.4, 0.15, -0.75, -0.15, -0.75], "#d9b97a");
    shape(ctx, () => ctx.rect(-0.28, -0.48, 0.56, 0.12), "#7a5a2a");
  },
  barrelOfAle: (ctx) => {
    ellipse(ctx, 0, 0, 0.55, 0.75, "#9c6b3a");
    for (const y of [-0.45, 0.45]) shape(ctx, () => ctx.rect(-0.5, y - 0.06, 1, 0.12), "#555");
    poly(ctx, [-0.12, -0.75, 0.12, -0.75, 0.08, -0.6, -0.08, -0.6], "#3b2a17");
  },
  // A small round red flask with a cork.
  healthPotion: (ctx) => {
    shape(ctx, () => ctx.rect(-0.16, -0.62, 0.32, 0.3), "#cfe3ea");
    shape(ctx, () => ctx.rect(-0.2, -0.82, 0.4, 0.22), "#a0703c");
    circle(ctx, 0, 0.22, 0.58, "#d7263d");
    circle(ctx, -0.2, 0.05, 0.12, "#f5a3ad");
  },
  // Its writing stops halfway.
  gullLetter: (ctx) => letterIcon(ctx, "#f1e6c8", [[-0.2, 0.42], [0.05, 0.42], [0.3, -0.05]]),
  // A wooden crate with a cross of planks and a grey gull on it.
  salvage: (ctx) => {
    poly(ctx, [-0.7, -0.6, 0.7, -0.6, 0.7, 0.65, -0.7, 0.65], "#a97c48");
    for (const y of [-0.6, 0.45]) shape(ctx, () => ctx.rect(-0.7, y, 1.4, 0.2), "#7a5230");
    poly(ctx, [-0.5, -0.12, -0.2, -0.22, 0, 0.02, 0.2, -0.22, 0.5, -0.12, 0.2, -0.02, 0, 0.24, -0.2, -0.02], "#e3e6e8");
  },
  // A pink spiral shell with its point up.
  driftmoorShell: (ctx) => {
    poly(ctx, [0, -0.85, 0.32, -0.3, -0.32, -0.3], "#f8bbd0");
    ellipse(ctx, 0, -0.12, 0.5, 0.3, "#f4a6bd");
    ellipse(ctx, 0, 0.32, 0.7, 0.42, "#f8bbd0");
    ellipse(ctx, 0.2, 0.36, 0.32, 0.2, "#8e4a63", -0.4);
  },
  // Green with age.
  // A rolled-up parchment with a purple ribbon.
  teleportScroll: (ctx) => {
    shape(ctx, () => ctx.rect(-0.55, -0.32, 1.1, 0.64), "#ecd9a8");
    for (const x of [-0.6, 0.6]) ellipse(ctx, x, 0, 0.14, 0.4, "#d8c084");
    shape(ctx, () => ctx.rect(-0.1, -0.34, 0.2, 0.68), "#7b3fa0");
    poly(ctx, [-0.1, 0.3, -0.28, 0.72, -0.02, 0.5], "#7b3fa0");
    poly(ctx, [0.1, 0.3, 0.28, 0.72, 0.02, 0.5], "#7b3fa0");
  },
  // A big, heavy gold ring with a brown stone.
  giantsRing: (ctx) => {
    circle(ctx, 0, 0.1, 0.72, "#c9a227");
    circle(ctx, 0, 0.1, 0.42, "#2b2b2b");
    ellipse(ctx, 0, -0.62, 0.26, 0.2, "#8d6e63");
  },
  // A blue drop in a silver disc, on a cord.
  waterTalisman: (ctx) => {
    talisman(ctx, "#cfd8dc");
    circle(ctx, 0, 0.38, 0.28, "#1e63d6");
    poly(ctx, [0, -0.2, 0.25, 0.28, -0.25, 0.28], "#1e63d6");
  },
  // A flame in a gold disc, on a cord.
  fireTalisman: (ctx) => {
    talisman(ctx, "#f5c542");
    poly(ctx, [0, -0.2, 0.3, 0.25, 0.22, 0.55, 0, 0.66, -0.22, 0.55, -0.3, 0.25, -0.1, 0.32], "#e64a19");
    poly(ctx, [0.02, 0.18, 0.14, 0.42, 0, 0.56, -0.14, 0.42], "#ffca28");
  },
  // A green leaf in a wooden disc, on a cord.
  natureTalisman: (ctx) => {
    talisman(ctx, "#a1774a");
    poly(ctx, [0, -0.22, 0.3, 0.12, 0.26, 0.45, 0, 0.68, -0.26, 0.45, -0.3, 0.12], "#43a047");
    poly(ctx, [-0.03, -0.05, 0.03, -0.05, 0.03, 0.68, -0.03, 0.68], "#1b5e20");
  },
  // A snow star in a dark blue disc, on a cord.
  iceTalisman: (ctx) => {
    talisman(ctx, "#35618f");
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      const [x, y] = [Math.cos(a + Math.PI / 2) * 0.46, Math.sin(a + Math.PI / 2) * 0.46];
      const [u, v] = [-y * 0.15, x * 0.15];
      poly(ctx, [-x, 0.25 - y, u, 0.25 + v, x, 0.25 + y, -u, 0.25 - v], "#d8f3ff");
    }
    circle(ctx, 0, 0.25, 0.12, "#81d4fa");
  },
  // Three gusts of wind in a white disc, on a cord.
  airTalisman: (ctx) => {
    talisman(ctx, "#f1f4f6");
    for (const [x, y, w] of [[0.04, 0, 0.3], [-0.06, 0.25, 0.42], [0.08, 0.5, 0.28]]) poly(ctx, [x - w, y, x, y - 0.1, x + w, y - 0.02, x + w * 0.7, y + 0.08, x, y + 0.02], "#7c8b95");
  },
  // A brown mountain in a disc of green copper, on a cord.
  earthTalisman: (ctx) => {
    talisman(ctx, "#7fa08a");
    poly(ctx, [-0.46, 0.52, -0.1, -0.16, 0.1, 0.12, 0.2, 0.02, 0.46, 0.52], "#8d5524");
    poly(ctx, [-0.1, -0.16, 0.02, 0.01, -0.09, 0.12, -0.22, 0.07], "#d7b98e");
  },
  // Glowing cracks in a dark brown disc, on a cord.
  lavaTalisman: (ctx) => {
    talisman(ctx, "#6b5149");
    circle(ctx, 0, 0.25, 0.26, "#8b0000");
    for (const a of [0.3, 1.6, 2.8, 4.1, 5.3]) {
      const [x, y] = [Math.cos(a), Math.sin(a)];
      poly(ctx, [-y * 0.1, 0.25 + x * 0.1, x * 0.54, 0.25 + y * 0.54, y * 0.1, 0.25 - x * 0.1], "#ff6d1f");
    }
    circle(ctx, 0, 0.25, 0.14, "#ffb03a");
  },
  // A red book with a flame on it.
  tomeOfFire: (ctx) => {
    poly(ctx, [-0.6, -0.75, 0.6, -0.75, 0.6, 0.8, -0.6, 0.8], "#f1e6c8");
    poly(ctx, [-0.6, -0.8, 0.5, -0.8, 0.5, 0.7, -0.6, 0.7], "#8e1b1b");
    shape(ctx, () => ctx.rect(-0.6, -0.8, 0.2, 1.5), "#5d1010");
    poly(ctx, [0.06, -0.5, 0.34, 0, 0.26, 0.32, 0.06, 0.44, -0.16, 0.32, -0.22, 0, -0.06, 0.06], "#ff7a1a");
    poly(ctx, [0.07, -0.05, 0.18, 0.2, 0.06, 0.34, -0.06, 0.2], "#ffca28");
  },
  // A round shield of the sea, with a wave and a shell in the middle.
  wardensShield: (ctx) => {
    circle(ctx, 0, 0, 0.82, "#7f9aa3");
    circle(ctx, 0, 0, 0.64, "#1f5f73");
    poly(ctx, [-0.6, 0.12, -0.3, -0.12, 0, 0.12, 0.3, -0.12, 0.6, 0.12, 0.4, 0.46, 0, 0.62, -0.4, 0.46], "#3fa7a0");
    circle(ctx, 0, -0.05, 0.2, "#d9e4c8");
  },
  // A bow of living wood, with a green leaf and an arrow.
  heartwoodBow: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-0.3, -0.85);
    ctx.lineTo(-0.3, 0.85);
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = "#e8e0c8";
    ctx.stroke();
    shape(ctx, () => { ctx.arc(-0.55, 0, 0.9, -1.25, 1.25); ctx.arc(-0.62, 0, 0.76, 1.25, -1.25, true); ctx.closePath(); }, "#8a5a2b");
    shape(ctx, () => ctx.rect(-0.7, -0.05, 1.25, 0.1), "#c9a06a");
    poly(ctx, [0.85, 0, 0.5, -0.17, 0.5, 0.17], "#b0bec5");
    ellipse(ctx, 0.12, -0.55, 0.12, 0.24, "#43a047", 0.7);
  },
  // The shell of a hermit crab as a breastplate: ridges, and a dark opening.
  borrowedShell: (ctx) => {
    poly(ctx, [0, -0.85, 0.6, -0.5, 0.8, 0.15, 0.5, 0.75, -0.5, 0.75, -0.8, 0.15, -0.6, -0.5], "#c98b5e");
    poly(ctx, [0, -0.85, 0.22, -0.4, 0.26, 0.2, 0, 0.3, -0.26, 0.2, -0.22, -0.4], "#e6b98a");
    ellipse(ctx, 0, 0.45, 0.42, 0.2, "#4a2a22");
  },
  // A dark staff with a lightning bolt in a ring.
  stormcallerStaff: (ctx) => {
    poly(ctx, [-0.8, 0.7, -0.68, 0.84, 0.2, -0.04, 0.08, -0.18], "#4e4a5e");
    circle(ctx, 0.35, -0.35, 0.48, "#8fb3d9");
    circle(ctx, 0.35, -0.35, 0.34, "#25304a");
    poly(ctx, [0.44, -0.68, 0.16, -0.3, 0.33, -0.3, 0.24, -0.02, 0.54, -0.42, 0.37, -0.42], "#ffe35a");
  },
  // A bronze ring with a little clock on it.
  timeStopper: (ctx) => {
    circle(ctx, 0, 0.3, 0.56, "#b07b3a");
    circle(ctx, 0, 0.3, 0.34, "#2b2b2b");
    circle(ctx, 0, -0.38, 0.42, "#d9a55a");
    circle(ctx, 0, -0.38, 0.3, "#dff3fb");
    poly(ctx, [-0.03, -0.6, 0.03, -0.6, 0.03, -0.35, -0.03, -0.35], "#222");
    poly(ctx, [0, -0.42, 0.18, -0.42, 0.18, -0.36, 0, -0.36], "#222");
  },
  // A hammer with the skull of a ram for a head.
  ramheadMaul: (ctx) => {
    shape(ctx, () => ctx.rect(-0.09, -0.2, 0.18, 1.05), "#7a5230");
    for (const side of [-1, 1]) {
      circle(ctx, side * 0.52, -0.42, 0.32, "#a08a6a");
      circle(ctx, side * 0.52, -0.42, 0.13, "#5d4a36");
    }
    poly(ctx, [-0.34, -0.8, 0.34, -0.8, 0.28, -0.2, 0.12, 0.1, -0.12, 0.1, -0.28, -0.2], "#e9e0cc");
    for (const x of [-0.15, 0.15]) circle(ctx, x, -0.45, 0.07, "#222");
  },
  // A coat of patches.
  ragCoat: (ctx) => {
    poly(ctx, [-0.85, -0.5, -0.3, -0.75, 0, -0.5, 0.3, -0.75, 0.85, -0.5, 0.65, 0, 0.6, 0.85, 0.2, 0.7, -0.15, 0.88, -0.6, 0.75, -0.65, 0], "#7d6b52");
    poly(ctx, [-0.45, -0.25, -0.1, -0.3, -0.12, 0.1, -0.48, 0.08], "#a5573f");
    poly(ctx, [0.1, 0.1, 0.45, 0.05, 0.42, 0.42, 0.12, 0.45], "#5f7a55");
    poly(ctx, [-0.4, 0.3, -0.12, 0.28, -0.1, 0.55, -0.42, 0.58], "#c2a35c");
  },
  // An old crown with dark holes where its stones were.
  hollowCrown: (ctx) => {
    poly(ctx, [-0.75, 0.55, -0.85, -0.45, -0.4, 0, 0, -0.7, 0.4, 0, 0.85, -0.45, 0.75, 0.55], "#b99b4a");
    shape(ctx, () => ctx.rect(-0.76, 0.35, 1.52, 0.28), "#8c7332");
    for (const x of [-0.45, 0, 0.45]) circle(ctx, x, 0.16, 0.11, "#1b1712");
  },
  // Two boots with legs like those of a spider.
  crawlerBoots: (ctx) => {
    for (const side of [-1, 1]) for (const y of [-0.3, 0, 0.3]) poly(ctx, [side * 0.55, y, side * 0.95, y + 0.12, side * 0.55, y + 0.12], "#d8cfb8");
    ARMOUR_SHAPES.Boots(ctx, "#4b3a4f", "#d8cfb8");
  },
  // A white and light blue feather.
  winterFeather: (ctx) => {
    poly(ctx, [0.6, -0.85, 0.7, -0.3, 0.3, 0.25, -0.3, 0.5, -0.35, 0, 0, -0.55], "#e3f6fd");
    poly(ctx, [0.6, -0.85, 0.7, -0.3, 0.3, 0.25, -0.3, 0.5], "#a9d8ee");
    poly(ctx, [0.58, -0.82, 0.62, -0.78, -0.62, 0.86, -0.7, 0.8], "#7fa7c4");
  },
  ...armourIcons(),
};

/** Draws the picture of an item centered on (x, y), `size` pixels big. */
export function drawItem(ctx: CanvasRenderingContext2D, item: ItemType, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 2, size / 2);
  ctx.lineJoin = "round";
  if (isPlainItem(item)) ICONS[item](ctx);
  else fusedIcon(ctx, item);
  ctx.restore();
}
