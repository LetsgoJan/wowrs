import { ARENA_MIDDLE, BREAKER_LOW, BREAKER_SPEED, tideLevel, waterline, type BallState, type HermitHouse } from "@prymoris/shared";
import { GROUND, SKETCH, floorEdge, lay, stand, type SoloArt } from "./art";
import { TAU, arc, at, burst, c, dice, disc, faint, glow, line, mix, oval, rough, shape } from "./brush";

/** The Tide Hermit and its beach (see Solo bosses in docs/DESIGN.md). */

const SHELL_COLOR = "#e8734a";
const DARK = "#3b1710";
const SPLASH = ["#e1f5fe", "#81d4fa", "#ffffff"];
const SAND_BITS = ["#d8c08c", "#b99c63", "#c7ab72"];

/** The houses, seen from above, with their front to the right. */
const HOUSES: Record<HermitHouse, () => void> = {
  hull: () => {
    shape([[66, 0], [44, -30], [0, -43], [-46, -36], [-58, -20], [-58, 20], [-46, 36], [0, 43], [44, 30]], "#7a5230", "#2c1a0c", 3);
    for (const y of [-26, -13, 13, 26]) line([[-54, y * 0.95], [0, y * 1.1], [46, y * 0.75]], "#5b3a1f", 2.4);
    line([[-58, 0], [66, 0]], "#a87a4c", 6);
    line([[-30, -40], [-22, 38]], "#5b3a1f", 3);
    for (const [x, y] of [[-34, 20], [10, -24], [24, 16]]) disc(x, y, 5, "#e9e2cf", "#2c1a0c", 1.4);
    line([[-12, 30], [2, 14], [18, 28], [30, 12]], "#5d8a4a", 5);
  },
  cannon: () => {
    oval(-14, 0, 38, 36, 0, "#6b4526", "#2c1a0c", 3);
    for (const k of [-1, 1]) for (const x of [-22, 10]) disc(x, k * 34, 11, "#4c3019", "#2c1a0c", 2.5);
    shape([[-46, -20], [62, -13], [62, 13], [-46, 20]], "#3d4248", "#121417", 3);
    line([[-40, -9], [58, -5]], "#6c747d", 4);
    for (const x of [-26, 8, 42]) line([[x, -18], [x, 18]], "#23262a", 5);
    disc(-48, 0, 12, "#3d4248", "#121417", 3);
    oval(63, 0, 6, 13, 0, "#0b0c0e", "#121417", 3);
  },
  conch: () => {
    shape([[-64, 0], [-40, -22], [-8, -40], [30, -42], [56, -22], [60, 6], [44, 34], [8, 42], [-30, 26]], "#efc9a6", "#6b3a26", 3);
    for (let i = 0; i < 6; i++) line([[-50 + i * 17, -14 - i * 5], [-46 + i * 17, 2], [-50 + i * 17, 14 + i * 5]], "#c98c6a", 3.4);
    oval(42, 2, 15, 25, 0.1, "#c65f5a", "#6b3a26", 2.6);
    oval(44, 2, 8, 17, 0.1, "#7c2f35");
    for (let i = 0; i < 4; i++) shape([[-8 + i * 16, -39], [i * 16, -54], [8 + i * 16, -40]], "#f7dcc0", "#6b3a26", 2.2);
  },
  whale: () => {
    shape([[96, -7], [96, 7], [28, 34], [-30, 58], [-70, 46], [-84, 0], [-70, -46], [-30, -58], [28, -34]], "#e8e0cc", "#5d5440", 3.5);
    line([[92, 0], [10, 0]], "#b9ae92", 4);
    for (const k of [-1, 1]) {
      oval(-26, k * 34, 17, 12, k * 0.4, "#3b3526");
      disc(-24, k * 34, 5, "#5bd0ff");
      line([[84, k * 6], [20, k * 22], [-20, k * 20]], "#c9bfa5", 4);
    }
    oval(-52, 0, 13, 20, 0, "#d3c9b0", "#5d5440", 2);
  },
};
/** How the empty houses lie on the beach. */
const LIES: Record<HermitHouse, number> = { hull: 0.3, cannon: 2.6, conch: 0.5, whale: 0.4 };

