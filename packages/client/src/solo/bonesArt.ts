import { ARENA_MIDDLE, BONES, ELEMENT_COLORS, SKELETON_SCALE, APART_MS, type BallState, type BoneKind, type Element } from "@prymoris/shared";
import { GROUND, floorEdge, lay, stand, type Frame, type SoloArt } from "./art";
import { TAU, arc, at, burst, c, clamp, dice, disc, ease, faint, glow, line, mix, oval, rough, shape, type Points } from "./brush";

/** The Wrong Skeleton and its pit (see Solo bosses in docs/DESIGN.md). Every part is drawn around the middle of the skeleton, with its front to the right. */

const INK = "#4a3a28";
/** Bone, with a touch of the element it is made of. */
const SOIL = { earth: "#e6d3ae", nature: "#cfdcae", ice: "#d9ecf5" } as const;
const EYES = { earth: "#ffb74d", nature: "#9ccc65", ice: "#80d8ff" } as const;
const GREEN = "#66d36b";
type Soil = keyof typeof SOIL;
/** walks: how far the legs swing; sways: how far the tail does. */
type Part = (walks: number, sways: number) => void;

const both = (draw: (side: -1 | 1) => void) => {
  draw(-1);
  draw(1);
};
/** Bones in a row, with their joints. */
function limb(points: Points, w: number, soil: Soil): void {
  line(points, INK, w + 5);
  line(points, SOIL[soil], w);
  for (const [x, y] of points) disc(x, y, w * 0.72, SOIL[soil], INK, 2);
}
function eye(x: number, y: number, r: number, soil: Soil): void {
  disc(x, y, r, "#2b2016");
  disc(x + 1, y, r * 0.45, EYES[soil]);
}

