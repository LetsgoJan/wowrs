import { ARENA_MIDDLE, type BallState, type BossScene, type Element, type HourScene, type HourShot, type Mark } from "@prymoris/shared";
import type { Frame } from "../../../packages/client/src/solo/art";
import { fan, lane, paintOn, round } from "../../../packages/client/src/solo/brush";
import { hourArt } from "../../../packages/client/src/solo/hourArt";
import type { Ctx, Point } from "../shorts/draw";
import { drawFighter, type Look, type Shot } from "../shorts/fighters";
import { clockTime } from "./timing";

/** The hall of The Stopped Hour, drawn by the game and moved by a script. Places are from the middle of the clock on the floor. */

const { x: X, y: Y } = ARENA_MIDDLE;

/** The part of the hall that a short can show, and how sharp it is painted. */
const HALF = { x: 440, y: 400 };
const SHARPNESS = 4;
let ground: HTMLCanvasElement | undefined;
function groundCanvas(): HTMLCanvasElement {
  if (ground) return ground;
  ground = document.createElement("canvas");
  ground.width = HALF.x * 2 * SHARPNESS;
  ground.height = HALF.y * 2 * SHARPNESS;
  const ctx = ground.getContext("2d")!;
  ctx.scale(SHARPNESS, SHARPNESS);
  ctx.translate(HALF.x - X, HALF.y - Y);
  paintOn(ctx);
  hourArt.ground();
  return ground;
}

export interface Boss extends Point {
  faces: number;
  element?: Element;
  form?: HourScene["form"];
  /** Another element since `at`: the new color runs over his cape. */
  changed?: { from: Element; at: number };
}
export interface You extends Point {
  angle: number;
  look: Look;
  shots?: readonly Shot[];
  hurtAt?: readonly number[];
  /** How many times bigger than in the game. */
  size?: number;
}
export interface Stage {
  t: number;
  camera: readonly [x: number, y: number, zoom: number];
  shake?: number;
  boss?: Boss | null;
  echo?: Boss | null;
  you?: You | null;
  shots?: readonly HourShot[];
  marks?: readonly Mark[];
  hour?: Partial<HourScene>;
  /** Drawn on the floor, under everybody, and over everybody. */
  floor?: (ctx: Ctx, under: (hour: Partial<HourScene>) => void) => void;
  over?: (ctx: Ctx) => void;
}

const shifted = <T extends Point>(o: T): T => ({ ...o, x: o.x + X, y: o.y + Y });

/** How far the clockwork of the game has run now (see below). */
let ran = 0;
let nowhere: Ctx | undefined;
/**
 * The game lets his clockwork and cape run on from picture to picture, but a video draws its pictures in any order. So it is
 * first brought to where it is at this time, by drawing him where nobody sees it.
 */
function windUp(frame: Frame, ball: BallState, changed: Boss["changed"]): void {
  nowhere ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
  paintOn(nowhere);
  const { stop, back, ...hour } = frame.scene.hour!;
  const draw = (s: number, element: Element, way: "on" | "back" | "still") => {
    const scene = { ...frame.scene, marks: [], hour: { ...hour, ...(way === "back" ? { back: {} } : way === "still" ? { stop: {} } : {}) } } as unknown as BossScene;
    hourArt.body({ ...ball, element } as BallState, { ...frame, scene, next: scene, landed: [], s });
  };
  const change = changed && frame.s > changed.at && frame.s < changed.at + 0.7 ? changed : null;
  // The picture itself moves it on when a change was drawn just before it; otherwise it goes back in time, and that does nothing.
  const last = change ? Math.min(0.1, frame.s - change.at) * (stop ? 0 : back ? -2 : 1) : 0;
  const way = clockTime(frame.s) - last - ran;
  const seconds = Math.abs(way) / (way < 0 ? 2 : 1);
  const count = Math.ceil(seconds * 10);
  draw(1000, ball.element, "still");
  for (let i = 1; i <= count; i++) draw(1000 + (i * seconds) / count, ball.element, way < 0 ? "back" : "on");
  ran += way + last;
  if (!change) return;
  draw(change.at - 0.01, change.from, "still");
  draw(change.at, ball.element, "still");
}

export function drawStage(ctx: Ctx, w: number, h: number, stage: Stage): void {
  const { t, camera: [cx, cy, zoom], shake = 0, boss, echo, you, marks = [] } = stage;
  const ms = t * 1000;
  const shown = (hour: Partial<HourScene>): BossScene => ({
    boss: "hour", bolts: [], rings: [], stings: [], quiet: ["hour"], faces: boss?.faces ?? 0,
    marks: marks.filter((m) => m.from <= ms && ms < m.at).map(shifted),
    hour: { part: 0, form: boss?.form ?? "splinters", shots: (stage.shots ?? []).map(shifted), ...hour, ...(echo ? { echo: shifted(echo) } : {}), ...(hour.stop ? { stop: shifted(hour.stop) } : {}) },
  }) as unknown as BossScene;
  const scene = shown(stage.hour ?? {});
  const ball = boss ? ({ id: "hour", ...shifted(boss), radius: 32, isNpc: true, element: boss.element ?? "ice" } as unknown as BallState) : null;
  const frame: Frame = {
    scene, next: scene, k: 0, balls: ball ? [ball] : [], me: null, time: ms, s: t, faces: boss?.faces ?? 0,
    landed: marks.filter((m) => ms >= m.at && ms < m.at + 350).map(shifted),
  };

  ctx.save();
  ctx.translate(w / 2 + Math.sin(t * 97) * 26 * shake, h / 2 - 75 + Math.cos(t * 83) * 26 * shake);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx - X, -cy - Y);
  ctx.drawImage(groundCanvas(), X - HALF.x, Y - HALF.y, HALF.x * 2, HALF.y * 2);
  const under = (hour: Partial<HourScene>) => {
    const now = shown(hour);
    paintOn(ctx);
    ctx.save();
    hourArt.under({ ...frame, scene: now, next: now });
    ctx.restore();
  };
  const own = (draw: (ctx: Ctx) => void) => {
    ctx.save();
    ctx.translate(X, Y);
    draw(ctx);
    ctx.restore();
  };
  if (stage.floor) own((c) => stage.floor!(c, (hour) => { c.save(); c.translate(-X, -Y); under(hour); c.restore(); }));
  else under(stage.hour ?? {});
  paintOn(ctx);
  for (const mark of scene.marks) {
    const k = (ms - mark.from) / (mark.at - mark.from);
    if (mark.shape === "lane") lane(mark.x, mark.y, mark.a, mark.l, mark.w, k);
    else if (mark.shape === "fan") fan(mark.x, mark.y, mark.r, mark.a, mark.half, k);
    else round(mark.x, mark.y, mark.r, k);
  }
  for (const mark of frame.landed) hourArt.landed!(mark, (ms - mark.at) / 350, frame);
  // Twice: in a video his echo has to be clearer than in the game.
  for (let i = 0; i < 2; i++) hourArt.figure!(frame);
  if (ball) {
    windUp(frame, ball, boss!.changed);
    paintOn(ctx);
    ctx.save();
    hourArt.body(ball, frame);
    ctx.restore();
  }
  if (you) own((c) => {
    const size = you.size ?? 1.9;
    c.translate(you.x, you.y);
    c.scale(size, size);
    drawFighter(c, { x: 0, y: 0 }, you.angle, you.look, t, { shots: you.shots ?? [], swings: [], hurtAt: you.hurtAt ?? [] });
  });
  paintOn(ctx);
  ctx.save();
  hourArt.over(frame);
  ctx.restore();
  if (stage.over) own(stage.over);
  ctx.restore();
}