function drawCrab(x: number, y: number, faces: number, walks: number, s: number, house: HermitHouse | null, guards: boolean): void {
  at(x, y, faces, 1, () => {
    oval(2, 9, 54, 40, 0, "#0005");
    for (const k of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const m = Math.sin(s * 13 + i * 2 + k) * 6 * walks;
        const leg = [[8 - i * 11, k * 14], [16 - i * 20 + m, k * 42], [22 - i * 26 + m, k * 60]] as const;
        line(leg, DARK, 9);
        line(leg, SHELL_COLOR, 5);
      }
    }
    if (!house) for (let i = 0; i < 5; i++) disc(-8 - i * 11, Math.sin(i * 0.8 + s * 5) * i * 1.8, 18 - i * 2.6, i % 2 ? "#ffd2b8" : "#ffc2a2", DARK, 2);
    // The claws: together before it while it guards, otherwise wide.
    for (const [k, size] of [[-1, 1.35], [1, 0.95]] as const) {
      const wide = guards ? 20 : 34;
      at(guards ? 42 : 30, k * wide, k * ((guards ? -0.35 : 0.45) + Math.sin(s * 4 + k) * 0.1), size, () => {
        line([[-16, -k * 14], [0, 0]], DARK, 10);
        oval(10, 0, 18, 13, 0, SHELL_COLOR, DARK, 2.4);
        shape([[20, -9], [40, -6], [28, 1]], SHELL_COLOR, DARK, 2.4);
        shape([[20, 9], [40, 7], [28, 2]], SHELL_COLOR, DARK, 2.4);
      });
    }
    oval(18, 0, 22, 24, 0, SHELL_COLOR, DARK, 2.6);
    oval(14, -5, 12, 12, 0, "#ffffff30");
    for (const k of [-1, 1]) {
      line([[32, k * 7], [44, k * 10]], DARK, 4);
      disc(46, k * 10, 5.4, "#fff", DARK, 2);
      disc(48, k * 10, 2.4, "#111");
    }
    if (house) at(-16, 0, 0, house === "whale" ? 1.05 : 1, HOUSES[house]);
  });
}

/** The edge of the sea, this far below (or above) the waterline. */
function shore(level: number, offset: number, s: number): [number, number][] {
  const right = GROUND.x + GROUND.w;
  const points: [number, number][] = [];
  for (let x = GROUND.x; x <= right; x += 24) points.push([x, waterline(x, level) + offset + Math.sin(x * 0.031 + s) * 5]);
  points.push([right, GROUND.y + GROUND.h], [GROUND.x, GROUND.y + GROUND.h]);
  return points;
}

const moved = new Map<string, { x: number; y: number }>();