const HEADS: Partial<Record<BoneKind, () => void>> = {
  ram: () => {
    both((k) => {
      for (const [color, w] of [[INK, 19], ["#a98a5b", 13]] as const) {
        c.beginPath();
        c.moveTo(94, k * 14);
        c.bezierCurveTo(70, k * 60, 130, k * 72, 136, k * 38);
        c.lineCap = "round";
        c.lineWidth = w;
        c.strokeStyle = color;
        c.stroke();
      }
    });
    shape([[84, -19], [118, -17], [146, -9], [146, 9], [118, 17], [84, 19]], SOIL.earth, INK, 3);
    both((k) => eye(108, k * 9, 5.5, "earth"));
  },
  jaw: () => {
    shape([[92, -19], [150, -11], [160, 0], [150, 11], [92, 19]], SOIL.nature, INK, 3);
    for (let i = 0; i < 5; i++) both((k) => shape([[106 + i * 9, k * (16 - i * 1.5)], [110 + i * 9, k * (25 - i * 2)], [114 + i * 9, k * (15 - i * 1.5)]], "#fff", INK, 1.5));
    oval(90, 0, 20, 23, 0, SOIL.nature, INK, 3);
    both((k) => eye(96, k * 11, 6.5, "nature"));
  },
  beak: () => {
    shape([[96, -14], [168, 0], [96, 14]], "#9fc4d6", INK, 3);
    line([[100, 0], [158, 0]], INK, 2);
    disc(90, 0, 22, SOIL.ice, INK, 3);
    both((k) => eye(96, k * 11, 7, "ice"));
  },
  crown: () => {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i - 3) * 0.42;
      const point = (turn: number, r: number) => [94 + Math.cos(a + turn) * r, Math.sin(a + turn) * r] as const;
      shape([point(-0.18, 20), point(0, 39), point(0.18, 20)], "#d9a63a", INK, 2);
    }
    disc(94, 0, 25, SOIL.ice, INK, 3);
    shape([[110, -13], [126, -9], [126, 9], [110, 13]], SOIL.ice, INK, 2.5);
    for (const y of [-5, 0, 5]) line([[116, y], [126, y]], INK, 1.6);
    both((k) => eye(101, k * 10, 7, "ice"));
  },
};
const FRONTS: Partial<Record<BoneKind, Part>> = {
  hooves: (w) => both((k) => {
    limb([[44, k * 16], [56, k * 44], [82 + w * k, k * 50]], 10, "earth");
    shape([[80 + w * k, k * 50 - 10], [98 + w * k, k * 50 - 8], [98 + w * k, k * 50 + 8], [80 + w * k, k * 50 + 10]], "#5b4630", INK, 2.4);
  }),
  claws: (w) => both((k) => {
    limb([[44, k * 16], [58, k * 48], [88 + w * k, k * 46]], 8, "nature");
    for (const a of [-0.5, 0, 0.5]) at(90 + w * k, k * 46, a, 1, () => shape([[4, -5], [32, 3], [4, 6]], "#8fa35c", INK, 2));
  }),
  wings: (w) => both((k) => {
    const feathers = Array.from({ length: 6 }, (_, i) => [[34 - i * 11, k * (40 + i * 13)], [-22 - i * 13, k * (34 + i * 16 + w * 0.4)]] as const);
    for (const f of feathers) line(f, INK, 8);
    for (const f of feathers) line(f, "#f3fafd", 4);
    limb([[44, k * 16], [40, k * 42], [-24, k * 112]], 8, "ice");
  }),
  arms: (w) => both((k) => {
    limb([[38, k * 16], [48, k * 66], [96 + w * k, k * 62]], 13, "earth");
    rough(106 + w * k, k * 62, 18, 9, 5, SOIL.earth, INK, 3);
    for (const y of [-7, 0, 7]) line([[112 + w * k, k * 62 + y], [122 + w * k, k * 62 + y]], INK, 2);
  }),
};
const HINDS: Partial<Record<BoneKind, Part>> = {
  hooves: (w) => both((k) => {
    limb([[-54, k * 12], [-52, k * 42], [-80 - w * k, k * 50]], 10, "earth");
    disc(-86 - w * k, k * 50, 10, "#5b4630", INK, 2.4);
  }),
  spring: (w) => both((k) => limb([[-54, k * 12], [-18, k * 46], [-76, k * 66], [-48 + w * k, k * 88]], 8, "nature")),
  many: (w) => both((k) => {
    for (let i = 0; i < 4; i++) limb([[22 - i * 25, k * 14], [28 - i * 32, k * 56 + (i % 2 ? w : -w)], [38 - i * 42, k * 82 + (i % 2 ? w : -w)]], 5, "nature");
  }),
};
const TAILS: Partial<Record<BoneKind, Part>> = {
  club: (_w, sway) => {
    for (let i = 0; i < 5; i++) disc(-86 - i * 13, sway * i * 0.25, 9 - i * 0.6, SOIL.earth, INK, 2.2);
    rough(-158, sway * 1.4, 24, 11, 9, "#c9b083", INK, 3);
    for (let i = 0; i < 5; i++) disc(-158 + Math.cos(i * 1.26) * 13, sway * 1.4 + Math.sin(i * 1.26) * 13, 4, SOIL.earth, INK, 1.4);
  },
  thorn: (_w, sway) => {
    for (let i = 7; i >= 0; i--) {
      const y = Math.sin(i * 0.6) * sway * 0.5;
      both((k) => shape([[-88 - i * 11, y], [-98 - i * 11, y + k * (25 - i * 2)], [-80 - i * 11, y]], "#9fd4ee", INK, 1.8));
      disc(-86 - i * 11, y, 9 - i * 0.7, SOIL.ice, INK, 2);
    }
  },
  worm: (_w, sway) => {
    for (let i = 12; i >= 0; i--) disc(-84 - i * 9.5, Math.sin(i * 0.65 + sway * 0.15) * (6 + i * 1.5), 10 - i * 0.5, i % 2 ? SOIL.nature : "#b7c98d", INK, 2);
  },
};
function ribs(): void {
  for (let i = -2; i <= 2; i++) both((k) => {
    for (const [color, w] of [[INK, 9], ["#efe5cd", 5]] as const) {
      c.beginPath();
      c.moveTo(i * 15, 0);
      c.quadraticCurveTo(i * 15 + 4, k * 34, i * 15 - 16, k * (40 - Math.abs(i) * 6));
      c.lineWidth = w;
      c.lineCap = "round";
      c.strokeStyle = color;
      c.stroke();
    }
  });
  for (let i = -3; i <= 3; i++) disc(i * 13, 0, 8.5, "#efe5cd", INK, 2.2);
}
function hips(): void {
  both((k) => oval(-4, k * 15, 20, 12, k * 0.5, "#efe5cd", INK, 2.6));
  for (let i = -2; i <= 2; i++) disc(i * 13, 0, 8, "#efe5cd", INK, 2.2);
}

