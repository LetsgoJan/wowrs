import { NPC_OUTLINE } from "./figure";

/**
 * How every NPC type is drawn: as what it is, seen from above, with a few simple shapes in
 * natural colors and a grey outline (grey marks an NPC). Its element shows in its name label,
 * not in its body.
 *
 * A drawing is made in units of the NPC's radius, facing right (+x): (1, 0) is the front edge
 * of its ball. drawNpc scales it to the radius and turns it to the direction the NPC faces.
 * Parts like tails, necks and tusks may stick out a little beyond the ball.
 */

/** The simple shapes a drawing is made of. Filled shapes get the outline, lines do not. */
export interface Shapes {
  circle(x: number, y: number, r: number, color: string): void;
  /** An ellipse with half axes rx (along x) and ry (along y), turned by `rotation` radians. */
  ellipse(x: number, y: number, rx: number, ry: number, color: string, rotation?: number): void;
  /** A filled polygon through the points [x0, y0, x1, y1, ...]. */
  poly(points: number[], color: string): void;
  /** A line through the points [x0, y0, x1, y1, ...], `width` wide, with round ends. */
  line(points: number[], width: number, color: string): void;
  /** Draws what follows half transparent (ghosts and spirits), until `opaque`. */
  translucent(): void;
  opaque(): void;
}

export type NpcDrawing = (s: Shapes) => void;

/** The skin of the people among the NPCs (the job NPCs). */
const SKIN = "#f1c27d";

/** Mirror images of the left and right side: calls `part` with side -1 (left) and 1 (right). */
function bothSides(part: (side: number) => void): void {
  part(-1);
  part(1);
}

/** A person-like figure: hands in front, shoulders, head (players use their own, see figure.ts). */
function humanoid(
  s: Shapes,
  body: string,
  skin: string,
  opts: { shoulders?: number; head?: number; hand?: number; ears?: boolean } = {},
) {
  const shoulders = opts.shoulders ?? 1;
  const hand = opts.hand ?? 0.25;
  bothSides((side) => s.circle(0.55, side * 0.75 * shoulders, hand, skin));
  s.ellipse(0, 0, 0.55, shoulders, body);
  // Pointed ears, sticking out sideways from the head.
  if (opts.ears) bothSides((side) => s.poly([0.12, side * 0.3, -0.12, side * 0.3, -0.05, side * 0.8], skin));
  s.circle(0, 0, opts.head ?? 0.5, skin);
}

/** A frog or toad: big back legs, small front legs, a round body and bulging eyes. */
function frogLike(s: Shapes, body: string, legs: string, size: number) {
  bothSides((side) => {
    s.ellipse(-0.55, side * 0.6, 0.45, 0.18, legs, side * 0.6);
    s.ellipse(0.45, side * 0.55, 0.25, 0.12, legs, -side * 0.5);
  });
  s.ellipse(0, 0, 0.8 * size, 0.65 * size, body);
  bothSides((side) => {
    s.circle(0.45, side * 0.3, 0.2, body);
    s.circle(0.5, side * 0.3, 0.08, "#111");
  });
}

/** A Gollum: long thin arms reaching forward, skinny shoulders and a big head with big eyes. */
function gollumLike(s: Shapes, skin: string, body: string, eyes: string) {
  bothSides((side) => {
    s.line([0, side * 0.45, 0.85, side * 0.4], 0.12, skin);
    s.circle(0.9, side * 0.4, 0.13, skin);
  });
  s.ellipse(-0.1, 0, 0.35, 0.6, body);
  s.circle(0.1, 0, 0.42, skin);
  bothSides((side) => s.circle(0.36, side * 0.16, 0.11, eyes));
}

/** One of the people of the fishing village: plain clothes, with a shawl or a cap. */
function villager(clothes: string, head: string, wears: "shawl" | "cap"): NpcDrawing {
  return (s) => {
    humanoid(s, clothes, SKIN);
    if (wears === "shawl") {
      s.poly([0.1, -0.8, -0.65, 0, 0.1, 0.8, -0.1, 0], head);
      s.circle(-0.05, 0, 0.46, head);
      s.circle(0.1, 0, 0.3, SKIN);
    } else {
      s.circle(-0.06, 0, 0.44, head);
      s.poly([0.25, -0.3, 0.58, -0.2, 0.58, 0.2, 0.25, 0.3], head);
    }
  };
}

