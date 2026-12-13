import { BELL_PLACE, CHEST_PLACE, MAPS, STONE_CARVINGS, STONE_PLACES, TIDE_WARDEN, type BallState, type GameMap, type QuestPlace, type QuestView } from "@wowrs/shared";

/**
 * The places of the quest "The Drowned Bell" (see Quests in docs/DESIGN.md), made of simple shapes
 * in world coordinates: the chest, the frame of the bell, and the carvings in the stone circle.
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

function dot(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** The chest, seen from above: a wooden lid with iron bands and four dials. */
function drawChest(ctx: Ctx, { x, y }: QuestPlace): void {
  box(ctx, x - 14, y - 10, 28, 20, "#7a4f2a");
  for (const dx of [-11, 8]) box(ctx, x + dx, y - 10, 3, 20, "#5f6b73");
  for (let i = 0; i < 4; i++) dot(ctx, x - 5 + i * 3.4, y + 6, 1.5, "#e0b84c");
}

/** The frame on the cape, from above: two posts and a beam, and the bell below it when it hangs there. */
function drawBellFrame(ctx: Ctx, { x, y }: QuestPlace, hangs: boolean): void {
  if (hangs) {
    dot(ctx, x, y, 10, "#5f9c84");
    dot(ctx, x, y, 6, "#7fbfa4");
  }
  box(ctx, x - 17, y - 2.5, 34, 5, "#6d4c2f");
  for (const dx of [-18, 13]) box(ctx, x + dx, y - 7, 5, 14, "#553a22");
}

/** The carvings, as lines within -1 to 1: [x0, y0, x1, y1, ...] per line. */
export const CARVING_LINES: Record<(typeof STONE_CARVINGS)[number], readonly (readonly number[])[]> = {
  Moon: [[0.35, -0.8, -0.35, -0.55, -0.6, 0, -0.35, 0.55, 0.35, 0.8, -0.02, 0.4, -0.12, 0, -0.02, -0.4, 0.35, -0.8]],
  Anchor: [[0, -0.8, 0, 0.8], [-0.35, -0.45, 0.35, -0.45], [-0.7, 0.2, -0.45, 0.6, 0, 0.8, 0.45, 0.6, 0.7, 0.2]],
  Gull: [[-0.85, 0.1, -0.5, -0.35, 0, 0.15, 0.5, -0.35, 0.85, 0.1]],
  Sun: [[-0.4, 0, -0.28, -0.28, 0, -0.4, 0.28, -0.28, 0.4, 0, 0.28, 0.28, 0, 0.4, -0.28, 0.28, -0.4, 0], [0, -0.6, 0, -0.9], [0, 0.6, 0, 0.9], [-0.6, 0, -0.9, 0], [0.6, 0, 0.9, 0]],
  Fish: [[0.8, -0.4, 0.3, 0.05, -0.2, 0.4, -0.8, 0, -0.2, -0.4, 0.3, -0.05, 0.8, 0.4, 0.8, -0.4]],
  Bell: [[-0.65, 0.5, -0.4, 0.1, -0.3, -0.5, 0.3, -0.5, 0.4, 0.1, 0.65, 0.5, -0.65, 0.5], [0, 0.5, 0, 0.8]],
  Star: [[0, -0.85, 0.5, 0.7, -0.8, -0.25, 0.8, -0.25, -0.5, 0.7, 0, -0.85]],
  Crab: [[-0.4, 0.4, -0.5, 0, 0, -0.2, 0.5, 0, 0.4, 0.4, -0.4, 0.4], [-0.5, 0, -0.8, -0.5, -0.45, -0.7], [0.5, 0, 0.8, -0.5, 0.45, -0.7]],
  Wave: [[-0.85, -0.2, -0.5, -0.5, -0.1, -0.2, 0.25, -0.5, 0.65, -0.2, 0.85, -0.4], [-0.85, 0.4, -0.5, 0.1, -0.1, 0.4, 0.25, 0.1, 0.65, 0.4, 0.85, 0.2]],
};
const CARVING_SIZE = 10;

function drawCarving(ctx: Ctx, index: number, glows: boolean, timeMs: number): void {
  const { x, y } = STONE_PLACES[index];
  if (glows) {
    const r = 26 + 2 * Math.sin(timeMs / 350 + index);
    const light = ctx.createRadialGradient(x, y, 4, x, y, r);
    light.addColorStop(0, "rgba(128, 222, 234, 0.75)");
    light.addColorStop(1, "rgba(128, 222, 234, 0)");
    ctx.fillStyle = light;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const line of CARVING_LINES[STONE_CARVINGS[index]]) {
    ctx.beginPath();
    for (let i = 0; i < line.length; i += 2) ctx.lineTo(x + line[i] * CARVING_SIZE, y + line[i + 1] * CARVING_SIZE);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = glows ? "#e0ffff" : "rgba(30, 26, 22, 0.75)";
    ctx.stroke();
  }
}

/** The bell that the Tide Warden came for hangs there for everybody. */
export function bellHangs(quest: QuestView | null, balls: readonly Pick<BallState, "name" | "isNpc">[]): boolean {
  return quest?.bellHangs === true || balls.some((b) => b.isNpc && b.name === TIDE_WARDEN);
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

/** Draws the places of the quest on the town map; `quest` is how far the own player is. */
export function drawQuestPlaces(ctx: Ctx, map: GameMap, quest: QuestView | null, balls: readonly BallState[], timeMs: number): void {
  if (map !== MAPS.town) return;
  ctx.save();
  drawChest(ctx, CHEST_PLACE);
  drawBellFrame(ctx, BELL_PLACE, bellHangs(quest, balls));
  STONE_PLACES.forEach((_, i) => drawCarving(ctx, i, quest?.glowing.includes(i) ?? false, timeMs));
  ctx.restore();
}