/** Draws the skeleton around its middle. `whole`: which of its bones it has; `apart`: how far its parts are from each other (0 to 1). */
function drawSkeleton(kinds: readonly BoneKind[], skeleton: number, wrong: boolean, whole: readonly boolean[], apart: number, walks: number, s: number, head: boolean): void {
  const [w, sway] = [Math.sin(s * 7) * 6 * walks, Math.sin(s * 2.4) * 14];
  const piece = (socket: number, draw: () => void) => {
    if (!whole[socket]) return;
    const a = socket * 1.9 + 0.4;
    at(Math.cos(a) * 46 * apart, Math.sin(a) * 46 * apart, Math.sin(s * 5 + socket) * 0.5 * apart, 1, draw);
  };
  const [front, hind, tail] = [() => FRONTS[kinds[1]]!(-w, 0), () => HINDS[kinds[2]]!(w, 0), () => TAILS[kinds[3]]!(w, sway)];
  const skull = HEADS[kinds[0]]!;
  const trunk = () => {
    at(-52 - 18 * apart, 0, apart * 0.4, 1, hips);
    at(14 + 12 * apart, 0, -apart * 0.5, 1.1, ribs);
  };
  if (!wrong) {
    piece(3, tail);
    piece(2, hind);
    piece(1, front);
    trunk();
    if (head) piece(0, skull);
  } else if (skeleton === 0) {
    // The club in front, the skull at the back.
    piece(2, hind);
    piece(1, front);
    piece(3, () => at(0, 0, Math.PI, 1, tail));
    trunk();
    piece(0, () => at(0, 0, Math.PI, 1, skull));
  } else if (skeleton === 1) {
    // The jaw at the end of the tail.
    piece(3, tail);
    piece(0, () => at(-88, Math.sin(4.2) * sway * 0.5, Math.PI, 0.85, skull));
    piece(2, () => at(0, 0, Math.PI, 1, hind));
    piece(1, () => at(-60, 0, 0, 1, front));
    trunk();
  } else if (skeleton === 2) {
    // The skull in a hand.
    piece(3, tail);
    piece(2, hind);
    piece(1, front);
    if (head) piece(0, () => at(10, 62, 0, 1.05, skull));
    trunk();
  } else if (skeleton === 3) {
    // The worm in front, with the jaw at its end.
    piece(1, () => at(0, 0, Math.PI, 1, front));
    piece(2, hind);
    piece(3, () => at(0, 0, Math.PI, 1, tail));
    piece(0, () => at(88, 0, 0, 0.9, skull));
    trunk();
  } else {
    // A wheel.
    piece(3, () => {
      for (const a of [1, 3.1, 5.2]) at(0, 0, a, 0.95, tail);
    });
    piece(1, () => {
      for (const a of [0, Math.PI / 2]) at(0, 0, a, 1, front);
    });
    piece(2, () => at(-30, 0, Math.PI / 2, 1, hind));
    at(-14, 0, 0, 1, ribs);
    piece(0, () => at(-30, 0, 0.5, 0.95, skull));
  }
}

let last = { x: 0, y: 0, s: 0, walks: 0 };

const middle = ({ scene, next, k }: Frame) => {
  const [a, b] = [scene.bones!, next.bones ?? scene.bones!];
  return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) };
};