export const NPC_DRAWINGS: Record<string, NpcDrawing> = {
  Wizard: (s) => {
    // A purple robe, a staff with a glowing orb held forward, and a wide pointed hat with a star.
    s.line([-0.3, 0.7, 0.8, 0.7], 0.1, "#6d4c41");
    s.circle(0.8, 0.7, 0.15, "#80deea");
    bothSides((side) => s.circle(0.5, side * 0.75, 0.22, "#f1c27d"));
    s.ellipse(0, 0, 0.55, 1, "#5e35b1");
    s.circle(0, 0, 0.62, "#283593");
    s.circle(0.05, 0, 0.35, "#3949ab");
    s.poly([0.05, -0.16, 0.1, -0.05, 0.21, -0.05, 0.12, 0.03, 0.15, 0.14, 0.05, 0.07, -0.05, 0.14, -0.02, 0.03, -0.11, -0.05, 0, -0.05], "#ffeb3b");
  },
  Banker: (s) => {
    // A neat dark green suit, a coin purse at the belt and a round black hat.
    humanoid(s, "#2e5d3a", SKIN);
    s.circle(-0.1, 0.62, 0.16, "#f5c542");
    s.circle(-0.05, 0, 0.42, "#1f1f1f");
    s.circle(-0.05, 0, 0.3, "#333");
  },
  Shopkeeper: (s) => {
    // A red shirt with a long leather apron, a pencil behind the ear and short brown hair.
    humanoid(s, "#a3362e", SKIN);
    s.ellipse(0.25, 0, 0.32, 0.5, "#8a5a32");
    s.circle(-0.05, 0, 0.44, "#5d3a1e");
    s.circle(0.05, 0, 0.3, SKIN);
    s.line([-0.25, 0.42, 0.15, 0.5], 0.06, "#f2c14e");
  },
  Captain: (s) => {
    // A steel breastplate over a red tunic, gold shoulder plates, a sword at the hip and a helmet with a red plume.
    humanoid(s, "#8e2a2a", SKIN);
    s.line([-0.55, -0.75, 0.45, -0.85], 0.1, "#b0b7be");
    s.line([-0.3, -0.92, -0.26, -0.62], 0.08, "#c9a227");
    s.ellipse(0, 0, 0.4, 0.66, "#9aa1a9");
    bothSides((side) => s.circle(-0.02, side * 0.7, 0.2, "#c9a227"));
    s.circle(-0.03, 0, 0.44, "#6d757d");
    s.ellipse(-0.12, 0, 0.42, 0.12, "#c62828");
  },
  // The people of the quest "Forty Paces" (see Quests in docs/DESIGN.md).
  Aldous: (s) => {
    // An old man in an oilskin coat, with white hair around a bald head and a small lantern.
    humanoid(s, "#b08a2e", SKIN);
    s.circle(0.85, 0.7, 0.17, "#ffd54f");
    s.circle(-0.1, 0, 0.5, "#eceff1");
    s.circle(0.03, 0, 0.38, SKIN);
  },
  Maud: (s) => {
    // A dark dress with a white apron, and grey hair in a bun.
    humanoid(s, "#4a4458", SKIN);
    s.ellipse(0.32, 0, 0.2, 0.45, "#f5f5f5");
    s.circle(-0.5, 0, 0.2, "#9e9e9e");
    s.circle(-0.08, 0, 0.46, "#b0b0b0");
  },
  Joren: (s) => {
    // A broad fisherman in a blue sweater, with a knitted cap and a coil of rope.
    s.circle(0.85, 0.66, 0.22, "#c9a86a");
    humanoid(s, "#2f4f74", SKIN);
    s.circle(-0.08, 0, 0.46, "#7a2f2f");
    s.circle(-0.08, 0, 0.16, "#a34a4a");
  },
  Hilda: villager("#6b4a3a", "#c8c2b8", "shawl"),
  Greta: villager("#8a5a5a", "#e8e0d0", "shawl"),
  Tobias: villager("#4d6a7a", "#8a6a3a", "cap"),
  Pell: villager("#7a6a3a", "#3f3f3f", "cap"),
  Edda: villager("#3f6a62", "#a5b8b0", "shawl"),
  Corin: villager("#6a5a4a", "#8f3f3a", "cap"),
  // The sea monsters (see NPC_RACES): dark sea colors, with coral and eyes that glow green.
  "Drowned Sailor": (s) => {
    // A pale blue sailor with seaweed on his shoulders and arms that reach out.
    bothSides((side) => {
      s.line([0.1, side * 0.75, 0.8, side * 0.45], 0.22, "#4b6f87");
      s.circle(0.85, side * 0.42, 0.18, "#a9c9d3");
    });
    s.ellipse(-0.05, 0, 0.5, 0.92, "#3c5a70");
    bothSides((side) => s.line([-0.3, side * 0.7, 0.05, side * 0.5, 0.2, side * 0.75], 0.1, "#3f7a4b"));
    s.circle(0, 0, 0.46, "#a9c9d3");
    bothSides((side) => s.circle(0.28, side * 0.16, 0.08, "#e0ffff"));
  },
  "Tide Warden": (s) => {
    // A giant of sea water: a wave behind him, claws, a crown of coral and glowing eyes.
    s.translucent();
    s.ellipse(-0.3, 0, 0.75, 1, "#1b5e8c");
    s.ellipse(-0.15, 0, 0.68, 0.85, "#2a7fb5");
    s.opaque();
    bothSides((side) => {
      s.line([0.1, side * 0.75, 0.65, side * 0.62], 0.26, "#1f6f9f");
      s.poly([0.6, side * 0.45, 1.05, side * 0.38, 0.8, side * 0.6, 1.08, side * 0.72, 0.6, side * 0.82], "#d7ccc8");
    });
    s.circle(0.05, 0, 0.48, "#17486b");
    for (const a of [-2, -1, 0, 1, 2]) s.line([-0.12, a * 0.16, -0.5, a * 0.28], 0.09, "#ff8a65");
    bothSides((side) => s.circle(0.32, side * 0.17, 0.1, "#b2ff59"));
  },
  "Deep Crawler": (s) => {
    // A low, plated body with many thin legs, two long feelers and a row of glowing spots.
    bothSides((side) => {
      for (const x of [0.4, 0.1, -0.2, -0.5]) s.line([x, side * 0.3, x + 0.1, side * 0.75, x - 0.1, side * 1], 0.09, "#17486b");
      s.line([0.65, side * 0.15, 1.15, side * 0.45], 0.05, "#ff8a65");
    });
    s.ellipse(-0.55, 0, 0.4, 0.34, "#1b5e70");
    s.ellipse(-0.15, 0, 0.48, 0.46, "#1f6f7f");
    s.ellipse(0.35, 0, 0.45, 0.4, "#2a7f8f");
    for (const x of [-0.6, -0.25]) s.circle(x, 0, 0.08, "#b2ff59");
    bothSides((side) => s.circle(0.6, side * 0.17, 0.1, "#b2ff59"));
  },
  "Tide Brute": (s) => {
    // Broad shoulders of wet rock and coral, two heavy claws and a small head between them.
    bothSides((side) => {
      s.line([0, side * 0.68, 0.5, side * 0.66], 0.3, "#17486b");
      s.poly([0.45, side * 0.45, 1.05, side * 0.42, 0.78, side * 0.62, 0.95, side * 0.8, 0.45, side * 0.88], "#2a7fb5");
    });
    s.ellipse(-0.2, 0, 0.6, 0.95, "#1c4e63");
    s.ellipse(-0.35, 0, 0.36, 0.6, "#27687f");
    for (const y of [-0.5, -0.2, 0.2, 0.5]) s.line([-0.35, y, -0.7, y * 1.3], 0.1, "#ff8a65");
    s.circle(0.25, 0, 0.32, "#17486b");
    bothSides((side) => s.circle(0.43, side * 0.13, 0.08, "#b2ff59"));
  },
  // The job NPCs (see Jobs in docs/DESIGN.md): people with the clothes and the tool of their job,
  // the tool held forward in the right hand.
  Fisher: (s) => {
    // A fishing rod with its line, a yellow raincoat and a yellow sou'wester.
    s.line([0.55, 0.75, 1.2, 0.2], 0.06, "#8d6e63");
    s.line([1.2, 0.2, 1.25, -0.2], 0.025, "#e0e0e0");
    humanoid(s, "#f9a825", SKIN);
    s.circle(0, 0, 0.64, "#fdd835");
    s.circle(-0.03, 0, 0.42, "#fbc02d");
  },
  Woodcutter: (s) => {
    // An axe, a red checked shirt and a red cap with a peak forward.
    s.line([0.55, 0.75, 1.0, 0.35], 0.1, "#8d6e63");
    s.poly([0.92, 0.18, 1.18, 0.12, 1.2, 0.45, 0.98, 0.48], "#b0bec5");
    humanoid(s, "#c62828", SKIN);
    s.line([-0.3, -0.45, -0.3, 0.45], 0.07, "#1b1b1b");
    s.line([0.15, -0.5, 0.15, 0.5], 0.07, "#1b1b1b");
    s.ellipse(0.4, 0, 0.18, 0.32, "#8e1b1b");
    s.circle(0, 0, 0.46, "#b71c1c");
  },
  Miner: (s) => {
    // A pickaxe, brown work clothes and a yellow helmet with a lamp in front.
    s.line([0.55, 0.75, 1.0, 0.4], 0.1, "#8d6e63");
    s.line([0.8, 0.15, 1.12, 0.58], 0.12, "#78909c");
    humanoid(s, "#6d4c41", SKIN);
    s.circle(0, 0, 0.52, "#fbc02d");
    s.circle(0.38, 0, 0.13, "#fff59d");
  },
  Smith: (s) => {
    // A hammer, a dark shirt with a leather apron in front, and short dark hair.
    s.line([0.55, 0.75, 0.95, 0.4], 0.1, "#8d6e63");
    s.poly([0.85, 0.2, 1.1, 0.3, 1.0, 0.6, 0.78, 0.5], "#546e7a");
    humanoid(s, "#37474f", SKIN);
    s.ellipse(0.2, 0, 0.35, 0.75, "#8d5a2b");
    s.circle(-0.08, 0, 0.45, "#3e2723");
    s.circle(0.05, 0, 0.38, SKIN);
  },
  Cook: (s) => {
    // A ladle, white clothes and a tall, puffy white chef's hat.
    s.line([0.55, 0.75, 1.0, 0.45], 0.06, "#9e9e9e");
    s.circle(1.05, 0.4, 0.14, "#bdbdbd");
    humanoid(s, "#fafafa", SKIN);
    s.circle(0, 0, 0.6, "#ffffff");
    bothSides((side) => s.circle(-0.12, side * 0.22, 0.3, "#ffffff"));
    s.circle(0.18, 0, 0.3, "#ffffff");
  },
  "Ice Sawyer": (s) => {
    // A long saw, a blue winter coat and a round fur hat.
    s.line([0.55, 0.75, 0.7, 0.65], 0.14, "#6d4c41");
    s.line([0.7, 0.65, 1.2, 0.25], 0.16, "#b0bec5");
    humanoid(s, "#1565c0", SKIN);
    s.circle(0, 0, 0.58, "#8d6e63");
    s.circle(0, 0, 0.38, "#a1887f");
  },
  Brewer: (s) => {
    // A tankard of ale with foam, a green apron and a green cap.
    humanoid(s, "#2e7d32", SKIN);
    s.circle(0.8, 0.65, 0.24, "#9e9e9e");
    s.circle(0.8, 0.65, 0.16, "#fff8e1");
    s.ellipse(0.4, 0, 0.18, 0.32, "#1b5e20");
    s.circle(0, 0, 0.46, "#388e3c");
  },
  Goblin: (s) => {
    // A small green man with pointed ears.
    humanoid(s, "#795548", "#7cb342", { head: 0.42, ears: true });
  },
  Frog: (s) => frogLike(s, "#4caf50", "#388e3c", 1),
  Ent: (s) => {
    // Arms of branches reaching forward under a lobed crown of leaves.
    bothSides((side) => s.line([0, side * 0.5, 1.05, side * 0.7], 0.14, "#5d4037"));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s.circle(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.45, "#2e7d32");
    }
    s.circle(0, 0, 0.45, "#43a047");
  },
  Crow: (s) => {
    // Spread wings, a fan of a tail, a small head with a beak.
    bothSides((side) => s.poly([0.25, 0, -0.25, side * 1.05, -0.5, side * 0.9, -0.2, 0], "#2b2b2b"));
    s.poly([-0.4, 0, -1, -0.35, -1, 0.35], "#2b2b2b");
    s.ellipse(0, 0, 0.55, 0.3, "#1f1f1f");
    s.circle(0.5, 0, 0.25, "#1f1f1f");
    s.poly([0.68, -0.09, 1.02, 0, 0.68, 0.09], "#c9a227");
  },
  Wolf: (s) => {
    // A long grey body with a tail, a head with a snout and pointed ears.
    s.ellipse(-0.85, 0, 0.38, 0.13, "#7d7d7d");
    s.ellipse(-0.1, 0, 0.75, 0.38, "#8d8d8d");
    bothSides((side) => s.poly([0.4, side * 0.1, 0.48, side * 0.48, 0.64, side * 0.12], "#6d6d6d"));
    s.circle(0.6, 0, 0.28, "#9e9e9e");
    s.ellipse(0.88, 0, 0.17, 0.11, "#9e9e9e");
    s.circle(1.04, 0, 0.05, "#111");
  },
  Gollum: (s) => gollumLike(s, "#c5c1a0", "#8a8f6a", "#bfe3f2"),
  "Lava Gollum": (s) => {
    gollumLike(s, "#4e342e", "#3e2723", "#ff9800");
    for (const [x, y] of [[-0.25, 0.3], [-0.3, -0.25], [0.05, -0.15]]) s.circle(x, y, 0.08, "#ff6d00");
  },
  "Baby Giant": (s) => humanoid(s, "#8d6e63", "#d7a26e", { head: 0.48 }),
  Giant: (s) => humanoid(s, "#6d4c41", "#c68c5c", { head: 0.42, hand: 0.32 }),
  "Snow Fox": (s) => {
    // A slim white fox with a thick bushy tail and big ears.
    s.ellipse(-0.85, 0, 0.45, 0.22, "#ffffff");
    s.ellipse(-0.1, 0, 0.6, 0.3, "#f2f2f2");
    bothSides((side) => s.poly([0.34, side * 0.1, 0.44, side * 0.6, 0.62, side * 0.1], "#e8e8e8"));
    s.circle(0.5, 0, 0.25, "#f5f5f5");
    s.poly([0.66, -0.12, 1, 0, 0.66, 0.12], "#f5f5f5");
    s.circle(1, 0, 0.05, "#111");
  },
  "Frost Wraith": (s) => {
    // A ghost: a round head with a fluttering veil trailing behind it.
    s.translucent();
    s.poly([0.2, -0.6, -0.5, -0.4, -1.15, 0, -0.5, 0.4, 0.2, 0.6], "#b3e5fc");
    s.circle(0.2, 0, 0.55, "#e1f5fe");
    s.opaque();
    bothSides((side) => s.circle(0.45, side * 0.18, 0.08, "#01579b"));
  },
  Yeti: (s) => {
    // A broad, shaggy white body with thick arms and a small grey face.
    bothSides((side) => s.ellipse(0.45, side * 0.68, 0.4, 0.2, "#eeeeee"));
    const shaggy: number[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 === 0 ? 1 : 0.85;
      shaggy.push(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.9);
    }
    s.poly(shaggy, "#e0e0e0");
    s.circle(0.15, 0, 0.36, "#90a4ae");
  },
  Mammoth: (s) => {
    // A big hairy body, a head with flapping ears, two curved tusks and a trunk.
    s.ellipse(-0.15, 0, 0.85, 0.65, "#6d4c41");
    bothSides((side) => s.ellipse(0.35, side * 0.5, 0.25, 0.3, "#5d4037"));
    s.circle(0.5, 0, 0.38, "#795548");
    bothSides((side) => s.line([0.75, side * 0.2, 1.05, side * 0.35, 1.18, side * 0.2], 0.1, "#fffde7"));
    s.line([0.8, 0, 1.15, 0], 0.15, "#795548");
  },
  Crab: (s) => {
    // A wide shell with three legs on each side and two claws in front.
    bothSides((side) => {
      for (const x of [0.15, -0.1, -0.35]) s.line([x, side * 0.4, x - 0.25, side * 0.95], 0.08, "#bf360c");
      s.line([0.3, side * 0.35, 0.7, side * 0.5], 0.1, "#bf360c");
      s.circle(0.8, side * 0.5, 0.2, "#e64a19");
    });
    s.ellipse(0, 0, 0.5, 0.7, "#e64a19");
    bothSides((side) => s.circle(0.42, side * 0.15, 0.06, "#111"));
  },
  Turtle: (s) => {
    // A round shell with a plate in the middle, four short legs, a head and a little tail.
    bothSides((side) => {
      s.ellipse(0.5, side * 0.6, 0.2, 0.15, "#9ccc65");
      s.ellipse(-0.5, side * 0.6, 0.2, 0.15, "#9ccc65");
    });
    s.poly([-0.75, -0.08, -1, 0, -0.75, 0.08], "#9ccc65");
    s.ellipse(0.93, 0, 0.22, 0.17, "#9ccc65");
    s.ellipse(0, 0, 0.8, 0.72, "#558b2f");
    const plate: number[] = [];
    for (let i = 0; i < 6; i++) plate.push(Math.cos((i / 6) * Math.PI * 2) * 0.32, Math.sin((i / 6) * Math.PI * 2) * 0.32);
    s.poly(plate, "#33691e");
  },
  "Sea Lion": (s) => {
    // A smooth body with two flippers at the sides, a tail fin and a round head.
    bothSides((side) => s.ellipse(0.15, side * 0.45, 0.3, 0.12, "#4e3d33", side * 0.6));
    s.poly([-0.65, 0, -1.05, -0.32, -1.05, 0.32], "#4e3d33");
    s.ellipse(-0.05, 0, 0.75, 0.38, "#5d4a3f");
    s.circle(0.68, 0, 0.27, "#6d5a4f");
    s.circle(0.93, 0, 0.05, "#111");
  },
  "Water Spirit": (s) => {
    // A glowing orb of water inside a few rings of swirling water.
    s.translucent();
    s.ellipse(0, 0, 0.95, 0.75, "#81d4fa", 0.5);
    s.ellipse(0, 0, 0.75, 0.95, "#4fc3f7", 0.5);
    s.circle(0, 0, 0.55, "#29b6f6");
    s.opaque();
    bothSides((side) => s.circle(0.3, side * 0.18, 0.08, "#ffffff"));
  },
  Shark: (s) => {
    // A pointed body, a forked tail, two side fins and a fin on its back.
    s.poly([-0.7, 0, -1.1, -0.38, -0.95, 0, -1.1, 0.38], "#546e7a");
    bothSides((side) => s.poly([0.25, side * 0.25, -0.05, side * 0.68, -0.12, side * 0.22], "#546e7a"));
    s.poly([1, 0, 0.4, -0.3, -0.4, -0.2, -0.8, 0, -0.4, 0.2, 0.4, 0.3], "#607d8b");
    s.poly([0.08, -0.07, -0.32, 0, 0.08, 0.07], "#37474f");
    bothSides((side) => s.circle(0.65, side * 0.13, 0.05, "#111"));
  },
  Mosquito: (s) => {
    // A tiny dark body with six thin legs, two see-through wings and a long sting.
    bothSides((side) => {
      for (const x of [0.25, 0, -0.25]) s.line([x, side * 0.15, x - 0.15, side * 0.8], 0.06, "#3e2723");
    });
    s.translucent();
    bothSides((side) => s.ellipse(-0.15, side * 0.5, 0.5, 0.22, "#eceff1", -side * 0.4));
    s.opaque();
    s.ellipse(-0.2, 0, 0.6, 0.22, "#4e342e");
    s.circle(0.45, 0, 0.2, "#3e2723");
    s.line([0.6, 0, 1.2, 0], 0.07, "#3e2723");
  },
  Leech: (s) => {
    // A worm of a few round segments with a sucker in front.
    const segments: [number, number][] = [[-0.6, 0.32], [-0.2, 0.4], [0.2, 0.42], [0.55, 0.36]];
    for (const [x, r] of segments) s.circle(x, 0, r, "#4a3b2a");
    s.circle(0.85, 0, 0.18, "#2e241a");
  },
  "Swamp Toad": (s) => {
    frogLike(s, "#6d6b3a", "#5a5830", 1.1);
    for (const [x, y] of [[-0.3, 0.2], [-0.1, -0.3], [0.1, 0.1], [-0.45, -0.1], [0.2, -0.05]]) s.circle(x, y, 0.07, "#4e4c28");
  },
  "Bog Troll": (s) => {
    // A big hunched man with a long nose and moss on his shoulders.
    humanoid(s, "#5d6b35", "#7c8b4f", { head: 0.42, hand: 0.28 });
    s.ellipse(0.55, 0, 0.25, 0.1, "#7c8b4f");
    for (const [x, y] of [[-0.15, 0.6], [0.1, -0.7], [-0.25, -0.45], [0.05, 0.8]]) s.circle(x, y, 0.09, "#9ccc65");
  },
  Hydra: (s) => {
    // A round body with five long necks fanning out in front, each with a head.
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + (i / 4) * 1.8;
      const hx = -0.15 + Math.cos(a) * 1.05;
      const hy = Math.sin(a) * 1.05;
      s.line([-0.2, 0, hx, hy], 0.16, "#2e7d5b");
      s.ellipse(hx, hy, 0.2, 0.14, "#2e7d5b", a);
    }
    s.circle(-0.35, 0, 0.6, "#2e7d5b");
  },
  "Mountain Goat": (s) => {
    // A cream, woolly body, a short tail, and a narrow head with horns curling back.
    s.ellipse(-0.8, 0, 0.18, 0.12, "#f5efe0");
    bothSides((side) => {
      s.ellipse(0.3, side * 0.36, 0.16, 0.1, "#b8a88a");
      s.ellipse(-0.5, side * 0.36, 0.16, 0.1, "#b8a88a");
    });
    s.ellipse(-0.15, 0, 0.65, 0.42, "#e9dfc8");
    s.ellipse(0.65, 0, 0.28, 0.17, "#f5efe0");
    bothSides((side) => s.line([0.6, side * 0.1, 0.45, side * 0.36, 0.15, side * 0.5, -0.05, side * 0.4], 0.11, "#5d4a36"));
    s.circle(0.92, 0, 0.06, "#4a3b2c");
  },
  Harpy: (s) => {
    // Broad feathered wings, a tail, a woman's head with dark hair and two claws in front.
    bothSides((side) => {
      s.poly([0.3, side * 0.1, 0.05, side * 1.15, -0.2, side * 1.05, -0.3, side * 0.8, -0.5, side * 0.7, -0.35, side * 0.1], "#8e5a7a");
      s.poly([0.2, side * 0.1, 0, side * 0.75, -0.25, side * 0.6, -0.25, side * 0.1], "#b07a9a");
      s.line([0.2, side * 0.2, 0.75, side * 0.3], 0.08, "#c9a227");
    });
    s.poly([-0.35, 0, -1, -0.3, -0.85, 0, -1, 0.3], "#8e5a7a");
    s.ellipse(0, 0, 0.45, 0.28, "#b07a9a");
    s.circle(0.25, 0, 0.32, "#3b2430");
    s.circle(0.36, 0, 0.23, "#e8b996");
  },
  "Snow Leopard": (s) => {
    // A long pale body with dark spots, a very long thick tail and round ears.
    s.line([-0.65, 0, -1.2, 0], 0.2, "#d5dbe3");
    bothSides((side) => {
      s.ellipse(0.35, side * 0.34, 0.2, 0.11, "#cfd6df");
      s.ellipse(-0.45, side * 0.34, 0.2, 0.11, "#cfd6df");
    });
    s.ellipse(-0.1, 0, 0.72, 0.36, "#e3e8ee");
    for (const [x, y] of [[-0.5, 0.12], [-0.5, -0.12], [-0.25, 0], [-0.05, 0.2], [-0.05, -0.2], [0.18, 0]]) s.circle(x, y, 0.07, "#5f6b7a");
    bothSides((side) => s.circle(0.5, side * 0.22, 0.1, "#b9c3cf"));
    s.circle(0.66, 0, 0.27, "#edf1f5");
    s.circle(0.93, 0, 0.05, "#111");
  },
  "Storm Spirit": (s) => {
    // A dark, swirling cloud with two glowing eyes and lightning on both sides.
    s.translucent();
    for (let i = 0; i < 6; i++) s.circle(Math.cos((i / 6) * Math.PI * 2) * 0.5, Math.sin((i / 6) * Math.PI * 2) * 0.5, 0.45, i % 2 ? "#5c6bc0" : "#7986cb");
    s.circle(0, 0, 0.5, "#3f4a9a");
    s.opaque();
    bothSides((side) => {
      s.line([-0.3, side * 0.2, 0, side * 0.55, 0.15, side * 0.45, 0.5, side * 0.85], 0.07, "#fff59d");
      s.circle(0.4, side * 0.17, 0.09, "#fffde7");
    });
  },
  "Mountain Troll": (s) => {
    // A huge green-grey man in furs, with big hands, small horns and a bald head.
    humanoid(s, "#6b5b45", "#7d9a78", { head: 0.4, hand: 0.3 });
    bothSides((side) => {
      s.ellipse(-0.1, side * 0.62, 0.35, 0.25, "#8a765a");
      s.poly([0.1, side * 0.28, 0.3, side * 0.6, 0.28, side * 0.22], "#e8e0c8");
    });
    s.ellipse(0.4, 0, 0.16, 0.1, "#6b8766");
  },
  "Stone Golem": (s) => {
    // Blocks of grey stone: two heavy fists, broad shoulders and a small head with glowing eyes.
    bothSides((side) => {
      s.poly([0.4, side * 0.5, 0.8, side * 0.5, 0.95, side * 0.75, 0.75, side * 0.98, 0.4, side * 0.95, 0.3, side * 0.7], "#8d8a86");
      s.poly([-0.4, side * 0.4, 0.25, side * 0.45, 0.3, side * 0.95, -0.1, side * 1.1, -0.45, side * 0.85], "#75726e");
    });
    s.poly([-0.6, -0.4, -0.2, -0.62, 0.35, -0.5, 0.5, 0, 0.35, 0.5, -0.2, 0.62, -0.6, 0.4], "#9a9792");
    s.poly([0, -0.25, 0.4, -0.25, 0.5, 0, 0.4, 0.25, 0, 0.25], "#b3b0aa");
    bothSides((side) => s.circle(0.36, side * 0.12, 0.06, "#ffb74d"));
  },
  Dragon: (s) => {
    // Great red wings with fingers, a long body with a tail and spikes, and a horned head.
    bothSides((side) => {
      s.poly([0.3, side * 0.15, 0.35, side * 1.2, 0, side * 0.95, -0.2, side * 1.15, -0.4, side * 0.8, -0.65, side * 0.85, -0.4, side * 0.15], "#b23a2e");
      for (const [x, y] of [[0.35, 1.2], [-0.2, 1.15], [-0.65, 0.85]]) s.line([0.1, side * 0.2, x, side * y], 0.05, "#7f1d1d");
    });
    s.poly([-0.4, -0.2, -1.05, -0.05, -1.25, -0.16, -1.2, 0, -1.25, 0.16, -1.05, 0.05, -0.4, 0.2], "#8e2420");
    s.ellipse(-0.05, 0, 0.6, 0.3, "#c0392b");
    for (const x of [-0.45, -0.2, 0.05]) s.poly([x, -0.07, x - 0.18, 0, x, 0.07], "#f0b27a");
    s.ellipse(0.55, 0, 0.25, 0.16, "#c0392b");
    bothSides((side) => s.line([0.75, side * 0.1, 0.5, side * 0.34], 0.08, "#f5e6c8"));
    s.ellipse(0.85, 0, 0.27, 0.17, "#d64a3a");
    bothSides((side) => s.circle(0.85, side * 0.09, 0.05, "#ffeb3b"));
  },
  // The hearts of the biomes of Frelyord.
  "Fire Imp": (s) => {
    // A small red devil: bat wings, a thin tail, a head with two horns.
    bothSides((side) => s.poly([0, side * 0.3, -0.35, side * 1, 0.15, side * 0.75, 0.3, side * 0.35], "#b71c1c"));
    s.line([-0.4, 0, -0.95, 0.25, -1.1, 0.1], 0.08, "#c62828");
    s.ellipse(-0.1, 0, 0.45, 0.35, "#e53935");
    s.circle(0.35, 0, 0.32, "#ef5350");
    bothSides((side) => s.poly([0.4, side * 0.15, 0.75, side * 0.38, 0.5, side * 0.3], "#3e2723"));
    bothSides((side) => s.circle(0.55, side * 0.12, 0.06, "#ffeb3b"));
  },
  "Fire Elemental": (s) => {
    // A living flame: tongues of fire trailing behind a glowing core.
    s.translucent();
    for (const [y, l] of [[-0.45, 1.1], [0, 1.25], [0.45, 1.1]]) s.poly([0.3, y * 0.6 - 0.35, -l, y, 0.3, y * 0.6 + 0.35], "#ff6d00");
    s.opaque();
    s.circle(0.1, 0, 0.75, "#ff9100");
    s.circle(0.2, 0, 0.48, "#ffc400");
    s.circle(0.28, 0, 0.22, "#fff59d");
  },
  "Magma Golem": (s) => {
    // Like the Stone Golem, of black rock with glowing cracks.
    bothSides((side) => {
      s.poly([0.4, side * 0.5, 0.8, side * 0.5, 0.95, side * 0.75, 0.75, side * 0.98, 0.4, side * 0.95, 0.3, side * 0.7], "#3e2723");
      s.poly([-0.4, side * 0.4, 0.25, side * 0.45, 0.3, side * 0.95, -0.1, side * 1.1, -0.45, side * 0.85], "#2d1b17");
    });
    s.poly([-0.6, -0.4, -0.2, -0.62, 0.35, -0.5, 0.5, 0, 0.35, 0.5, -0.2, 0.62, -0.6, 0.4], "#4e342e");
    s.line([-0.45, -0.3, -0.1, 0, -0.35, 0.35], 0.07, "#ff6d00");
    s.line([0.05, -0.45, 0.15, -0.1], 0.06, "#ff9100");
    s.poly([0, -0.25, 0.4, -0.25, 0.5, 0, 0.4, 0.25, 0, 0.25], "#5d4037");
    bothSides((side) => s.circle(0.36, side * 0.12, 0.06, "#ffab00"));
  },
  "Elder Ent": (s) => {
    // An old Ent: thick arms of branches under a dark, wide crown with a few autumn leaves.
    bothSides((side) => s.line([0, side * 0.5, 1.05, side * 0.75], 0.18, "#4e342e"));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      s.circle(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.45, "#1b5e20");
    }
    s.circle(0, 0, 0.5, "#2e7d32");
    for (const [x, y] of [[0.3, -0.5], [-0.5, 0.3], [0.1, 0.6]]) s.circle(x, y, 0.1, "#e65100");
  },
  // The NPCs for the middle of the game (see COMING_NPC_TYPES).
  Salamander: (s) => {
    // A black lizard with fiery orange spots, a thick curved-out tail and four short legs with toes.
    s.poly([-0.4, -0.24, -1.25, 0, -0.4, 0.24], "#2b2320");
    for (const x of [0.32, -0.38]) bothSides((side) => s.line([x, side * 0.2, x + 0.12, side * 0.62, x + 0.32, side * 0.68], 0.13, "#2b2320"));
    s.ellipse(-0.05, 0, 0.6, 0.32, "#332a26");
    for (const [x, y] of [[-0.42, 0], [-0.18, 0.14], [-0.18, -0.14], [0.1, 0], [-0.7, 0]]) s.circle(x, y, 0.09, "#ff7a1a");
    s.ellipse(0.68, 0, 0.32, 0.25, "#3b302b");
    bothSides((side) => s.circle(0.74, side * 0.17, 0.07, "#ffd23f"));
  },
  "Lava Serpent": (s) => {
    // A winding snake of dark rock with a glowing stripe on its back, thinner towards its tail.
    const body = Array.from({ length: 19 }, (_, i) => ({ x: -1.05 + i * 0.095, y: Math.sin((i / 18) * Math.PI * 3) * -0.62 * (1 - (i / 18) ** 6) }));
    const along = (from: number, to: number) => body.slice(from, to).flatMap((p) => [p.x, p.y]);
    s.line(along(0, 5), 0.2, "#3a2420");
    s.line(along(3, 9), 0.31, "#3a2420");
    s.line(along(7, 19), 0.4, "#3a2420");
    s.line(along(1, 19), 0.11, "#ff7a00");
    s.poly([0.6, -0.2, 0.85, -0.24, 1.15, -0.08, 1.15, 0.08, 0.85, 0.24, 0.6, 0.2], "#5d3a32");
    bothSides((side) => s.circle(0.9, side * 0.13, 0.06, "#ffeb3b"));
  },
  "Cave Bear": (s) => {
    // A massive dark brown bear with a hump, broad paws with claws and round ears.
    bothSides((side) => {
      s.ellipse(0.55, side * 0.58, 0.26, 0.19, "#4a3526");
      for (const y of [0.48, 0.58, 0.68]) s.line([0.76, side * y, 0.92, side * y], 0.05, "#e8dcc4");
      s.ellipse(-0.6, side * 0.52, 0.26, 0.2, "#4a3526");
    });
    s.ellipse(-0.15, 0, 0.8, 0.62, "#5c4330");
    s.ellipse(0.05, 0, 0.42, 0.4, "#6e523c");
    bothSides((side) => s.circle(0.52, side * 0.3, 0.13, "#4a3526"));
    s.circle(0.65, 0, 0.34, "#5c4330");
    s.ellipse(0.93, 0, 0.17, 0.14, "#8a6d53");
    s.circle(1.05, 0, 0.05, "#1a1310");
  },
  "Dire Boar": (s) => {
    // A dark, bristly pig with a ridge of hair on its back, a flat snout and two big tusks.
    s.line([-0.75, 0, -1.05, 0], 0.07, "#6b4c3b");
    bothSides((side) => {
      s.ellipse(0.35, side * 0.42, 0.18, 0.11, "#32251e");
      s.ellipse(-0.5, side * 0.42, 0.18, 0.11, "#32251e");
    });
    s.ellipse(-0.15, 0, 0.72, 0.48, "#4d3a2f");
    for (const x of [-0.75, -0.5, -0.25, 0]) s.poly([x + 0.24, -0.1, x, 0, x + 0.24, 0.1], "#1f1713");
    bothSides((side) => s.poly([0.35, side * 0.2, 0.3, side * 0.48, 0.55, side * 0.26], "#6b4c3b"));
    s.ellipse(0.6, 0, 0.36, 0.28, "#5a4538");
    s.ellipse(0.95, 0, 0.1, 0.15, "#c08a7a");
    bothSides((side) => s.line([0.8, side * 0.2, 0.98, side * 0.36, 1.16, side * 0.3], 0.09, "#f5ecd7"));
    bothSides((side) => s.circle(0.62, side * 0.14, 0.05, "#d32f2f"));
  },
  "Frost Archer": (s) => {
    // A hooded figure in pale blue, that holds a big bow of ice with an arrow on it.
    s.poly([-0.2, -0.6, -1, -0.35, -0.85, 0, -1, 0.35, -0.2, 0.6], "#5b87a8");
    s.line([0.45, -1, 0.8, -0.6, 0.95, 0, 0.8, 0.6, 0.45, 1], 0.12, "#b3e5fc");
    s.line([0.45, -1, 0.3, 0, 0.45, 1], 0.04, "#ffffff");
    s.line([0.3, 0, 1.15, 0], 0.07, "#e1f5fe");
    s.poly([1.05, -0.1, 1.28, 0, 1.05, 0.1], "#4fc3f7");
    s.ellipse(-0.1, 0, 0.42, 0.72, "#7fa9c6");
    bothSides((side) => s.circle(0.42, side * 0.18, 0.13, "#dbe9f2"));
    s.circle(-0.05, 0, 0.42, "#46708f");
    s.circle(0.08, 0, 0.26, "#1f3442");
    bothSides((side) => s.circle(0.2, side * 0.1, 0.06, "#80d8ff"));
  },
  "Marsh Crocodile": (s) => {
    // A long green body with rows of scales, a heavy tail and a long snout with teeth.
    s.poly([-0.4, -0.3, -1.28, 0, -0.4, 0.3], "#4f6b3a");
    for (const x of [0.2, -0.45]) bothSides((side) => s.line([x, side * 0.25, x + 0.05, side * 0.58, x + 0.25, side * 0.64], 0.15, "#435c31"));
    s.ellipse(-0.15, 0, 0.6, 0.36, "#5b7a43");
    for (const x of [-0.8, -0.55, -0.3, -0.05, 0.2]) bothSides((side) => s.circle(x, side * 0.1, 0.06, "#34491f"));
    bothSides((side) => {
      for (const x of [0.75, 0.92, 1.08]) s.poly([x, side * 0.12, x + 0.05, side * 0.23, x + 0.1, side * 0.12], "#fffbe6");
    });
    s.poly([0.35, -0.27, 0.65, -0.24, 1.2, -0.13, 1.25, 0, 1.2, 0.13, 0.65, 0.24, 0.35, 0.27], "#6b8c4f");
    bothSides((side) => s.circle(0.55, side * 0.17, 0.09, "#f4d03f"));
    bothSides((side) => s.circle(1.14, side * 0.06, 0.035, "#1c2610"));
  },
  Griffin: (s) => {
    // The golden body and tail of a lion, with the wings and white head of an eagle.
    s.line([-0.6, 0, -1.1, 0], 0.08, "#b5852f");
    s.ellipse(-1.13, 0, 0.14, 0.1, "#6d4a1c");
    bothSides((side) => {
      s.ellipse(-0.45, side * 0.32, 0.22, 0.12, "#b5852f");
      s.poly([0.35, side * 0.15, 0.4, side * 1.15, 0.1, side * 1.2, -0.05, side * 1.02, -0.3, side * 1, -0.35, side * 0.78, -0.55, side * 0.68, -0.25, side * 0.15], "#8a6236");
      s.poly([0.28, side * 0.15, 0.28, side * 0.8, 0, side * 0.75, -0.2, side * 0.55, -0.15, side * 0.15], "#b98a4e");
      s.line([0.35, side * 0.22, 0.8, side * 0.32], 0.09, "#f2b632");
    });
    s.ellipse(-0.15, 0, 0.6, 0.3, "#d6a546");
    s.circle(0.5, 0, 0.3, "#f7f3e8");
    s.poly([0.7, -0.14, 1.08, 0, 0.7, 0.14], "#f2a71b");
    bothSides((side) => s.circle(0.6, side * 0.15, 0.05, "#1a1a1a"));
  },
  // The NPCs for strong players (see COMING_NPC_TYPES).
  Hellhound: (s) => {
    // A black hound with a mane of flames, a burning tail and glowing eyes.
    for (const [y, c] of [[0, "#ff6d00"], [0, "#ffc400"]] as const) s.poly([-0.55, y - (c === "#ffc400" ? 0.07 : 0.15), c === "#ffc400" ? -1 : -1.25, y, -0.55, y + (c === "#ffc400" ? 0.07 : 0.15)], c);
    bothSides((side) => {
      s.ellipse(0.35, side * 0.34, 0.24, 0.11, "#1c1614");
      s.ellipse(-0.45, side * 0.34, 0.24, 0.11, "#1c1614");
    });
    s.ellipse(-0.1, 0, 0.68, 0.34, "#2b211e");
    for (const x of [-0.5, -0.25, 0]) s.line([x, -0.2, x + 0.1, 0, x, 0.2], 0.05, "#ff6d00");
    bothSides((side) => s.poly([0.55, side * 0.05, 0.4, side * 0.5, 0.2, side * 0.3, 0, side * 0.42, 0.05, side * 0.05], "#ff6d00"));
    bothSides((side) => s.poly([0.5, side * 0.05, 0.35, side * 0.32, 0.2, side * 0.05], "#ffc400"));
    s.poly([0.4, -0.24, 0.7, -0.22, 1.15, -0.09, 1.15, 0.09, 0.7, 0.22, 0.4, 0.24], "#2b211e");
    bothSides((side) => s.poly([0.5, side * 0.2, 0.32, side * 0.4, 0.62, side * 0.24], "#1c1614"));
    bothSides((side) => s.circle(0.75, side * 0.12, 0.06, "#ffeb3b"));
  },
  "Obsidian Knight": (s) => {
    // Sharp plates of black glass with glowing seams, a horned helmet and a huge sword held in front with both hands.
    s.poly([0.55, -0.1, 1.18, -0.1, 1.3, 0, 1.18, 0.1, 0.55, 0.1], "#4b3b5a");
    s.line([0.6, 0, 1.2, 0], 0.05, "#ff7a00");
    s.line([0.55, -0.26, 0.55, 0.26], 0.09, "#8a7a4a");
    bothSides((side) => {
      s.line([0, side * 0.7, 0.42, side * 0.12], 0.2, "#1d1722");
      s.poly([0.3, side * 0.45, 0.2, side * 0.95, -0.1, side * 1.15, -0.45, side * 0.8, -0.3, side * 0.35], "#2a2132");
      s.line([-0.2, side * 0.5, -0.05, side * 0.95], 0.05, "#ff7a00");
    });
    s.poly([0.3, -0.45, 0.42, 0, 0.3, 0.45, -0.4, 0.5, -0.6, 0, -0.4, -0.5], "#382c43");
    bothSides((side) => s.poly([0.1, side * 0.28, 0.3, side * 0.62, -0.12, side * 0.34], "#d9cfe6"));
    s.poly([0.4, 0, 0.22, 0.32, -0.22, 0.32, -0.36, 0, -0.22, -0.32, 0.22, -0.32], "#1d1722");
    s.line([0.24, -0.16, 0.3, 0, 0.24, 0.16], 0.07, "#ff9100");
  },
  Basilisk: (s) => {
    // A heavy lizard the color of stone, with six legs, a comb of spikes and big yellow eyes that hold who looks at them.
    s.poly([-0.4, -0.3, -1.28, 0, -0.4, 0.3], "#6f6650");
    for (const x of [0.3, -0.1, -0.5]) bothSides((side) => s.line([x, side * 0.3, x + 0.02, side * 0.68, x + 0.2, side * 0.76], 0.15, "#5d5542"));
    s.ellipse(-0.12, 0, 0.66, 0.44, "#857a60");
    for (const [x, y] of [[-0.45, 0.22], [-0.2, -0.28], [0.12, 0.27], [-0.42, -0.2]]) s.circle(x, y, 0.08, "#a89c7e");
    for (const x of [-0.95, -0.7, -0.45, -0.2, 0.05]) s.poly([x + 0.22, -0.1, x, 0, x + 0.22, 0.1], "#b5542b");
    s.poly([0.4, -0.34, 0.75, -0.36, 1.1, -0.14, 1.1, 0.14, 0.75, 0.36, 0.4, 0.34], "#93876a");
    bothSides((side) => {
      s.circle(0.74, side * 0.2, 0.14, "#ffee58");
      s.ellipse(0.76, side * 0.2, 0.035, 0.1, "#111111");
    });
  },
  "Giant Spider": (s) => {
    // Eight long bent legs, a big back with a green mark, and a small head with many eyes and fangs.
    bothSides((side) => {
      for (const [kneeX, footX] of [[0.5, 0.95], [0.18, 0.4], [-0.18, -0.35], [-0.5, -0.9]]) {
        s.line([0.15, side * 0.15, kneeX, side * 0.68, footX, side * (Math.abs(footX) > 0.5 ? 0.82 : 1.15)], 0.1, "#2a2430");
      }
    });
    s.ellipse(-0.45, 0, 0.52, 0.46, "#3a3142");
    s.poly([-0.75, 0, -0.5, 0.18, -0.25, 0, -0.5, -0.18], "#8bc34a");
    s.circle(0.2, 0, 0.29, "#4a3f54");
    bothSides((side) => {
      s.line([0.42, side * 0.1, 0.72, side * 0.07], 0.08, "#c5e1a5");
      s.circle(0.38, side * 0.08, 0.055, "#d32f2f");
      s.circle(0.3, side * 0.18, 0.045, "#d32f2f");
    });
  },
  "Ice Golem": (s) => {
    // A giant of clear blue ice: fists of crystals, spikes on its shoulders and a frozen core.
    bothSides((side) => {
      s.poly([0.4, side * 0.45, 0.85, side * 0.5, 1.05, side * 0.72, 0.8, side * 0.95, 0.45, side * 0.92, 0.28, side * 0.68], "#81d4fa");
      s.poly([-0.4, side * 0.35, 0.25, side * 0.4, 0.3, side * 0.85, -0.1, side * 1.05, -0.45, side * 0.8], "#4fb3e0");
      s.poly([-0.3, side * 0.75, -0.42, side * 1.2, -0.05, side * 0.95], "#e1f5fe");
      s.poly([0, side * 0.8, 0.12, side * 1.22, 0.25, side * 0.8], "#e1f5fe");
    });
    s.poly([-0.65, -0.35, -0.2, -0.6, 0.35, -0.48, 0.5, 0, 0.35, 0.48, -0.2, 0.6, -0.65, 0.35], "#a5dcf7");
    s.poly([-0.45, 0, -0.2, 0.28, 0.05, 0, -0.2, -0.28], "#0288d1");
    s.poly([0.08, -0.24, 0.4, -0.24, 0.55, 0, 0.4, 0.24, 0.08, 0.24], "#e1f5fe");
    bothSides((side) => s.circle(0.4, side * 0.11, 0.06, "#01579b"));
  },
  Siren: (s) => {
    // The upper body of a woman with long sea green hair, and the tail of a fish with a wide fin behind her.
    s.poly([-0.85, 0, -1.22, -0.4, -1.06, 0, -1.22, 0.4], "#4dd0b8");
    s.poly([0, -0.4, -0.95, -0.08, -0.95, 0.08, 0, 0.4], "#26a08c");
    for (const x of [-0.7, -0.5, -0.3]) s.line([x, -0.09 - (x + 0.8) * 0.2, x - 0.07, 0, x, 0.09 + (x + 0.8) * 0.2], 0.05, "#a7ffeb");
    bothSides((side) => s.line([0.05, side * 0.4, 0.45, side * 0.68, 0.82, side * 0.45], 0.14, "#f0c9ae"));
    s.ellipse(0.05, 0, 0.3, 0.5, "#f0c9ae");
    bothSides((side) => s.line([0.1, side * 0.3, -0.3, side * 0.5, -0.65, side * 0.42], 0.2, "#00796b"));
    s.circle(0.1, 0, 0.4, "#00897b");
    s.circle(0.24, 0, 0.28, "#f7d9c4");
    bothSides((side) => s.circle(0.38, side * 0.1, 0.05, "#004d40"));
    for (const y of [-0.2, 0, 0.2]) s.circle(-0.12, y, 0.07, "#ffd54f");
  },
  Djinn: (s) => {
    // A blue spirit with gold bracelets, a turban with a jewel and a trail of whirling smoke instead of legs.
    s.translucent();
    for (const [x, r] of [[-1.05, 0.14], [-0.82, 0.24], [-0.52, 0.36]]) s.circle(x, 0, r, "#b3c7f0");
    s.opaque();
    bothSides((side) => {
      s.line([-0.05, side * 0.65, 0.4, side * 0.85, 0.78, side * 0.55], 0.24, "#5c7fd6");
      s.line([0.52, side * 0.62, 0.7, side * 0.78], 0.09, "#ffca28");
      s.circle(0.82, side * 0.5, 0.15, "#5c7fd6");
    });
    s.ellipse(-0.05, 0, 0.42, 0.78, "#5c7fd6");
    s.ellipse(-0.1, 0, 0.3, 0.5, "#8e3b8a");
    s.circle(0.1, 0, 0.36, "#6f90e3");
    s.circle(0, 0, 0.35, "#f5f5f5");
    s.line([-0.2, -0.2, 0.12, 0.2], 0.05, "#cfd8dc");
    s.line([-0.2, 0.2, 0.12, -0.2], 0.05, "#cfd8dc");
    s.circle(0.26, 0, 0.09, "#e53935");
  },
  // The NPCs for the end of the game (see COMING_NPC_TYPES).
  Phoenix: (s) => {
    // A bird of fire: wings of red, orange and yellow feathers, three long tail feathers and a golden head.
    for (const y of [-0.36, 0, 0.36]) {
      s.line([-0.4, y * 0.3, -1.1, y], 0.12, "#ff6d00");
      s.circle(-1.12, y, 0.11, "#ffd54f");
    }
    bothSides((side) => {
      s.poly([0.35, side * 0.1, 0.45, side * 0.7, 0.2, side * 1.25, 0.05, side * 1, -0.15, side * 1.1, -0.2, side * 0.8, -0.45, side * 0.8, -0.4, side * 0.1], "#d32f2f");
      s.poly([0.28, side * 0.1, 0.32, side * 0.65, 0.12, side * 0.95, -0.25, side * 0.62, -0.3, side * 0.1], "#ff8f00");
      s.poly([0.2, side * 0.1, 0.2, side * 0.5, -0.1, side * 0.5, -0.2, side * 0.1], "#ffd54f");
    });
    s.ellipse(-0.05, 0, 0.5, 0.24, "#ff6d00");
    s.circle(0.48, 0, 0.23, "#ffb300");
    for (const y of [-0.12, 0, 0.12]) s.line([0.4, y * 0.6, 0.12, y * 1.6], 0.06, "#fff176");
    s.poly([0.64, -0.1, 0.95, 0, 0.64, 0.1], "#5d4037");
    bothSides((side) => s.circle(0.54, side * 0.12, 0.045, "#111"));
  },
  "Ember Wyrm": (s) => {
    // A long winged dragon of the volcanoes: a black, winding tail with embers, small ragged wings and glowing jaws.
    const body = Array.from({ length: 13 }, (_, i) => ({ x: -1.12 + i * 0.12, y: Math.sin((i / 12) * Math.PI * 2) * 0.34 * (1 - i / 12) ** 0.5 }));
    const points = body.flatMap((p) => [p.x, p.y]);
    s.line(points.slice(0, 14), 0.24, "#2e1c1a");
    s.line(points.slice(8), 0.42, "#2e1c1a");
    for (const i of [1, 3, 5, 7, 9]) s.circle(body[i].x, body[i].y, 0.07, "#ff7a00");
    bothSides((side) => {
      s.poly([0.4, side * 0.15, 0.55, side * 0.95, 0.25, side * 0.75, 0.1, side * 1.05, -0.05, side * 0.7, -0.3, side * 0.75, 0, side * 0.15], "#8c2f1b");
      s.line([0.35, side * 0.15, 0.52, side * 0.9], 0.06, "#ff7a00");
    });
    s.ellipse(0.4, 0, 0.35, 0.26, "#452a26");
    s.poly([0.6, -0.24, 1.2, -0.16, 0.95, 0, 1.2, 0.16, 0.6, 0.24], "#452a26");
    s.poly([0.92, 0, 1.15, -0.1, 1.15, 0.1], "#ffb300");
    bothSides((side) => {
      s.line([0.6, side * 0.2, 0.3, side * 0.42], 0.08, "#d7c4a3");
      s.circle(0.74, side * 0.13, 0.06, "#ffeb3b");
    });
  },
  Burrower: (s) => {
    // An armoured beetle of the deep: a round shell in plates, two huge digging claws and a ring of teeth.
    for (const x of [0.15, -0.2, -0.55]) bothSides((side) => s.line([x, side * 0.5, x - 0.12, side * 0.98], 0.11, "#4e3b2a"));
    bothSides((side) => {
      s.line([0.35, side * 0.4, 0.65, side * 0.68], 0.22, "#5d4632");
      s.poly([0.5, side * 0.55, 0.75, side * 0.92, 1.12, side * 0.62, 1.18, side * 0.3, 0.92, side * 0.5, 0.72, side * 0.46], "#d8c7a0");
    });
    s.ellipse(-0.25, 0, 0.8, 0.66, "#6d5138");
    for (const x of [-0.75, -0.45, -0.12]) s.line([x, -0.5 - x * 0.12, x + 0.13, 0, x, 0.5 + x * 0.12], 0.07, "#3d2d1f");
    s.circle(0.5, 0, 0.34, "#8a6a4a");
    s.circle(0.62, 0, 0.2, "#2a1a16");
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      s.circle(0.62 + Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.045, "#f5ecd7");
    }
  },
  "Forest Guardian": (s) => {
    // A mossy giant with the antlers of a deer, stones on its shoulders and a glowing green heart.
    bothSides((side) => {
      s.line([0, side * 0.7, 0.55, side * 0.8, 0.85, side * 0.55], 0.26, "#5d4a33");
      s.circle(0.9, side * 0.5, 0.17, "#4a7a35");
      s.circle(-0.1, side * 0.78, 0.34, "#7c8578");
      s.circle(-0.15, side * 0.8, 0.2, "#6aa84f");
    });
    s.ellipse(-0.15, 0, 0.55, 0.75, "#3f6b2e");
    s.circle(-0.4, 0, 0.2, "#c6ff6b");
    s.ellipse(0.2, 0, 0.3, 0.24, "#6d5539");
    bothSides((side) => {
      s.line([0.15, side * 0.16, 0.3, side * 0.45, 0.65, side * 0.42], 0.08, "#e0cfa8");
      s.line([0.3, side * 0.45, 0.2, side * 0.68], 0.07, "#e0cfa8");
      s.circle(0.36, side * 0.1, 0.05, "#c6ff6b");
    });
    for (const [x, y] of [[-0.3, 0.42], [-0.3, -0.42], [0, 0.5], [0, -0.5]]) s.circle(x, y, 0.08, "#f48fb1");
  },
  Sabertooth: (s) => {
    // A heavy, tawny white cat with dark stripes, a short tail and two very long teeth.
    s.line([-0.75, 0, -1.05, 0], 0.16, "#c9bda6");
    bothSides((side) => {
      s.ellipse(0.38, side * 0.42, 0.26, 0.15, "#d8ccb4");
      s.ellipse(-0.5, side * 0.4, 0.26, 0.15, "#d8ccb4");
    });
    s.ellipse(-0.12, 0, 0.75, 0.46, "#e9dfca");
    for (const x of [-0.6, -0.35, -0.1, 0.15]) bothSides((side) => s.line([x, side * 0.12, x - 0.08, side * 0.36], 0.08, "#8a7759"));
    bothSides((side) => s.circle(0.48, side * 0.28, 0.12, "#c9bda6"));
    s.circle(0.64, 0, 0.33, "#f1e9d8");
    bothSides((side) => {
      s.poly([0.84, side * 0.08, 1.28, side * 0.12, 0.84, side * 0.22], "#ffffff");
      s.circle(0.7, side * 0.16, 0.06, "#29b6f6");
    });
    s.circle(0.94, 0, 0.07, "#5d4037");
  },
  "Sea Serpent": (s) => {
    // A long blue snake of the sea: it winds forward, with a green fin on its back and a head with wide frills.
    const body = Array.from({ length: 21 }, (_, i) => ({ x: -1.12 + i * 0.085, y: Math.sin((i / 20) * Math.PI * 4) * 0.5 * (1 - (i / 20) ** 6) }));
    const points = body.flatMap((p) => [p.x, p.y]);
    s.line(points.slice(0, 14), 0.18, "#1565a8");
    s.line(points.slice(8, 28), 0.28, "#1565a8");
    s.line(points.slice(22), 0.36, "#1565a8");
    s.line(points.slice(2), 0.1, "#4dd0b8");
    bothSides((side) => s.poly([0.5, side * 0.1, 0.35, side * 0.62, 0.6, side * 0.5, 0.72, side * 0.64, 0.85, side * 0.15], "#4dd0b8"));
    s.poly([0.45, -0.22, 0.8, -0.24, 1.22, -0.1, 1.22, 0.1, 0.8, 0.24, 0.45, 0.22], "#1e7ac4");
    bothSides((side) => s.circle(0.86, side * 0.14, 0.07, "#ffeb3b"));
  },
  Thunderbird: (s) => {
    // A great dark blue bird with bolts of lightning along its wings, a white crest and a yellow beak.
    s.poly([-0.3, -0.14, -1.05, -0.42, -0.9, -0.14, -1.12, 0, -0.9, 0.14, -1.05, 0.42, -0.3, 0.14], "#27366b");
    bothSides((side) => {
      s.poly([0.35, side * 0.1, 0.55, side * 0.75, 0.35, side * 1.22, 0.15, side * 1.05, 0, side * 1.18, -0.12, side * 0.95, -0.32, side * 1, -0.35, side * 0.7, -0.3, side * 0.1], "#27366b");
      s.poly([0.28, side * 0.1, 0.36, side * 0.65, 0.05, side * 0.72, -0.2, side * 0.5, -0.2, side * 0.1], "#3f569e");
      s.line([0.1, side * 0.25, 0.25, side * 0.5, 0.08, side * 0.58, 0.28, side * 0.98], 0.07, "#ffee58");
    });
    s.ellipse(-0.05, 0, 0.5, 0.25, "#3f569e");
    s.circle(0.5, 0, 0.25, "#27366b");
    for (const y of [-0.13, 0, 0.13]) s.line([0.5, y * 0.8, 0.15, y * 1.7], 0.07, "#eceff1");
    s.poly([0.68, -0.12, 1.02, 0, 0.68, 0.12], "#ffca28");
    bothSides((side) => s.circle(0.58, side * 0.14, 0.05, "#fff59d"));
  },
  "Inferno Titan": (s) => {
    // A giant of burning coal: a crown of flames, cracks full of fire and two burning fists.
    bothSides((side) => {
      s.line([-0.05, side * 0.75, 0.55, side * 0.85], 0.32, "#33201c");
      s.circle(0.75, side * 0.72, 0.32, "#ff6d00");
      s.circle(0.77, side * 0.72, 0.19, "#ffd54f");
      s.circle(-0.1, side * 0.7, 0.38, "#4a2b24");
      s.line([-0.3, side * 0.6, -0.05, side * 0.78, 0.12, side * 0.65], 0.07, "#ff8f00");
    });
    s.ellipse(-0.1, 0, 0.5, 0.75, "#33201c");
    s.line([-0.42, -0.35, -0.3, 0, -0.42, 0.35], 0.09, "#ff6d00");
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      s.poly([0.1 + Math.cos(a - 0.4) * 0.3, Math.sin(a - 0.4) * 0.3, 0.1 + Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.1 + Math.cos(a + 0.4) * 0.3, Math.sin(a + 0.4) * 0.3], "#ff9100");
    }
    s.circle(0.1, 0, 0.36, "#4a2b24");
    bothSides((side) => s.circle(0.3, side * 0.13, 0.08, "#fff176"));
  },
  "Volcano Colossus": (s) => {
    // A walking mountain: a broad back of dark rock with a crater full of lava, streams running down and fists of stone.
    bothSides((side) => {
      s.poly([0.4, side * 0.45, 0.85, side * 0.42, 1.12, side * 0.62, 1, side * 0.8, 0.7, side * 0.98, 0.38, side * 0.85], "#5a4a45");
      s.line([0.6, side * 0.55, 0.85, side * 0.75], 0.07, "#ff6d00");
    });
    s.poly([-0.95, -0.25, -0.75, -0.75, -0.25, -1, 0.3, -0.88, 0.58, -0.45, 0.62, 0, 0.58, 0.45, 0.3, 0.88, -0.25, 1, -0.75, 0.75, -0.95, 0.25], "#3d312e");
    s.poly([-0.65, 0, -0.5, -0.5, -0.1, -0.62, 0.22, -0.4, 0.3, 0, 0.22, 0.4, -0.1, 0.62, -0.5, 0.5], "#574641");
    bothSides((side) => s.line([-0.2, side * 0.2, -0.25, side * 0.55, -0.1, side * 0.85], 0.12, "#ff6d00"));
    s.line([-0.4, 0, -0.85, 0], 0.12, "#ff6d00");
    s.circle(-0.18, 0, 0.34, "#ff6d00");
    s.circle(-0.18, 0, 0.21, "#ffc400");
    s.poly([0.4, -0.26, 0.75, -0.2, 0.85, 0, 0.75, 0.2, 0.4, 0.26], "#6d5a54");
    bothSides((side) => s.circle(0.7, side * 0.1, 0.06, "#ffeb3b"));
  },
  "Mountain King": (s) => {
    // A king of the dwarves as big as a giant: a red cloak, a golden crown, a long grey beard and a hammer in each hand.
    s.poly([0.1, -0.75, -0.95, -0.6, -1.05, 0, -0.95, 0.6, 0.1, 0.75], "#8e2430");
    bothSides((side) => {
      s.line([0.35, side * 0.78, 1, side * 0.78], 0.09, "#6d4c2f");
      s.poly([0.82, side * 0.55, 1.08, side * 0.55, 1.08, side * 0.72, 0.82, side * 0.98], "#9aa3ab");
      s.circle(0.45, side * 0.76, 0.18, SKIN);
      s.circle(0, side * 0.7, 0.32, "#8d969e");
      s.circle(0, side * 0.7, 0.14, "#e0b030");
    });
    s.ellipse(0, 0, 0.45, 0.68, "#5f6870");
    s.poly([0.2, -0.32, 0.6, -0.22, 0.85, 0, 0.6, 0.22, 0.2, 0.32], "#cfd3d6");
    s.circle(0.08, 0, 0.4, SKIN);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      s.circle(0.02 + Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.09, "#ffca28");
    }
    s.circle(0.02, 0, 0.32, "#ffca28");
    s.circle(0.02, 0, 0.21, "#8a929a");
  },
  Wyvern: (s) => {
    // A green dragon without front legs: big leathery wings, and a long tail that ends in a purple, poisonous sting.
    s.line([-0.3, 0, -0.6, 0.14, -0.82, -0.08, -1, 0], 0.17, "#4b7d3a");
    s.poly([-0.95, -0.13, -1.28, 0, -0.95, 0.13], "#9c4dcc");
    bothSides((side) => {
      s.poly([0.35, side * 0.12, 0.6, side * 1.05, 0.25, side * 0.85, 0.1, side * 1.22, -0.12, side * 0.85, -0.42, side * 1.02, -0.4, side * 0.55, -0.3, side * 0.12], "#7a9e4a");
      for (const [x, y] of [[0.6, 1.05], [0.1, 1.22], [-0.42, 1.02]]) s.line([0.2, side * 0.15, x, side * y], 0.06, "#3f6b30");
    });
    s.ellipse(-0.02, 0, 0.52, 0.25, "#4b7d3a");
    for (const x of [-0.35, -0.12, 0.1]) s.circle(x, 0, 0.07, "#9c4dcc");
    s.poly([0.4, -0.18, 0.75, -0.18, 1.12, -0.08, 1.12, 0.08, 0.75, 0.18, 0.4, 0.18], "#5c9447");
    bothSides((side) => {
      s.line([0.62, side * 0.14, 0.38, side * 0.34], 0.07, "#e6dcc0");
      s.circle(0.78, side * 0.11, 0.05, "#ffeb3b");
    });
  },
  "Frost Giant": (s) => {
    // A blue-skinned giant in white fur, with a beard of icicles, a helmet and an axe of ice in each hand.
    s.line([0.1, 0.8, 1, 0.8], 0.1, "#6d5a48");
    s.line([0.1, -0.8, 1, -0.8], 0.1, "#6d5a48");
    bothSides((side) => {
      s.poly([0.78, side * 0.76, 0.7, side * 0.5, 0.95, side * 0.42, 1.15, side * 0.5, 1.03, side * 0.76], "#b3e5fc");
      s.circle(0.4, side * 0.78, 0.2, "#7fb2d6");
      s.circle(-0.05, side * 0.72, 0.36, "#eef3f7");
    });
    s.ellipse(-0.12, 0, 0.5, 0.78, "#dfe8ef");
    s.ellipse(-0.22, 0, 0.28, 0.5, "#c4d3df");
    for (const y of [-0.2, -0.07, 0.07, 0.2]) s.poly([0.36, y - 0.08, 0.78 - Math.abs(y) * 0.8, y, 0.36, y + 0.08], "#e1f5fe");
    s.circle(0.12, 0, 0.38, "#7fb2d6");
    s.circle(0.02, 0, 0.36, "#607d8b");
    bothSides((side) => {
      s.poly([-0.05, side * 0.3, 0.1, side * 0.62, 0.15, side * 0.26], "#f5efe0");
      s.circle(0.4, side * 0.12, 0.05, "#e1f5fe");
    });
  },
  Kraken: (s) => {
    // Eight thick arms with suckers all around a big purple head, with two large eyes.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const bend = Math.sin(a) > 0 ? 0.32 : -0.32;
      s.line([Math.cos(a) * 0.4, Math.sin(a) * 0.4, Math.cos(a) * 0.82, Math.sin(a) * 0.82, Math.cos(a - bend) * 1.16, Math.sin(a - bend) * 1.16], 0.22, "#6a3b78");
      s.circle(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.07, "#e1a9d0");
      s.circle(Math.cos(a - bend * 0.7) * 1.02, Math.sin(a - bend * 0.7) * 1.02, 0.05, "#e1a9d0");
    }
    s.ellipse(-0.12, 0, 0.62, 0.52, "#7d4a8d");
    s.ellipse(-0.3, 0, 0.32, 0.3, "#9661a6");
    bothSides((side) => {
      s.circle(0.3, side * 0.24, 0.14, "#ffe082");
      s.circle(0.35, side * 0.24, 0.06, "#111");
    });
  },
  "Tempest Lord": (s) => {
    // A king of the storm: a cloak of whirling clouds, a white robe, a crown of lightning and a bolt in each hand.
    s.translucent();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.5 + (i / 5) * Math.PI;
      s.circle(Math.cos(a) * 0.65 - 0.1, Math.sin(a) * 0.65, 0.42, i % 2 ? "#90a4ae" : "#b0bec5");
    }
    s.opaque();
    bothSides((side) => {
      s.line([0.55, side * 0.7, 0.8, side * 0.85, 0.82, side * 0.6, 1.12, side * 0.62], 0.09, "#ffee58");
      s.line([0, side * 0.6, 0.45, side * 0.72], 0.2, "#eceff1");
      s.circle(0.52, side * 0.7, 0.13, "#9fb6d9");
    });
    s.ellipse(-0.1, 0, 0.42, 0.68, "#eceff1");
    s.ellipse(-0.15, 0, 0.26, 0.42, "#37508f");
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      s.poly([0.08 + Math.cos(a - 0.3) * 0.28, Math.sin(a - 0.3) * 0.28, 0.08 + Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0.08 + Math.cos(a + 0.3) * 0.28, Math.sin(a + 0.3) * 0.28], "#ffee58");
    }
    s.circle(0.08, 0, 0.32, "#9fb6d9");
    bothSides((side) => s.circle(0.26, side * 0.12, 0.06, "#ffffff"));
  },
  "Ancient Ent": (s) => {
    // Like an Elder Ent, with four arms, moss of gold and a glowing heart.
    bothSides((side) => {
      s.line([0, side * 0.5, 1.1, side * 0.6], 0.2, "#3e2723");
      s.line([0, side * 0.5, 0.4, side * 1.1], 0.16, "#3e2723");
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      s.circle(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.45, "#33501f");
    }
    s.circle(0, 0, 0.5, "#4b6b2a");
    for (const [x, y] of [[0.3, -0.5], [-0.5, 0.3], [0.1, 0.6], [-0.35, -0.45]]) s.circle(x, y, 0.12, "#ffca28");
    s.circle(0, 0, 0.2, "#b2ff59");
  },
  "Ancient Branch": (s) => {
    // The end of a branch of the Eldergrove Ancient: a tuft of leaves (its arm is drawn with the boss).
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      s.circle(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.5, "#38753a");
    }
    s.circle(0, 0, 0.5, "#68ab5a");
  },
  "Granite Golem": (s) => {
    // Like the Stone Golem, of speckled pale granite.
    bothSides((side) => {
      s.poly([0.4, side * 0.5, 0.8, side * 0.5, 0.95, side * 0.75, 0.75, side * 0.98, 0.4, side * 0.95, 0.3, side * 0.7], "#bdb8b0");
      s.poly([-0.4, side * 0.4, 0.25, side * 0.45, 0.3, side * 0.95, -0.1, side * 1.1, -0.45, side * 0.85], "#a8a29a");
    });
    s.poly([-0.6, -0.4, -0.2, -0.62, 0.35, -0.5, 0.5, 0, 0.35, 0.5, -0.2, 0.62, -0.6, 0.4], "#c9c4bb");
    for (const [x, y] of [[-0.3, -0.2], [-0.1, 0.35], [-0.4, 0.15]]) s.circle(x, y, 0.06, "#6d6760");
    s.poly([0, -0.25, 0.4, -0.25, 0.5, 0, 0.4, 0.25, 0, 0.25], "#dcd7ce");
    bothSides((side) => s.circle(0.36, side * 0.12, 0.06, "#4fc3f7"));
  },
};

