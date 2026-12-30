import { ARENA_MIDDLE, WIRE_POSTS, gapWidth, type BallState, type BossScene, type Mark, type Wire, type WireBody } from "@prymoris/shared";
import { SoloPicture } from "../../../packages/client/src/solo/soloView";
import { fadeAfter, glow, ramp, type Ctx, type Point } from "../shorts/draw";
import { drawChange, drawFighter, drawLoss, drawShots, flying, onPath, shotAt, shotThatHits, splash, type Look, type Path, type Shot } from "../shorts/fighters";
import { AT, BOSS_WEAKNESSES } from "./timing";

/** The last part of The Living Wire, with its three bodies at once, drawn by the game and moved by a script. */

const { x: X, y: Y } = ARENA_MIDDLE;
const path = (points: Path): Path => points.map(([t, x, y]) => [t, X + x, Y + y]);

const YOU = path([[27.9, -30, 118], [28.7, 45, 104], [29.4, -40, 112], [30.1, 20, 116], [30.6, 40, 110], [31.05, 18, 46], [31.5, 14, 48], [32.1, -20, 60]]);
const BODIES: Record<WireBody, Path> = {
  ball: path([[27.9, -96, -96], [29, -70, -76], [30, -104, -60], [31, -84, -92], [32.1, -110, -70]]),
  spear: path([[27.9, 120, -120], [28.6, 104, -10], [29.3, 96, -104], [30.2, 112, -84], [30.8, 104, -88], [31.4, 92, 6], [32.1, 118, -90]]),
  plasma: path([[27.9, 6, -16], [30, -4, -26], [31.05, 6, -18], [31.3, 4, -28], [32.1, 0, -24]]),
};
const WIRES: readonly Wire[] = [[0, 9], [9, 6], [6, 8], [8, 2], [2, 5], [5, 7], [7, 1], [1, 3], [3, 0]];

const [ON_BALL, ON_SPEAR, ON_PLASMA] = BOSS_WEAKNESSES;
/** What you fight with, from when on. */
const LOOKS: readonly (Look & { at: number })[] = [{ at: 27.9, ...ON_BALL }, { at: 29.95, ...ON_SPEAR }, { at: 30.85, ...ON_PLASMA }];
/** The attack at level 99, on what each of them is weak to. */
const DAMAGE = (9 + 99) * 1.95;
const hits: { body: WireBody; at: number; amount: number; look: Look }[] = [
  ...[28.35, 28.6, 28.85, 29.1, 29.35, 29.6, 29.85].map((at) => ({ body: "ball" as const, at, amount: DAMAGE / 4, look: ON_BALL })),
  { body: "spear", at: 30.55, amount: DAMAGE, look: ON_SPEAR },
  { body: "spear", at: 30.85, amount: DAMAGE, look: ON_SPEAR },
  { body: "plasma", at: 31.12, amount: DAMAGE, look: ON_PLASMA },
  { body: "plasma", at: 31.6, amount: DAMAGE, look: ON_PLASMA },
];
const shots: Shot[] = hits.flatMap(({ body, at, look }) => (look.style === "melee" ? [] : [shotThatHits(look.style, look.element, YOU, BODIES[body], at)]));
shots.push(shotAt("ranged", "earth", YOU, { x: X - 100, y: Y - 40 }, 27.95));
const swings = hits.filter((h) => h.look.style === "melee").map((h) => ({ at: h.at - 0.06, element: h.look.element, range: 66 }));

/** What is about to be hit, just beside you. */
const MARKS: readonly Mark[] = ([[-34, 108, 27.95, 28.75, "strike"], [50, 96, 28.6, 29.35, "strike"], [-44, 104, 29.3, 30.1, "strike"], [30, 128, 30, 30.85, "arc"], [-60, 60, 30.6, 31.4, "strike"]] as const).map(
  ([x, y, from, at, look], id) => ({ id, shape: "disc", x: X + x, y: Y + y, r: 34, from: from * 1000, at: at * 1000, look }),
);
const ORBS: readonly Path[] = [
  path([[27.9, -150, 20], [29.4, 30, 60], [30.9, 150, -20], [32.1, 40, -120]]),
  path([[27.9, 150, 60], [29.7, -20, -60], [31.2, -140, 70], [32.1, -60, 130]]),
];