export const bonesArt: SoloArt = {
  ground() {
    lay("scree", "#8a7356");
    lay("ground", "#8a7356", undefined, 0.55);
    // The pit, with a rim of dug up soil.
    lay("ground", "#9a8261", floorEdge("bones", 1.16));
    shape(floorEdge("bones", 1.09), "#5c4934");
    lay("ground", "#745f45", floorEdge("bones", 1.03));
    shape(floorEdge("bones", 1.03), null, "#3d2f20", 5);
    const roll = dice(27);
    for (let i = 0; i < 150; i++) {
      const [a, far] = [roll() * TAU, Math.sqrt(roll())];
      rough(ARENA_MIDDLE.x + Math.cos(a) * 320 * far, ARENA_MIDDLE.y + Math.sin(a) * 200 * far, 2 + roll() * 3.5, 7, i, ["#5f4c36", "#8d775a", "#867054"][i % 3]);
    }
    for (const [x, y, turn] of [[-210, -110, 0.4], [180, 130, 2], [30, -150, 1], [-60, 140, 4]]) faint(0.55, () => stand("bones", ARENA_MIDDLE.x + x, ARENA_MIDDLE.y + y, { turn, look: 0 }));
    // Strings between stakes, as whoever digs here left them.
    for (const x of [-250, -110, 120, 245]) line([[ARENA_MIDDLE.x + x, GROUND.y], [ARENA_MIDDLE.x + x + 8, GROUND.y + GROUND.h]], "#e8dcc055", 1.5);
    for (const y of [-125, 122]) line([[GROUND.x, ARENA_MIDDLE.y + y], [GROUND.x + GROUND.w, ARENA_MIDDLE.y + y + 6]], "#e8dcc055", 1.5);
    for (const [x, y] of floorEdge("bones", 1.24, 38)) stand("boulder", x, y, { look: Math.floor(roll() * 3), turn: roll() * TAU, scale: 0.45 + roll() * 0.5 });
    for (const [type, x, y, turn] of [["tent", -430, -190, 0.4], ["crate", -400, 120, 0.3], ["barrels", 420, -150, 0], ["lantern", -345, -215, 0], ["lantern", 350, 215, 0], ["orePile", 440, 90, 1], ["ladder", 335, -130, 2.4]] as const) stand(type, ARENA_MIDDLE.x + x, ARENA_MIDDLE.y + y, { turn });
  },

  under({ scene, s }) {
    const { poison, thorns, rocks, white } = scene.bones!;
    for (const [i, p] of poison.entries()) {
      rough(p.x, p.y, 21, 10, i + 3, "#5b8f2e99", "#3d6620", 1.5);
      disc(p.x + Math.sin(s * 2 + i) * 7, p.y - 3, 3 + Math.sin(s * 5 + i), "#a5d65a");
    }
    for (const [i, p] of thorns.entries()) for (const a of [0, 2.1, 4.2]) at(p.x, p.y, a + i, 1, () => shape([[-3, -3], [13, 0], [-3, 3]], "#d6f1fd", "#33596d", 1.5));
    for (const [i, p] of rocks.entries()) {
      oval(p.x + 5, p.y + 7, 24, 20, 0, "#0005");
      rough(p.x, p.y, 23, 10, i + 5, "#8d8172", "#3b342a", 3);
      rough(p.x - 5, p.y - 6, 12, 8, i + 8, "#a59a88");
    }
    if (white) {
      c.fillStyle = "#eaf4fa";
      faint(0.72, () => c.fillRect(GROUND.x, GROUND.y, GROUND.w, GROUND.h));
    }
  },

  figure(frame) {
    const { scene, time, s, faces } = frame;
    const { skeleton, kinds, stage, since, bones, white, dazed, leaps, head } = scene.bones!;
    const { x, y } = middle(frame);
    const speed = Math.hypot(x - last.x, y - last.y) / Math.max(0.001, s - last.s);
    last = { x, y, s, walks: mix(last.walks, s === last.s ? last.walks : clamp(speed / 90, 0.12, 1.6), 0.15) };
    if (stage === 3) {
      glow(x, y, 100, `${GREEN}77`);
      return at(x, y, faces, 1.15, () => {
        c.translate(-100, 0);
        HEADS[kinds[0]]!();
      });
    }
    const gone = stage === 1 ? clamp((time - since) / APART_MS) : 0;
    at(x, y, faces, SKELETON_SCALE, () => oval(4, 10, 104, 46, 0, "#0005"));
    if (white) return;
    if (stage === 1) glow(x, y, 150, `${GREEN}66`);
    const wrong = stage === 2 || gone > 0.5;
    const whole = stage === 1 && gone > 0.5 ? bones.map(() => true) : bones.map((b) => b !== null);
    at(x, y, faces + (stage === 1 ? Math.sin(s * 30) * 0.04 : 0), SKELETON_SCALE * (leaps ? 1.18 : 1), () => {
      if (leaps) c.translate(-6, -10);
      drawSkeleton(kinds, skeleton, wrong, whole, stage === 1 ? Math.sin(ease(gone) * Math.PI) : 0, last.walks, s, !head);
    });
    if (head) at(head.x, head.y, s * 3, SKELETON_SCALE * 1.05, () => {
      c.translate(-94, 0);
      HEADS[kinds[0]]!();
    });
    if (dazed) for (let i = 0; i < 3; i++) disc(x + Math.cos(s * 4 + i * 2.1) * 30, y - 40 + Math.sin(s * 4 + i * 2.1) * 10, 3.5, "#fff59d", "#8a6a1a", 1);
  },

  body(ball, { scene, s, faces }) {
    const { loose, bones, stage, white } = scene.bones!;
    const kind = loose[ball.id];
    if (kind === "crown" && stage !== 3) {
      glow(ball.x, ball.y, 34, "#80d8ff88");
      return at(ball.x, ball.y, faces + Math.sin(s * 3) * 0.2, 0.55, () => {
        c.translate(-98, 0);
        HEADS.crown!();
      });
    }
    if (kind) return at(ball.x, ball.y, s * 3 + ball.x * 0.02, 0.8, () => limb([[-18, 0], [18, 0]], 8, BONES[kind].element));
    if (!bones.includes(ball.id) || stage === 1 || white) return;
    if (stage !== 3) {
      disc(ball.x, ball.y, 7, ELEMENT_COLORS[ball.element as Element], "#fff", 2);
    }
    drawHealth(ball);
  },

  over(frame) {
    const { scene, time } = frame;
    // A rock on its way: it falls where its shadow is.
    for (const mark of scene.marks) {
      if (mark.look !== "rock") continue;
      const k = clamp((time - mark.from) / (mark.at - mark.from));
      const from = middle(frame);
      const [x, y] = [mix(from.x, mark.x, k), mix(from.y, mark.y, k)];
      const high = Math.sin(k * Math.PI) * 90;
      oval(x, y, 18, 14, 0, "#0005");
      at(x, y - high, k * 7, 1 + high / 160, () => rough(0, 0, 22, 10, 5, "#8d8172", "#3b342a", 3));
    }
  },

  bolt(bolt, x, y, { s }) {
    if (bolt.look.startsWith("bone ")) return at(x, y, s * 20, 0.8, () => limb([[-18, 0], [18, 0]], 8, BONES[bolt.look.slice(5) as BoneKind].element));
    at(x, y, bolt.a, 1, () => {
      if (bolt.look === "feather") {
        shape([[-14, 0], [-4, -5], [15, 0], [-4, 5]], "#f3fafd", "#33596d", 1.8);
        line([[-12, 0], [12, 0]], "#33596d", 1);
      } else shape([[-13, -4.5], [14, 0], [-13, 4.5]], bolt.look === "thorn" ? "#9fd4ee" : "#e9faff", "#33596d", 1.8);
    });
  },

  // A splinter of bone, in the green light that holds it all together.
  sting(id, s) {
    glow(0, 0, 14, `${GREEN}77`);
    at(0, 0, Math.sin(s * 9 + id) * 0.25, 1, () => shape([[-9, -2.6], [9, 0], [-9, 2.6], [-6, 0]], "#efe5cd", INK, 1.6));
  },

  landed(mark, u) {
    const alpha = 1 - u;
    if (mark.look === "stomp" && mark.shape === "disc") faint(alpha, () => {
      disc(mark.x, mark.y, mark.r * ease(u + 0.3), "#d7c29a55");
      arc(mark.x, mark.y, mark.r * ease(u + 0.3), 0, TAU, "#fff3d6", 6);
    });
    else if (mark.look === "worm") {
      for (let i = 5; i >= 0; i--) disc(mark.x + Math.sin(i) * 5, mark.y - i * 8 * Math.sin(u * Math.PI), 13 - i * 1.5, i % 2 ? SOIL.nature : "#b7c98d", INK, 2);
      burst(mark.x, mark.y, u, ["#6b563d", "#8d775a"], 12, 70);
    } else if (mark.shape === "fan") faint(alpha, () => {
      for (const r of [0.62, 0.8, 0.96]) arc(mark.x, mark.y, mark.r * r, mark.a - mark.half + u * 0.3, mark.a + mark.half * mix(-0.4, 1, ease(u * 2)), "#fffbe8", 5 * r);
    });
    else if (mark.look === "decree") burst(mark.x, mark.y, u, ["#d9ecf5", "#9fd4ee", "#ffffff"], 14, 90);
    else if (mark.shape === "disc") burst(mark.x, mark.y, u, ["#8d775a", "#5f4c36", "#b9a684"], 14, 80);
  },
};

function drawHealth(ball: BallState): void {
  if (ball.health >= ball.maxHealth) return;
  const w = 38;
  c.fillStyle = "#000a";
  c.fillRect(ball.x - w / 2 - 1, ball.y + 11, w + 2, 7);
  c.fillStyle = "#d32f2f";
  c.fillRect(ball.x - w / 2, ball.y + 12, w, 5);
  c.fillStyle = "#43a047";
  c.fillRect(ball.x - w / 2, ball.y + 12, (w * ball.health) / ball.maxHealth, 5);
}