/** Shapes that draw on a canvas whose transform is already set to the drawing's units. */
export function canvasShapes(ctx: CanvasRenderingContext2D, outlineWidth: number, outlineColor = NPC_OUTLINE): Shapes {
  const fillAndOutline = (color: string) => {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = outlineWidth;
    ctx.strokeStyle = outlineColor;
    ctx.stroke();
  };
  return {
    circle(x, y, r, color) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      fillAndOutline(color);
    },
    ellipse(x, y, rx, ry, color, rotation = 0) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
      fillAndOutline(color);
    },
    poly(points, color) {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
      fillAndOutline(color);
    },
    line(points, width, color) {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = color;
      ctx.stroke();
    },
    translucent() {
      ctx.globalAlpha = 0.7;
    },
    opaque() {
      ctx.globalAlpha = 1;
    },
  };
}

/**
 * The drawing of an NPC type. A baby NPC looks like the grown-up version (its smaller radius makes
 * it smaller), unless it has a drawing of its own (the Baby Giant).
 */
export function npcDrawing(name: string): NpcDrawing | undefined {
  return NPC_DRAWINGS[name] ?? NPC_DRAWINGS[name.replace(/^Baby /, "")];
}

/** Outline width in pixels; thinner for very small NPCs. */
const OUTLINE_PX = 1.5;