export const hermitArt: SoloArt = {
  ground() {
    lay("sand", "#d8c08c");
    const roll = dice(8);
    for (let i = 0; i < 60; i++) disc(GROUND.x + roll() * GROUND.w, GROUND.y + roll() * GROUND.h, 2 + roll() * 2.5, ["#f6eedb", "#a88f60", "#e7d7b4"][i % 3]);
    // Dunes with grass and palms behind the beach, and rocks along its edge: there the arena ends.
    for (const [x, y] of floorEdge("hermit", 1.3, 46)) {
      if (y > ARENA_MIDDLE.y + 90) continue;
      rough(x, y - 26, 62 + roll() * 26, 13, x * 3 + y, "#b9a16422", null, 0, 1.4, 0.8);
      for (let i = 0; i < 12; i++) {
        const [a, b] = [x - 50 + roll() * 100, y - 60 + roll() * 60];
        line([[a, b + 13], [a + 6 * (roll() - 0.3), b]], roll() < 0.5 ? "#8c9a57" : "#7a8a4d", 2.2);
      }
    }
    for (const [x, y, look, turn] of [[-455, -170, 0, 0], [-478, 40, 1, 1.2], [455, -150, 1, 2], [470, 60, 0, 3.4], [-250, -330, 1, 0.6], [180, -335, 0, 4]]) stand("palm", ARENA_MIDDLE.x + x, ARENA_MIDDLE.y + y, { look, turn, scale: 1.25 });
    for (const [x, y] of floorEdge("hermit", 1.09, 48)) stand("boulder", x, y, { look: 3, turn: roll() * TAU, scale: 0.62 + roll() * 0.4 });
    for (const [x, y] of [[-210, -120], [250, -40], [40, 60]]) stand("shells", ARENA_MIDDLE.x + x, ARENA_MIDDLE.y + y, { look: 0, turn: x });
  },

  under({ scene, time, s }) {
    const tide = scene.hermit!.tide;
    const level = tideLevel(tide, time);
    shape(shore(level, -12, s * 0.9), "#b99f6b");
    shape(shore(level, 0, s * 1.2), "#ffffffdd");
    shape(shore(level, 7, s * 1.2), "#4f9cc0cc");
    shape(shore(level, 60, s * 0.8), "#3a83ad99");
    shape(shore(level, 130, s * 0.6), "#2b6d9899");
    for (let i = 0; i < 26; i++) {
      const x = GROUND.x + ((i * 83 + s * 14) % GROUND.w);
      const y = waterline(x, level) + 46 + ((i * 47) % 260);
      line([[x, y], [x + 12, y - 4], [x + 26, y]], "#cfe9f3aa", 2);
    }
  },

  body(ball, { scene, s, faces, balls }) {
    const { wears, empty, under, guards } = scene.hermit!;
    const kind = empty[ball.id];
    if (kind) return drawEmpty(ball, kind);
    if (ball.name === "Empty House") return; // the crab wears it
    const before = moved.get(ball.id);
    const walks = before && Math.hypot(ball.x - before.x, ball.y - before.y) > 0.4 ? 1 : 0.15;
    moved.set(ball.id, { x: ball.x, y: ball.y });
    if (under) {
      for (let i = 0; i < 6; i++) rough(ball.x + Math.cos(i * 2.4 + Math.floor(s * 8)) * 14, ball.y + Math.sin(i * 2.4 + Math.floor(s * 8)) * 11, 22 - i * 2.4, 9, i + 3, i % 2 ? "#c7ab72" : "#b99c63", "#8f7747", 1.5);
      return;
    }
    drawCrab(ball.x, ball.y, faces, walks, s, wears, guards === true);
    const house = wears && balls.find((b) => b.name === "Empty House" && !empty[b.id]);
    if (!house || scene.hermit!.stuck !== true) return;
    for (let i = 0; i < 3; i++) disc(ball.x + Math.cos(s * 4 + i * 2.1) * 26, ball.y - 34 + Math.sin(s * 4 + i * 2.1) * 9, 3.5, "#fff");
  },

  over({ scene, time, s }) {
    // Waves that run up the beach, with a low part.
    for (const wave of scene.hermit!.waves) {
      const y = SKETCH.y + 480 - ((time - wave.from) * BREAKER_SPEED) / 1000;
      if (y > SKETCH.y + 480) continue;
      const wall = (from: number, to: number) => {
        if (to <= from) return;
        const crest: [number, number][] = [];
        for (let x = from; x <= to; x += 12) crest.push([x, y + Math.sin(x * 0.05 + s * 6) * 5]);
        const back = [...crest].reverse().map(([x, top]) => [x, top + 46] as [number, number]);
        shape([...crest, ...back], "#2f7fb0aa");
        line(crest, "#ffffffee", 7);
        line(crest.map(([x, top]) => [x, top + 13] as const), "#bfe6f7aa", 4);
      };
      wall(ARENA_MIDDLE.x - 372, wave.low - BREAKER_LOW);
      wall(wave.low + BREAKER_LOW, ARENA_MIDDLE.x + 372);
      line([[wave.low - BREAKER_LOW, y + 20], [wave.low + BREAKER_LOW, y + 20]], "#ffffff55", 3);
    }
  },

  bolt(bolt, x, y) {
    disc(x + 5, y + 8, bolt.r, "#0004");
    disc(x, y, bolt.r, "#2a2d31", "#000", 2);
    disc(x - bolt.r * 0.3, y - bolt.r * 0.3, bolt.r * 0.28, "#ffffff66");
  },

  ring(ring, r) {
    const gap = ring.gaps[0];
    for (const [w, color] of [[14, "#e1f5fe66"], [6, "#ffffffdd"]] as const) arc(ring.x, ring.y, r, gap + ring.half, gap + TAU - ring.half, color, w);
  },

  // A bubble of brine.
  sting(id, s) {
    for (let i = 1; i < 4; i++) disc(-i * 7, Math.sin(s * 9 + id + i) * 3, 3.4 - i * 0.7, "#d6f1fb88");
    disc(0, 0, 5.5 + Math.sin(s * 11 + id) * 0.5, "#8fd3efcc", "#1f6a8c", 1.6);
    disc(1.6, -1.8, 1.6, "#ffffff");
  },

  landed(mark, u) {
    if (mark.shape === "lane") return;
    if (mark.look === "spout") {
      if (mark.shape === "disc") disc(mark.x, mark.y, mark.r * mix(0.8, 1, u), `rgba(179, 229, 252, ${0.8 * (1 - u)})`);
      burst(mark.x, mark.y, u, SPLASH, 12, 70);
    } else if (mark.look === "powder") {
      glow(mark.x, mark.y, 130 * (1 - u * 0.4), "#ffb74dff");
      burst(mark.x, mark.y, u, ["#ff8a24", "#5a5148", "#ffd05a"], 18, 130);
    } else burst(mark.x, mark.y, u, SAND_BITS, 16, mark.shape === "disc" ? mark.r * 1.2 : 100);
  },
};

function drawEmpty(ball: BallState, kind: HermitHouse): void {
  at(ball.x, ball.y, LIES[kind], 0.95, () => {
    oval(6, 9, 58, 48, 0, "#0005");
    HOUSES[kind]();
  });
  if (ball.health >= ball.maxHealth) return;
  const w = 60;
  faint(0.9, () => {
    c.fillStyle = "#d32f2f";
    c.fillRect(ball.x - w / 2, ball.y + 54, w, 5);
    c.fillStyle = "#43a047";
    c.fillRect(ball.x - w / 2, ball.y + 54, (w * ball.health) / ball.maxHealth, 5);
  });
}
