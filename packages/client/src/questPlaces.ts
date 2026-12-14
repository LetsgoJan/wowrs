import { BELL_PLACE, CABIN_DOOR, CIRCLE_PLACE, COVE_PLACES, MAPS, MAREN_DOOR, PIRATE_PLACES, STONE_CARVINGS, STONE_PLACES, type GameMap, type QuestPlace, type QuestView } from "@wowrs/shared";

/**
 * The places of the quest "The Drowned Bell" (see Quests in docs/DESIGN.md), made of simple shapes
 * in world coordinates: the hiding places in the cove, the locked room on the wreck, the light in
 * Maren's house, the frame of the bell, and the carvings in the stone circle.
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

/** The chest, seen from above: a wooden lid with iron bands and a lock. */
function drawChest(ctx: Ctx, { x, y }: QuestPlace): void {
  box(ctx, x - 14, y - 10, 28, 20, "#7a4f2a");
  for (const dx of [-11, 8]) box(ctx, x + dx, y - 10, 3, 20, "#5f6b73");
  dot(ctx, x, y + 7, 2.2, "#e0b84c");
}

/** A barrel on its end: an iron ring around the planks of its lid. */
function drawBarrel(ctx: Ctx, { x, y, radius }: QuestPlace): void {
  dot(ctx, x, y, radius, "#5f6b73");
  dot(ctx, x, y, radius - 2, "#8a5a30");
  ctx.beginPath();
  for (const dx of [-3, 0, 3]) {
    ctx.moveTo(x + dx, y - radius + 3);
    ctx.lineTo(x + dx, y + radius - 3);
  }
  ctx.stroke();
}

/** A crate: planks with a cross over them. */
function drawCrate(ctx: Ctx, { x, y, radius }: QuestPlace): void {
  box(ctx, x - radius, y - radius, radius * 2, radius * 2, "#b08a56");
  ctx.beginPath();
  ctx.moveTo(x - radius, y - radius);
  ctx.lineTo(x + radius, y + radius);
  ctx.moveTo(x + radius, y - radius);
  ctx.lineTo(x - radius, y + radius);
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** The door of the locked room on the deck of the wreck: iron bands and four dials. */
function drawCabinDoor(ctx: Ctx, { x, y }: QuestPlace): void {
  box(ctx, x - 13, y - 9, 26, 18, "#4a2f1a");
  for (const dx of [-12, 9]) box(ctx, x + dx, y - 9, 3, 18, "#5f6b73");
  for (let i = 0; i < 4; i++) dot(ctx, x - 5 + i * 3.4, y, 1.5, "#e0b84c");
}

/** A light behind the shutters, next to the door: somebody is at home. */
function drawHiddenLight(ctx: Ctx, { x, y }: QuestPlace, timeMs: number): void {
  const at = { x: x - 38, y: y - 16 };
  const r = 22 + Math.sin(timeMs / 190) + Math.sin(timeMs / 77);
  const light = ctx.createRadialGradient(at.x, at.y, 2, at.x, at.y, r);
  light.addColorStop(0, "rgba(255, 202, 80, 0.75)");
  light.addColorStop(1, "rgba(255, 202, 80, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(at.x - r, at.y - r, r * 2, r * 2);
}

/** The bell, from above. */
function drawBell(ctx: Ctx, { x, y }: QuestPlace): void {
  dot(ctx, x, y, 10, "#5f9c84");
  dot(ctx, x, y, 6, "#7fbfa4");
}

/** The blue light of the stone circle, around a stone or the bell. */
function drawGlow(ctx: Ctx, { x, y }: QuestPlace, r: number): void {
  const light = ctx.createRadialGradient(x, y, 4, x, y, r);
  light.addColorStop(0, "rgba(128, 222, 234, 0.75)");
  light.addColorStop(1, "rgba(128, 222, 234, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** The frame on the cape, from above: two posts and a beam, and the bell below it when it hangs there. */
function drawBellFrame(ctx: Ctx, place: QuestPlace, hangs: boolean): void {
  const { x, y } = place;
  if (hangs) drawBell(ctx, place);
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
  if (glows) drawGlow(ctx, STONE_PLACES[index], 26 + 2 * Math.sin(timeMs / 350 + index));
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

/** "Z z z" that rises from the pirates, for a player that gave them enough ale. Goes over the balls. */
export function drawSnoring(ctx: Ctx, map: GameMap, quest: QuestView | null, timeMs: number): void {
  if (map !== MAPS.town || !quest?.piratesAsleep) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  PIRATE_PLACES.forEach(({ x, y }, pirate) => {
    for (let i = 0; i < 3; i++) {
      const t = (timeMs / 2400 + i / 3 + pirate / 6) % 1; // 0: at his head, 1: gone
      ctx.globalAlpha = Math.sin(t * Math.PI);
      ctx.font = `bold ${Math.round(11 + t * 9)}px system-ui, sans-serif`;
      const at = { x: x + 14 + t * 14 + Math.sin(t * 7) * 3, y: y - 4 - t * 34 };
      ctx.lineWidth = 3;
      ctx.strokeStyle = OUTLINE;
      ctx.strokeText("Z", at.x, at.y);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("Z", at.x, at.y);
    }
  });
  ctx.restore();
}

/** Draws the places of the quest on the town map; `quest` is how far the own player is. */
export function drawQuestPlaces(ctx: Ctx, map: GameMap, quest: QuestView | null, timeMs: number): void {
  if (map !== MAPS.town) return;
  ctx.save();
  const [chest, barrel, crate] = COVE_PLACES;
  drawChest(ctx, chest);
  drawBarrel(ctx, barrel);
  drawCrate(ctx, crate);
  drawCabinDoor(ctx, CABIN_DOOR);
  if (!quest?.ending) drawHiddenLight(ctx, MAREN_DOOR, timeMs);
  // Only who hung the bell sees it.
  drawBellFrame(ctx, BELL_PLACE, quest?.bellHangs === true);
  STONE_PLACES.forEach((_, i) => drawCarving(ctx, i, quest?.glowing.includes(i) ?? false, timeMs));
  if (quest?.bellInCircle) {
    if (quest.glowing.length === STONE_CARVINGS.length) drawGlow(ctx, CIRCLE_PLACE, 30 + 3 * Math.sin(timeMs / 350));
    drawBell(ctx, CIRCLE_PLACE);
  }
  ctx.restore();
}