/** How much darker an NPC gets with every phase of its fight (the Tide Warden). */
const DARKER_PER_PHASE = 0.2;

/** A color (#rrggbb) in a phase of the fight: darker in every next one. */
export function phaseColor(color: string, phase: number): string {
  const part = (at: number) => Math.round(parseInt(color.slice(at, at + 2), 16) * (1 - DARKER_PER_PHASE) ** phase).toString(16).padStart(2, "0");
  return `#${part(1)}${part(3)}${part(5)}`;
}

/** The same shapes, in the colors of this phase. */
function inPhase(s: Shapes, phase: number): Shapes {
  return {
    ...s,
    circle: (x, y, r, color) => s.circle(x, y, r, phaseColor(color, phase)),
    ellipse: (x, y, rx, ry, color, rotation) => s.ellipse(x, y, rx, ry, phaseColor(color, phase), rotation),
    poly: (points, color) => s.poly(points, phaseColor(color, phase)),
    line: (points, width, color) => s.line(points, width, phaseColor(color, phase)),
  };
}

/**
 * Draws an NPC of type `name` at (x, y) with ball radius `radius`, facing `angle` (radians,
 * 0 = right), darker in every next phase of its fight. Returns false (and draws nothing) for an unknown type.
 */
export function drawNpc(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, angle: number, radius: number, phase = 0): boolean {
  const drawing = npcDrawing(name);
  if (!drawing) return false;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(radius, radius);
  const shapes = canvasShapes(ctx, Math.min(OUTLINE_PX, radius * 0.2) / radius);
  drawing(phase > 0 ? inPhase(shapes, phase) : shapes);
  ctx.restore();
  return true;
}
