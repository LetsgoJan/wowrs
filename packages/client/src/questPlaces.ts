import { BODY_PLACE, BOSS_BOARD_PLACES, CART_PLACE, CAPE_LIGHTS, HIGH_LAMP, HOLD_PLACE, LOW_LAMP, MAPS, SUMMON_PLACE, WESTERN_LIGHTS, WORN_SPOT, type GameMap, type LeadingLights, type QuestPlace, type QuestView } from "@prymoris/shared";
import { drawOneBoard } from "./boardSprite";

/**
 * The places of the quest "Forty Paces" (see Quests in docs/DESIGN.md), made of simple shapes in
 * world coordinates: the two pairs of lamps and what lies at those on the cape, the open hold of the Grey Gull, and
 * what is on the beach next to it.
 */

type Ctx = CanvasRenderingContext2D;
const OUTLINE = "#1e1a16";

function box(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, outline = true): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!outline) return;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

const dot = (ctx: Ctx, x: number, y: number, r: number, fill: string) => ellipse(ctx, x, y, r, r, fill);

/** The warm light around a lamp, that flickers a little. */
function drawGlow(ctx: Ctx, { x, y }: QuestPlace, size: number, timeMs: number): void {
  const r = size + Math.sin(timeMs / 190) + Math.sin(timeMs / 77);
  const light = ctx.createRadialGradient(x, y, 2, x, y, r);
  light.addColorStop(0, "rgba(255, 214, 110, 0.8)");
  light.addColorStop(1, "rgba(255, 214, 110, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** How far the line of the two lights can be seen over the ground (units). */
const BEAM_LENGTH = 420;

/** Where the lights point: from the high lamp over the low one, along the channel. */
export function beamEnd({ high, low }: LeadingLights): { x: number; y: number } {
  const [dx, dy] = [low.x - high.x, low.y - high.y];
  const length = Math.hypot(dx, dy);
  return { x: high.x + (dx / length) * BEAM_LENGTH, y: high.y + (dy / length) * BEAM_LENGTH };
}

/** A pale beam over the ground, that gets wider and fainter. */
function drawBeam(ctx: Ctx, lights: LeadingLights): void {
  const end = beamEnd(lights);
  const { x, y } = lights.high;
  const light = ctx.createLinearGradient(x, y, end.x, end.y);
  light.addColorStop(0, "rgba(255, 236, 170, 0.35)");
  light.addColorStop(1, "rgba(255, 236, 170, 0)");
  // Across the beam, one unit long.
  const [ax, ay] = [-(end.y - y) / BEAM_LENGTH, (end.x - x) / BEAM_LENGTH];
  ctx.beginPath();
  ctx.moveTo(x - ax * 3, y - ay * 3);
  ctx.lineTo(end.x - ax * 24, end.y - ay * 24);
  ctx.lineTo(end.x + ax * 24, end.y + ay * 24);
  ctx.lineTo(x + ax * 3, y + ay * 3);
  ctx.fillStyle = light;
  ctx.fill();
}

/** A spot where a lamp stood so often that the stone is smooth and pale there. */
function drawWornSpot(ctx: Ctx, { x, y }: QuestPlace): void {
  ellipse(ctx, x, y, 12, 10, "rgba(176, 168, 152, 0.55)", false);
}

/** The high lamp, from above: a lantern on a post with four legs. */
function drawHighLamp(ctx: Ctx, lamp: QuestPlace, timeMs: number): void {
  const { x, y } = lamp;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(ctx, x + dx * 9 - 2, y + dy * 9 - 2, 4, 4, "#553a22");
  drawGlow(ctx, lamp, 46, timeMs);
  box(ctx, x - 8, y - 8, 16, 16, "#6d4c2f");
  dot(ctx, x, y, 5, "#ffe082");
}

/** The low lamp: a lantern with a handle. */
function drawLowLamp(ctx: Ctx, lamp: QuestPlace, timeMs: number): void {
  const { x, y } = lamp;
  drawGlow(ctx, lamp, 34, timeMs + 500);
  dot(ctx, x, y, 7, "#5f6b73");
  dot(ctx, x, y, 4, "#ffe082");
  ctx.beginPath();
  ctx.arc(x, y, 9, Math.PI * 1.15, Math.PI * 1.85);
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Letters in a row below the high lamp, each under a stone. */
function drawLetters(ctx: Ctx): void {
  for (let i = 0; i < 13; i++) {
    const x = HIGH_LAMP.x - 66 + i * 11;
    const y = HIGH_LAMP.y + 24;
    box(ctx, x - 3.5, y - 5, 7, 10, "#f3ead2");
    dot(ctx, x, y, 2, "#8a857d");
  }
}

/** Where the Grey Gull broke in two and her hold stands open: crates that slid out of it, and a rope to climb in along. */
function drawOpenHold(ctx: Ctx, { x, y }: QuestPlace): void {
  for (const [dx, dy, size, turn] of [[-10, -5, 13, 0.3], [3, 7, 15, -0.2], [9, -8, 11, 0.7]] as const) {
    ctx.save();
    ctx.translate(x + dx, y + dy);
    ctx.rotate(turn);
    box(ctx, -size / 2 + 1.5, -size / 2 + 2, size, size, "rgba(20, 20, 15, 0.3)");
    box(ctx, -size / 2, -size / 2, size, size, "#6b4226");
    for (let k = 0; k < 3; k++) box(ctx, -size / 2 + 1.2, -size / 2 + 1.2 + k * ((size - 1.6) / 3), size - 2.4, (size - 1.6) / 3 - 0.8, "#9a6a3e");
    ctx.restore();
  }
}

/** A young woman on her back in the sand: a long blue coat, dark hair. */
function drawBody(ctx: Ctx, { x, y }: QuestPlace): void {
  ellipse(ctx, x, y + 1, 19, 9, "rgba(60, 50, 30, 0.25)", false);
  for (const dy of [-2.5, 2.5]) box(ctx, x + 9, y + dy - 1.5, 8, 3, "#3b2a20");
  ellipse(ctx, x + 2, y, 11, 6, "#3f5a78");
  ellipse(ctx, x - 12, y, 6, 6.5, "#3a2618");
  dot(ctx, x - 11, y, 4, "#e6cdb5");
}

/** The young woman across the arms of Aldous, who is at this place and faces this way. */
export function drawCarriedBody(ctx: Ctx, x: number, y: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(11, 0);
  ctx.rotate(Math.PI / 2);
  drawBody(ctx, { x: 0, y: 0, radius: 0 });
  ctx.restore();
}

/** A handcart with a sail over what is in it. */
function drawCart(ctx: Ctx, { x, y }: QuestPlace): void {
  for (const dy of [-11, 8]) box(ctx, x - 6, y + dy, 12, 3, "#3b2a1a");
  for (const dy of [-5, 4]) box(ctx, x + 14, y + dy, 13, 2, "#8a5a30");
  box(ctx, x - 14, y - 8, 28, 16, "#8a5a30");
  box(ctx, x - 11, y - 6, 18, 12, "#d8cfb8");
}

/** The lantern on the last post of the pier, where the Tide Warden can be called. */
function drawPierLantern(ctx: Ctx, place: QuestPlace, timeMs: number): void {
  drawGlow(ctx, place, 28, timeMs + 900);
  box(ctx, place.x - 6, place.y - 6, 12, 12, "#553a22");
  dot(ctx, place.x, place.y, 4, "#80deea");
}

/** Draws the places of the quest on the town map; `quest` is how far the own player is. */
export function drawQuestPlaces(ctx: Ctx, map: GameMap, quest: QuestView | null, timeMs: number): void {
  if (map !== MAPS.town) return;
  ctx.save();
  drawOpenHold(ctx, HOLD_PLACE);
  if (quest?.bodyOnBeach) drawBody(ctx, BODY_PLACE);
  if (quest?.done) drawPierLantern(ctx, SUMMON_PLACE, timeMs);
  if (quest?.wardenBeaten) drawOneBoard(ctx, "warden", BOSS_BOARD_PLACES.warden);
  if (quest?.cartOnBeach) drawCart(ctx, CART_PLACE);
  drawWornSpot(ctx, LOW_LAMP);
  drawWornSpot(ctx, WORN_SPOT);
  for (const lights of [WESTERN_LIGHTS, CAPE_LIGHTS]) drawBeam(ctx, lights);
  if (quest?.lettersAtLamps) drawLetters(ctx);
  for (const { high, low } of [WESTERN_LIGHTS, CAPE_LIGHTS]) {
    drawHighLamp(ctx, high, timeMs);
    drawLowLamp(ctx, low, timeMs);
  }
  ctx.restore();
}

/** The shield of water around the Tide Warden: rings that swell and turn. */
export function drawShield(ctx: Ctx, x: number, y: number, radius: number, timeMs: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius + 12, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(79, 195, 247, 0.3)";
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const start = timeMs / (500 + i * 170) + i * 2.1;
    ctx.beginPath();
    ctx.arc(x, y, radius + 7 + i * 4 + Math.sin(timeMs / 200 + i), start, start + Math.PI * 1.4);
    ctx.lineWidth = 3;
    ctx.strokeStyle = i === 1 ? "rgba(255, 255, 255, 0.85)" : "rgba(41, 182, 246, 0.9)";
    ctx.stroke();
  }
  ctx.restore();
}
