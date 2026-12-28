import { ARENA_MIDDLE, CROSS_BONUS, POST_RADIUS, WIRE_POSTS, crossBonus, gapAt, wireLength, type BallState, type Wire, type WireBody } from "@prymoris/shared";
import { GROUND, floorEdge, lay, stand, type Frame, type SoloArt } from "./art";
import { TAU, arc, at, burst, c, clamp, dice, disc, faint, glow, jag, line, mix, oval, rough, shape, type Points } from "./brush";

/** The Living Wire on its rock in the thunderstorm (see Solo bosses in docs/DESIGN.md). */

const LIGHT = "#fff59d";
const FIRE = "#ffab91";
const BROWN = "#3e2723";

/** A ball of lightning with a face. */
function spark(x: number, y: number, size: number, s: number, calm: boolean): void {
  glow(x, y, 85 * size, "#fff59d99");
  at(x, y, 0, size, () => {
    const roll = dice(Math.floor(s * 18) + 3);
    const points: Points = Array.from({ length: 18 }, (_, i) => {
      const r = i % 2 ? 19 : 34 + roll() * (calm ? 6 : 24);
      return [Math.cos((i / 18) * TAU) * r, Math.sin((i / 18) * TAU) * r] as const;
    });
    shape(points, "#ffee58", "#f57f17", 3);
    disc(0, 0, 18, "#fffde7");
    for (const k of [-1, 1]) oval(k * 8, -1, 3.4, calm ? 1.6 : 5.5, 0, BROWN);
    oval(0, 9, 4, calm ? 2 : 3, 0, BROWN);
  });
}

const BODIES: Record<WireBody, (x: number, y: number, s: number, frame: Frame) => void> = {
  ball: (x, y, s, { scene }) => {
    const dark = scene.wire!.wires.length === 0;
    spark(x, y, dark ? 0.62 : 0.95, s, dark);
  },
  spear: (x, y, s, { scene }) => {
    const { a, stuck } = scene.wire!.spear ?? { a: 0, stuck: false };
    glow(x, y, 80, "#fff59d99");
    at(x + (stuck ? Math.sin(s * 40) * 1.5 : 0), y, a, 1, () => {
      shape([[58, 0], [16, -15], [22, -5], [-34, -20], [-14, -3], [-56, 0], [-14, 5], [-30, 20], [22, 7], [16, 15]], "#ffee58", "#f57f17", 3);
      disc(12, 0, 11, "#fffde7");
      for (const k of [-1, 1]) oval(16, k * 4.5, 3, 2, 0, BROWN);
      // Its point is in the rock.
      if (stuck) rough(54, 0, 17, 9, 4, "#5d6877", "#262c35", 3);
    });
    if (stuck) for (let i = 0; i < 3; i++) disc(x + Math.cos(s * 4 + i * 2.1) * 26, y - 32 + Math.sin(s * 4 + i * 2.1) * 9, 3.5, "#fff");
  },
  plasma: (x, y, s) => {
    glow(x, y, 120, "#ff704388");
    spark(x, y, 1.02, s, false);
    for (let i = 0; i < 3; i++) oval(x, y, 48, 17, s * 4 + i * 2.1, null, "#ff8a65", 4);
  },
};

const post = (i: number) => [WIRE_POSTS[i].x, WIRE_POSTS[i].y] as const;
function cable([from, to]: Wire): void {
  line([post(from), post(to)], "#1b2029", 5);
  line([post(from), post(to)], "#b06a3a", 2.4);
}
/** Lightning runs through the whole wire but for its gap. */
function power(wire: Wire, i: number, { scene, time, s }: Frame): void {
  const { gaps } = scene.wire!;
  const far = gaps.far + ((time - gaps.at) * gaps.speed) / 1000;
  const u = gapAt(wire, i, far);
  const half = gaps.width / 2 / wireLength(wire);
  const [a, b] = [post(wire[0]), post(wire[1])];
  const on = (k: number) => [mix(a[0], b[0], k), mix(a[1], b[1], k)] as const;
  if (u - half > 0.02) jag(a, on(u - half), s + i, 3.4);
  if (u + half < 0.98) jag(on(u + half), b, s + i + 9, 3.4);
  for (const k of [u - half, u + half]) if (k > 0.02 && k < 0.98) disc(...on(k), 4, "#8fd3ff", "#14181d", 1.5);
}