const ball = (id: string, { x, y }: Point): BallState => ({ id, x, y, radius: 20, isNpc: true }) as BallState;

export function drawWireFight(ctx: Ctx, w: number, h: number, ms: number): void {
  const t = ms / 1000;
  if (t < AT.boss || t >= AT.end) return;
  const you = onPath(YOU, t);
  const at = (body: WireBody) => onPath(BODIES[body], t);
  const spear = at("spear");
  const ahead = onPath(BODIES.spear, t + 0.05);
  const moves = Math.hypot(ahead.x - spear.x, ahead.y - spear.y) > 1.5;
  const scene = {
    boss: "wire", bolts: [], rings: [],
    marks: MARKS.filter((m) => m.from <= ms && ms < m.at),
    stings: [0, 1].map((id) => {
      const place = { x: X + Math.sin(t * 2 + id * 3) * 110, y: Y + 20 + Math.cos(t * 2.6 + id * 2) * 60 };
      return { id, ...place, a: Math.atan2(you.y - place.y, you.x - place.x) };
    }),
    wire: {
      wires: WIRES, laid: [], bonus: 100, angry: [],
      gaps: { far: 0, at: 0, speed: 85, width: gapWidth(WIRES.length) },
      orbs: ORBS.map((orb, id) => ({ id, ...onPath(orb, t) })),
      bodies: { ball: "ball", spear: "spear", plasma: "plasma" },
      spear: { a: moves ? Math.atan2(ahead.y - spear.y, ahead.x - spear.x) : Math.atan2(you.y - spear.y, you.x - spear.x), stuck: false },
      // "At the same time": they are linked by fire.
      short: { at: AT.sameTime * 1000, until: AT.end * 1000 },
    },
  } as unknown as BossScene;
  if (t < AT.sameTime - 0.6) delete scene.wire!.short;
  const bodies = (["ball", "spear", "plasma"] as const).map((kind) => ball(kind, at(kind)));
  const picture = new SoloPicture({ scene, next: scene, k: 0, landed: MARKS.filter((m) => ms >= m.at && ms < m.at + 350) }, bodies, you, ms);

  const push = ramp(t, AT.boss, AT.end);
  const shake = Math.max(...hits.map((hit) => (hit.amount > 100 ? 0.8 : 0.15) * fadeAfter(t, hit.at, 0.3)), ...MARKS.map((m) => 0.6 * fadeAfter(t, m.at / 1000, 0.3))) ** 2;
  ctx.save();
  ctx.translate(w / 2 + Math.sin(t * 97) * 18 * shake, h / 2 + 40 + Math.cos(t * 83) * 18 * shake);
  const zoom = 2.9 + 0.35 * push;
  ctx.scale(zoom, zoom);
  ctx.translate(-X, -Y - 8);
  picture.under(ctx);
  WIRE_POSTS.forEach((post, i) => picture.body(ctx, ball(`post${i}`, post)));
  for (const body of bodies) picture.body(ctx, body);

  const look = LOOKS.findLast((l) => l.at <= t)!;
  const aim = look === LOOKS[0] ? at("ball") : look === LOOKS[1] ? spear : at("plasma");
  // You are small among all this light: a bit bigger than in the game, and lit from below.
  glow(ctx, you.x, you.y, 40, "#ffffff", 1);
  ctx.save();
  ctx.translate(you.x, you.y);
  ctx.scale(1.3, 1.3);
  ctx.translate(-you.x, -you.y);
  drawFighter(ctx, you, Math.atan2(aim.y - you.y, aim.x - you.x), look, t, { shots, swings, hurtAt: [] });
  for (const change of LOOKS.slice(1)) drawChange(ctx, you, change.element, t, change.at);
  ctx.restore();
  picture.over(ctx);
  picture.shots(ctx, flying(shots, t));
  drawShots(ctx, shots, t);
  for (const hit of hits) {
    splash(ctx, at(hit.body), hit.look.element, t, hit.at, hit.amount > 100 ? 56 : 28);
    drawLoss(ctx, at(hit.body), Math.round(hit.amount), t, hit.at, hit.amount > 100 ? 26 : 16, hit.body === "spear" ? -1 : 1);
  }
  ctx.restore();
}
