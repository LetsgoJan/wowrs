import { TILE_SIZE, mapFurniture, type FurnitureType, type GameMap } from "@prymoris/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/**
 * The furniture and decoration inside the houses (see Insides of houses in docs/DESIGN.md), seen from above with simple
 * shapes. A drawing is in tiles: (0, 0) is the top left corner of the piece, (w, h) its bottom right corner.
 */

const WOOD = "#8b5a2b";
const WOOD_DARK = "#6d4422";
const WOOD_LIGHT = "#b07a45";
const IRON = "#4a4f55";
const IRON_LIGHT = "#7d848c";
const GOLD = "#e0b23a";
const GOLD_DARK = "#b8860b";

function rect(s: Shapes, x: number, y: number, w: number, h: number, color: string): void {
  s.poly([x, y, x + w, y, x + w, y + h, x, y + h], color);
}

/** A barrel from above: a round lid with two hoops. */
function barrel(s: Shapes, cx: number, cy: number, r: number, top: string): void {
  s.circle(cx, cy, r, WOOD);
  s.circle(cx, cy, r * 0.82, WOOD_DARK);
  s.circle(cx, cy, r * 0.7, top);
}

export const FURNITURE_DRAWINGS: Record<FurnitureType, (s: Shapes, w: number, h: number) => void> = {
  bellows: (s) => {
    // A leather wedge with pleats and a nozzle pointing at the furnace.
    s.line([0.5, 0.3, 0.75, 0.02], 0.12, IRON);
    s.poly([0.15, 0.92, 0.85, 0.92, 0.65, 0.25, 0.35, 0.25], "#7a5230");
    for (const y of [0.45, 0.6, 0.75]) s.line([0.3, y, 0.7, y], 0.04, "#4e3420");
    rect(s, 0.1, 0.85, 0.8, 0.1, WOOD_DARK);
  },
  anvil: (s) => {
    // The iron block with its horn, on a wooden stump.
    s.circle(0.5, 0.5, 0.42, WOOD_DARK);
    s.poly([0.12, 0.34, 0.68, 0.34, 0.95, 0.5, 0.68, 0.66, 0.12, 0.66], IRON);
    rect(s, 0.18, 0.4, 0.45, 0.2, IRON_LIGHT);
  },
  coalHeap: (s, w, h) => {
    // A heap of black lumps.
    for (const [x, y, r] of [[0.4, 0.55, 0.32], [0.9, 0.45, 0.4], [1.45, 0.55, 0.34], [0.7, 0.7, 0.25], [1.2, 0.75, 0.22], [1.1, 0.3, 0.2]]) s.circle((x * w) / 2, (y * h), r, "#22201e");
    for (const [x, y] of [[0.8, 0.35], [1.3, 0.5], [0.45, 0.45]]) s.circle(x, y, 0.07, "#4a4642");
  },
  quenchTrough: (s, w, h) => {
    // A long wooden trough of water.
    rect(s, 0.1, 0.1, w - 0.2, h - 0.2, WOOD);
    rect(s, 0.22, 0.22, w - 0.44, h - 0.44, "#3f7fae");
    s.line([0.35, 0.6, 0.6, 0.6], 0.04, "#8cc3e8");
  },
  toolRack: (s, w) => {
    // A board on the wall with hammers, tongs and a saw hanging from it.
    rect(s, 0, 0.05, w, 0.18, WOOD_DARK);
    for (let i = 0; i < w; i++) {
      const x = i + 0.5;
      const kind = i % 3;
      if (kind === 0) {
        s.line([x, 0.2, x, 0.8], 0.08, WOOD_LIGHT);
        rect(s, x - 0.18, 0.7, 0.36, 0.16, IRON);
      } else if (kind === 1) {
        s.line([x - 0.1, 0.2, x - 0.05, 0.85], 0.06, IRON);
        s.line([x + 0.1, 0.2, x + 0.05, 0.85], 0.06, IRON);
      } else {
        s.poly([x - 0.12, 0.2, x + 0.12, 0.2, x + 0.06, 0.85, x - 0.06, 0.85], IRON_LIGHT);
      }
    }
  },
  workbench: (s, w, h) => {
    // A heavy table with a hammer and tongs on it.
    rect(s, 0.05, 0.05, w - 0.1, h - 0.1, WOOD);
    s.line([0.5, 0.4, 0.5, 1.3], 0.1, WOOD_LIGHT);
    rect(s, 0.3, 0.3, 0.4, 0.18, IRON);
    s.line([0.35, 2.1, 0.45, 3.2], 0.06, IRON);
    s.line([0.65, 2.1, 0.55, 3.2], 0.06, IRON);
    s.circle(0.5, 1.75, 0.14, IRON_LIGHT);
  },
  grindstone: (s) => {
    // A round stone in a wooden frame, with a crank.
    rect(s, 0.15, 0.2, 0.7, 0.6, WOOD_DARK);
    s.ellipse(0.5, 0.5, 0.18, 0.4, "#a8a39b");
    s.line([0.5, 0.5, 0.92, 0.5, 0.92, 0.75], 0.06, IRON);
  },
  swordBarrel: (s) => {
    // A barrel full of swords: their hilts and guards stick out.
    barrel(s, 0.5, 0.5, 0.45, "#3a2a1a");
    for (const [x, y] of [[0.35, 0.4], [0.6, 0.35], [0.5, 0.62], [0.68, 0.58]]) {
      s.line([x - 0.12, y, x + 0.12, y], 0.05, GOLD_DARK);
      s.circle(x, y, 0.05, IRON_LIGHT);
    }
  },
  workTable: (s, w, h) => {
    // A long table with a cutting board, bread, a knife and vegetables.
    rect(s, 0.1, 0.1, w - 0.2, h - 0.2, WOOD_LIGHT);
    for (let x = 0.1; x < w - 0.2; x += 0.5) s.line([x + 0.5, 0.12, x + 0.5, h - 0.12], 0.02, WOOD);
    rect(s, 1.3, 1.0, 1.2, 0.9, "#d8b27a");
    s.line([1.5, 1.6, 2.3, 1.3], 0.06, IRON_LIGHT);
    s.ellipse(0.75, 0.8, 0.35, 0.22, "#c98a3d");
    s.ellipse(0.75, 1.45, 0.3, 0.2, "#d49a4a");
    for (const [x, y, c] of [[3.1, 0.7, "#e07a2f"], [3.35, 0.95, "#e07a2f"], [3.0, 1.9, "#6aa84f"], [3.3, 2.15, "#8e44ad"], [0.8, 2.2, "#c0392b"]] as const) s.circle(x, y, 0.16, c);
  },
  hangingHerbs: (s, w) => {
    // A string across, with bunches of herbs and sausages hanging from it.
    s.line([0.05, 0.25, w - 0.05, 0.25], 0.04, "#5a4630");
    for (let i = 0; i < 4; i++) {
      const x = 0.3 + i * ((w - 0.6) / 3);
      if (i % 2 === 0) s.poly([x - 0.15, 0.3, x + 0.15, 0.3, x, 0.9], "#5f8f3a");
      else s.ellipse(x, 0.55, 0.08, 0.25, "#9b3b2e");
    }
  },
  flourSacks: (s) => {
    // Two plump sacks, tied at the top.
    for (const x of [0.5, 1.5]) {
      s.ellipse(x, 0.55, 0.42, 0.38, "#e6d7b5");
      s.circle(x, 0.3, 0.1, "#b89a62");
    }
  },
  waterBarrel: (s, w, h) => barrel(s, w / 2, h / 2, Math.min(w, h) * 0.45, "#3f7fae"),
  potShelf: (s, w) => {
    // A shelf on the (south) wall with pots and pans.
    rect(s, 0, 0.5, w, 0.45, WOOD_DARK);
    for (let i = 0; i < w; i++) {
      const x = i + 0.5;
      if (i % 2 === 0) s.circle(x, 0.62, 0.3, "#b87333");
      else {
        s.circle(x, 0.62, 0.26, "#3a3a3a");
        s.line([x + 0.26, 0.62, x + 0.48, 0.45], 0.06, "#3a3a3a");
      }
    }
  },
  counter: (s, w, h) => {
    // A long wooden counter with a darker top edge, a closed flap at its east end, a bell, a ledger and coins.
    rect(s, 0, 0.05, w, h - 0.1, WOOD);
    rect(s, 0, 0.05, w, h * 0.3, WOOD_DARK);
    s.line([w - 1.5, 0.1, w - 1.5, h - 0.1], 0.15, "#3b2410");
    s.circle(w - 1.9, h / 2, 0.12, GOLD_DARK);
    s.circle(7.5, h * 0.6, 0.45, GOLD);
    s.circle(7.5, h * 0.6, 0.15, GOLD_DARK);
    rect(s, 3.2, h * 0.4, 1.4, 1, "#f4ecd8");
    s.line([3.9, h * 0.42, 3.9, h * 0.4 + 0.98], 0.06, "#8a7a5a");
    for (const [x, y] of [[10.2, 0.55], [10.8, 0.6], [10.5, 0.7]]) s.circle(x, y * h, 0.3, GOLD);
  },
  carpet: (s, w, h) => {
    // A red carpet with a gold border.
    rect(s, 0, 0.1, w, h - 0.2, GOLD_DARK);
    rect(s, 0.25, 0.35, w - 0.25, h - 0.7, "#a4282c");
    s.line([0.6, h / 2, w - 0.4, h / 2], 0.1, "#c9a227");
  },
  bench: (s, w, h) => {
    // A wooden bench: a back rest along the wall and a seat of planks.
    rect(s, 0.05, 0.1, w - 0.1, h * 0.3, WOOD_DARK);
    rect(s, 0.05, h * 0.4, w - 0.1, h * 0.55, WOOD);
    for (let x = 1; x < w; x++) s.line([x, h * 0.42, x, h * 0.93], 0.06, WOOD_DARK);
  },
  pottedPlant: (s, w, h) => {
    // A terracotta pot with a big, leafy plant.
    const r = Math.min(w, h) / 2;
    const cx = w / 2;
    const cy = h / 2;
    s.circle(cx, cy, r * 0.92, "#b5603a");
    s.circle(cx, cy, r * 0.75, "#7a3e22");
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s.ellipse(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42, r * 0.38, r * 0.2, "#3f8a3a", a);
    }
    s.circle(cx, cy, r * 0.25, "#5fae4f");
  },
  desk: (s, w, h) => {
    // A desk with an open ledger, an ink pot with a quill and a pair of scales.
    rect(s, 0.05, 0.1, w - 0.1, h - 0.2, WOOD_DARK);
    rect(s, 0.3, 0.35, 1.2, h - 0.7, "#f4ecd8");
    s.line([0.9, 0.38, 0.9, h - 0.38], 0.05, "#8a7a5a");
    s.circle(1.75, 0.5, 0.15, "#1c1c2a");
    s.line([1.75, 0.5, 2.05, 0.25], 0.06, "#ece6d6");
    s.line([1.9, h * 0.65, 2.7, h * 0.65], 0.1, GOLD_DARK);
    s.circle(1.9, h * 0.65, 0.28, GOLD);
    s.circle(2.7, h * 0.65, 0.28, GOLD);
  },
  strongbox: (s, w, h) => {
    // An iron box with bands and a big lock.
    rect(s, 0.15, 0.25, w - 0.3, h - 0.5, IRON);
    rect(s, 0.15, h / 2 - 0.15, w - 0.3, 0.3, IRON_LIGHT);
    s.circle(w / 2, h / 2, 0.25, GOLD);
    s.circle(w / 2, h / 2, 0.08, "#2b2118");
  },
  vaultBars: (s, _w, h) => {
    // Iron bars from wall to wall: a rail with the round tops of the bars along it.
    rect(s, 0.15, 0, 0.7, h, "#2f3237");
    for (let y = 0.25; y < h; y += 0.5) s.circle(0.5, y, 0.17, IRON_LIGHT);
  },
  chest: (s, w, h) => {
    // A wooden chest with gold bands, a lock, and gold peeking out under the lid.
    rect(s, 0.1, 0.2, w - 0.2, h - 0.4, WOOD);
    rect(s, 0.1, 0.2, w - 0.2, (h - 0.4) * 0.35, WOOD_DARK);
    for (const x of [0.45, w - 0.45]) s.line([x, 0.25, x, h - 0.25], 0.15, GOLD_DARK);
    s.circle(w / 2, h / 2, 0.2, GOLD);
    for (const x of [0.7, 1.0, 1.3]) s.circle(x, 0.35, 0.12, GOLD);
  },
  goldBars: (s, w, h) => {
    // A pyramid of gold bars.
    const bar = (x: number, y: number) => {
      // An ingot: its narrow top up, its wide foot down.
      s.poly([x + 0.1, y, x + 0.8, y, x + 0.9, y + 0.5, x, y + 0.5], GOLD);
      s.line([x + 0.22, y + 0.12, x + 0.68, y + 0.12], 0.05, "#f6d77a");
    };
    for (let i = 0; i < 3; i++) bar(0.05 + i * (w - 1) / 2, h - 0.7);
    for (let i = 0; i < 2; i++) bar(0.5 + i * (w - 1) / 2, h - 1.25);
    bar(w / 2 - 0.45, h - 1.8);
  },
  storeCounter: (s, w, h) => {
    // A wooden counter in a dark frame; a long one has a bell and scales with coins on it.
    rect(s, 0, 0, w, h, WOOD_DARK);
    rect(s, 0.12, 0.12, w - 0.24, h - 0.24, WOOD);
    for (let x = 1; x < w; x++) s.line([x, 0.15, x, h - 0.15], 0.04, WOOD_DARK);
    if (w < 6) return;
    s.circle(3, h / 2, 0.22, GOLD_DARK);
    s.circle(3, h / 2, 0.1, GOLD);
    s.line([w - 5.4, h / 2, w - 3.6, h / 2], 0.08, IRON);
    for (const x of [w - 5.4, w - 3.6]) s.circle(x, h / 2, 0.32, IRON_LIGHT);
    for (const [x, y] of [[w - 5.5, 0.45], [w - 5.3, 0.55]]) s.circle(x, y * h, 0.14, GOLD);
  },
  armourStand: (s, w, h) => {
    // A mannequin on a round wooden base, in a breastplate with shoulder plates and a helmet.
    const cx = w / 2;
    const cy = h / 2;
    s.circle(cx, cy, Math.min(w, h) * 0.45, WOOD_DARK);
    s.ellipse(cx, cy, 0.75, 0.45, IRON);
    s.circle(cx - 0.62, cy, 0.24, IRON_LIGHT);
    s.circle(cx + 0.62, cy, 0.24, IRON_LIGHT);
    s.ellipse(cx, cy, 0.55, 0.3, "#9aa1a9");
    s.circle(cx, cy, 0.28, IRON);
    s.line([cx - 0.14, cy, cx + 0.14, cy], 0.06, "#1c1e21");
  },
  displayTable: (s, w, h) => {
    // A table with armour laid out in the colors of the elements: helmets, gloves and boots.
    rect(s, 0.05, 0.05, w - 0.1, h - 0.1, WOOD_DARK);
    rect(s, 0.15, 0.15, w - 0.3, h - 0.3, WOOD_LIGHT);
    const colors = ["#e53935", "#1e88e5", "#7cb342", "#8d6e63", "#90caf9", "#fdd835", "#8e24aa"];
    let i = 0;
    for (let y = 0.7; y < h - 0.3; y += 0.85) {
      for (let x = 0.65; x < w - 0.3; x += 0.9) {
        const color = colors[i % colors.length];
        const kind = i % 3;
        if (kind === 0) {
          s.circle(x, y, 0.3, color);
          s.line([x - 0.15, y, x + 0.15, y], 0.06, "#1c1e21");
        } else if (kind === 1) {
          s.ellipse(x - 0.12, y, 0.12, 0.24, color);
          s.ellipse(x + 0.12, y, 0.12, 0.24, color);
        } else {
          s.ellipse(x - 0.13, y + 0.04, 0.11, 0.26, color);
          s.ellipse(x + 0.13, y + 0.04, 0.11, 0.26, color);
        }
        i++;
      }
    }
  },
  goodsShelf: (s, w, h) => {
    // A shelf on the wall with jars, rolls of cloth and boxes.
    rect(s, 0, h * 0.3, w, h * 0.4, WOOD_DARK);
    for (let i = 0; i < w; i++) {
      const x = i + 0.5;
      const kind = i % 4;
      if (kind === 0) s.circle(x, h / 2, 0.24, "#c99a5b");
      else if (kind === 1) s.ellipse(x, h / 2, 0.36, 0.16, ["#b23a48", "#3d6fb0", "#5a8f3e"][i % 3]);
      else if (kind === 2) rect(s, x - 0.22, h / 2 - 0.2, 0.44, 0.4, WOOD_LIGHT);
      else s.circle(x, h / 2, 0.18, "#6fa8a0");
    }
  },
  crates: (s, w, h) => {
    // Wooden crates with planks nailed across them.
    const crate = (x: number, y: number, size: number) => {
      rect(s, x, y, size, size, WOOD);
      rect(s, x + 0.08, y + 0.08, size - 0.16, size - 0.16, WOOD_LIGHT);
      s.line([x + 0.1, y + 0.1, x + size - 0.1, y + size - 0.1], 0.1, WOOD_DARK);
      s.line([x + size - 0.1, y + 0.1, x + 0.1, y + size - 0.1], 0.1, WOOD_DARK);
    };
    crate(0.05, 0.05, w * 0.5);
    crate(w * 0.5, 0.1, w * 0.45);
    crate(w * 0.2, h * 0.52, h * 0.45);
  },
  bed: (s, w, h) => {
    // A wooden bed with a white sheet, a pillow and a dark red blanket.
    rect(s, 0.08, 0.05, w - 0.16, h - 0.1, WOOD_DARK);
    rect(s, 0.2, 0.18, w - 0.4, h - 0.36, "#e8e2d2");
    s.ellipse(w / 2, 0.55, w * 0.3, 0.26, "#ffffff");
    rect(s, 0.2, h * 0.38, w - 0.4, h * 0.56, "#7d2b2b");
    rect(s, 0.2, h * 0.38, w - 0.4, 0.2, "#a34a43");
  },
  messTable: (s, w, h) => {
    // A long table with a bench on both sides, plates, mugs and a loaf of bread.
    for (const x of [0.05, w - 0.75]) {
      rect(s, x, 0.2, 0.7, h - 0.4, WOOD);
      s.line([x + 0.35, 0.25, x + 0.35, h - 0.25], 0.04, WOOD_DARK);
    }
    rect(s, 0.95, 0.05, w - 1.9, h - 0.1, WOOD_LIGHT);
    for (let y = 0.6; y < h - 0.3; y += 0.95) {
      for (const x of [1.3, w - 1.3]) {
        s.circle(x, y, 0.24, "#cfd3d6");
        s.circle(x, y, 0.12, "#b5763a");
      }
      s.circle(w / 2 + 0.1, y + 0.4, 0.13, WOOD_DARK);
    }
    s.ellipse(w / 2, h / 2, 0.18, 0.36, "#c98a3d");
  },
  weaponRack: (s, w, h) => {
    // A rail on the (west) wall with swords, spears and axes sticking out of it.
    rect(s, 0.02, 0, 0.2, h, WOOD_DARK);
    for (let i = 0; i < h; i++) {
      const y = i + 0.5;
      const kind = i % 3;
      if (kind === 0) {
        s.line([0.1, y, w * 0.95, y], 0.12, "#b0b7be");
        s.line([0.32, y - 0.18, 0.32, y + 0.18], 0.08, GOLD_DARK);
      } else if (kind === 1) {
        s.line([0.1, y, w * 0.75, y], 0.07, WOOD_LIGHT);
        s.poly([w * 0.7, y - 0.13, w * 0.98, y, w * 0.7, y + 0.13], IRON_LIGHT);
      } else {
        s.line([0.1, y, w * 0.85, y], 0.08, WOOD_LIGHT);
        s.poly([w * 0.6, y, w * 0.55, y + 0.36, w * 0.95, y + 0.36, w * 0.85, y], IRON);
      }
    }
  },
  shields: (s, w, h) => {
    // Round shields in a row on the wall, red and blue in turn, with an iron boss.
    for (let i = 0; i < Math.floor(w / 1.2); i++) {
      const x = 0.6 + i * 1.2;
      s.circle(x, h / 2, 0.45, IRON);
      s.circle(x, h / 2, 0.36, i % 2 === 0 ? "#a4282c" : "#2f5f9e");
      s.circle(x, h / 2, 0.12, GOLD);
    }
  },
  wallMap: (s, w, h) => {
    // A map of the land on parchment, with the sea, a road and red marks.
    rect(s, 0, 0.05, w, h - 0.1, "#e2cf9c");
    s.ellipse(w * 0.8, h / 2, w * 0.14, h * 0.3, "#7fb0c9");
    s.ellipse(w * 0.22, h / 2, w * 0.15, h * 0.28, "#86a35c");
    s.line([w * 0.1, h * 0.7, w * 0.45, h * 0.4, w * 0.65, h * 0.6], 0.06, WOOD_DARK);
    for (const x of [0.3, 0.52]) s.circle(w * x, h * 0.4, 0.1, "#c62828");
  },
  strawDummy: (s, w, h) => {
    // A straw man on a pole for sword practice, from above: arms wide, a sack for a head and a target on the chest.
    const cx = w / 2;
    const cy = h / 2;
    s.circle(cx, cy, Math.min(w, h) * 0.42, WOOD_DARK);
    s.line([0.15, cy, w - 0.15, cy], 0.3, "#d9b451");
    s.ellipse(cx, cy, 0.5, 0.42, "#c79c3a");
    s.circle(cx, cy, 0.3, "#e6d7b5");
    s.line([cx - 0.12, cy - 0.12, cx + 0.12, cy + 0.12], 0.06, "#a4282c");
    s.line([cx + 0.12, cy - 0.12, cx - 0.12, cy + 0.12], 0.06, "#a4282c");
  },
  arenaBoard: (s, w, h) => {
    // A wooden board on the wall: a sheet with the settings, two crossed swords, and a sheet with the matches.
    rect(s, 0, 0, w, h, WOOD_DARK);
    rect(s, 0.1, 0.1, w - 0.2, h - 0.2, WOOD_LIGHT);
    for (const x of [0.2, w - 0.95]) {
      rect(s, x, 0.17, 0.75, h - 0.34, "#f4ecd8");
      for (const y of [0.35, 0.5, 0.65]) s.line([x + 0.12, y, x + 0.63, y], 0.05, "#8a7a5a");
    }
    for (const side of [-1, 1]) {
      s.line([w / 2 - side * 0.32, 0.2, w / 2 + side * 0.32, h - 0.2], 0.09, IRON_LIGHT);
      s.line([w / 2 + side * 0.12, h - 0.25, w / 2 + side * 0.36, h - 0.42], 0.07, GOLD_DARK);
    }
  },
};

/** Draws the furniture of this map (none outside the houses), in world coordinates. */
export function drawFurniture(ctx: CanvasRenderingContext2D, map: GameMap): void {
  for (const f of mapFurniture(map)) {
    ctx.save();
    ctx.translate(f.tileX * TILE_SIZE, f.tileY * TILE_SIZE);
    ctx.scale(TILE_SIZE, TILE_SIZE);
    FURNITURE_DRAWINGS[f.type](canvasShapes(ctx, 0.08, "#2b2118"), f.width, f.height);
    ctx.restore();
  }
}