const bodyOf = (frame: Frame, kind: WireBody): BallState | undefined => frame.balls.find((b) => frame.scene.wire!.bodies[b.id] === kind);

export const wireArt: SoloArt = {
  ground() {
    lay("rock", "#4d5765");
    const roll = dice(61);
    for (let i = 0; i < 70; i++) rough(GROUND.x + roll() * GROUND.w, GROUND.y + roll() * GROUND.h, 24 + roll() * 56, 9, i + 2, ["#56606f77", "#454e5b77", "#5d687777"][i % 3]);
    lay("scree", "#5a6473", floorEdge("wire", 1.03), 0.75);
    for (let i = 0; i < 34; i++) {
      const [x, y] = [ARENA_MIDDLE.x - 350 + roll() * 700, ARENA_MIDDLE.y - 230 + roll() * 460];
      line([[x, y], [x + 20 + roll() * 20, y + 8], [x + 44 + roll() * 20, y - 4]], "#39414caa", 2.4);
    }
    // Where lightning struck before.
    for (let i = 0; i < 9; i++) {
      const [x, y] = [ARENA_MIDDLE.x - 300 + roll() * 600, ARENA_MIDDLE.y - 190 + roll() * 380];
      for (let k = 0; k < 6; k++) line([[x, y], [x + Math.cos(k + i) * 16, y + Math.sin(k + i) * 16], [x + Math.cos(k + i + 0.4) * 30, y + Math.sin(k + i + 0.4) * 30]], "#2a303977", 3 - k * 0.3);
    }
    shape(floorEdge("wire", 1.03), null, "#2b313b", 5);
    for (const [x, y] of floorEdge("wire", 1.12, 44)) stand("boulder", x, y, { look: Math.floor(roll() * 3), turn: roll() * TAU, scale: 0.6 + roll() * 0.6 });
    // Night, and the drop all around.
    c.fillStyle = "rgba(12, 18, 40, 0.3)";
    c.fillRect(GROUND.x, GROUND.y, GROUND.w, GROUND.h);
  },

  under(frame) {
    const { wires, laid, building, asleep, open, bonus, short } = frame.scene.wire!;
    const { s, me, time } = frame;
    // The largest open place: this is what the web is judged by.
    if (open && (building || asleep)) {
      c.save();
      c.setLineDash([9, 9]);
      disc(open.x, open.y, open.r, bonus > 0 ? "#fff59d14" : "#ffffff0c", "#fff59d99", 2);
      c.restore();
    }
    for (const wire of [...wires, ...laid]) cable(wire);
    wires.forEach((wire, i) => power(wire, i, frame));
    if (building && building.from !== null && building.left > 0 && me) {
      c.save();
      c.setLineDash([8, 7]);
      line([post(building.from), [me.x, me.y]], LIGHT, 2);
      c.restore();
    }
    if (!short) return;
    const parts = (["ball", "spear", "plasma"] as const).flatMap((kind) => bodyOf(frame, kind) ?? []);
    parts.forEach((a, i) => {
      const b = parts[(i + 1) % parts.length];
      if (time < short.at) {
        c.save();
        c.setLineDash([12, 8]);
        line([[a.x, a.y], [b.x, b.y]], "#ff5252", 4);
        c.restore();
      } else jag([a.x, a.y], [b.x, b.y], s + i, 5, FIRE);
    });
  },

  body(ball, frame) {
    const { scene, s } = frame;
    const { bodies, angry, building, wires, laid } = scene.wire!;
    const kind = bodies[ball.id];
    if (kind) {
      if (angry.includes(ball.id)) {
        glow(ball.x, ball.y, 95 + Math.sin(s * 12) * 12, "#ff174499");
        arc(ball.x, ball.y, 48 + Math.sin(s * 12) * 3, 0, TAU, "#ff5252", 3);
      }
      return BODIES[kind](ball.x, ball.y, s, frame);
    }
    const i = WIRE_POSTS.findIndex((p) => Math.hypot(p.x - ball.x, p.y - ball.y) < 3);
    const live = wires.some((w) => w.includes(i));
    oval(ball.x + 4, ball.y + 7, POST_RADIUS + 3, POST_RADIUS - 1, 0, "#0006");
    disc(ball.x, ball.y, POST_RADIUS, "#8a4f2b", "#2c170b", 3);
    disc(ball.x, ball.y, 13, live ? "#ffe45c" : laid.some((w) => w.includes(i)) ? "#b9a24a" : "#454e5b", "#2c170b", 2);
    if (live) {
      disc(ball.x, ball.y, POST_RADIUS, null, LIGHT, 3);
      disc(ball.x - 3, ball.y - 4, 4, "#fff9");
    }
    if (!building || building.left === 0) return;
    // Which posts can be hit now, and which one holds the end of the wire.
    if (building.from === i) disc(ball.x, ball.y, 27, null, LIGHT, 4);
    else faint(0.5 + Math.sin(s * 6) * 0.3, () => disc(ball.x, ball.y, 27, null, "#ffffff", 2));
  },

  over(frame) {
    const { scene, next, k, s, time } = frame;
    for (const orb of scene.wire!.orbs) {
      const to = next.wire?.orbs.find((o) => o.id === orb.id) ?? orb;
      const [x, y] = [mix(orb.x, to.x, k), mix(orb.y, to.y, k)];
      glow(x, y, 34, "#cfd8dcee");
      disc(x, y, 12 + Math.sin(s * 14 + orb.id) * 1.2, "#eceff1", "#607d8b", 3);
      for (let i = 0; i < 3; i++) arc(x, y, 16, s * 6 + i * 2.1, s * 6 + i * 2.1 + 0.8, "#ffffffcc", 2);
    }
    // Rain, over everything.
    c.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = ARENA_MIDDLE.x - 480 + ((i * 97 + s * 160) % 960);
      const y = ARENA_MIDDLE.y - 320 + ((i * 53 + s * 620) % 640);
      c.moveTo(x, y);
      c.lineTo(x + 5, y + 17);
    }
    c.lineWidth = 1.3;
    c.strokeStyle = "#cfe0ff44";
    c.stroke();
    // Far away it lightens now and then.
    const flash = Math.max(0, 1 - (time % 7300) / 160) * 0.13;
    if (flash > 0) faint(flash, () => {
      c.fillStyle = "#e3ecff";
      c.fillRect(GROUND.x, GROUND.y, GROUND.w, GROUND.h);
    });
  },

  bolt() {},

  // A spark.
  sting(id, s) {
    glow(0, 0, 15, "#fff59dcc");
    jag([-20, 0], [0, 0], s + id, 2, LIGHT);
    disc(0, 0, 3.6, "#ffffff", "#c9a227", 1.4);
  },

  landed(mark, u, frame) {
    if (mark.shape !== "disc") return;
    const from = bodyOf(frame, mark.look === "strike" ? "ball" : "plasma");
    const color = mark.look === "strike" ? LIGHT : FIRE;
    if (from && mark.look !== "flare" && u < 0.7) jag([from.x, from.y], [mark.x, mark.y], frame.s, 6 * (1 - u), color);
    glow(mark.x, mark.y, mark.r * 1.8 * (1 - u * 0.5), mark.look === "strike" ? "#fff59dcc" : "#ff7043cc");
    if (mark.look === "flare") arc(mark.x, mark.y, mark.r * clamp(u * 2.4), 0, TAU, "#ffccbc", 7 * (1 - u));
    burst(mark.x, mark.y, u, ["#5d6877", "#3a424d", color], 9, mark.r * 1.4);
  },

  note({ scene, time }) {
    const { building, asleep, bonus } = scene.wire!;
    if (asleep && !building) return `It sleeps. ${asleep} ${asleep === 1 ? "hit wakes" : "hits wake"} it. Your web: +${bonus}%`;
    if (!building) return bonus > 0 ? `Your web: +${bonus}% damage` : null;
    const seconds = building.until === undefined ? "" : ` (${Math.max(0, Math.ceil((building.until - time) / 1000))} s)`;
    const what = building.from === null ? "Hit a post to begin a wire" : `Hit the next post: ${building.left} ${building.left === 1 ? "wire" : "wires"} left`;
    return `${what}${seconds}. Your web: +${bonus}%`;
  },

  shot({ x, y, from }, { scene }) {
    const charge = crossBonus(scene.wire!.wires, from, { x, y }) / CROSS_BONUS;
    if (charge > 0) glow(x, y, 12 + charge * 8, "#fff59dee");
  },
};
