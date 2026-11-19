import { BALL_RADIUS, ELEMENT_COLORS, WORLD_SIZE, type Element, type PlayerState } from "@wowrs/shared";
import { drawElementBar } from "./elementBar";
import { drawElementInfo } from "./elementInfo";
import { drawLevelUpPopups, type VisiblePopup } from "./levelUpPopups";
import { shakeOffset } from "./shake";
import { drawStatsPanel } from "./statsPanel";

const GRID_SPACING = 100;
const HEALTHBAR_WIDTH = BALL_RADIUS * 4;
const HEALTHBAR_HEIGHT = 5;
const HEALTHBAR_GAP = 6;

/**
 * Draws the world with the camera centered on the own player.
 * `healthBarAlpha` gives per player how visible the health bar is (0..1).
 * Balls that are fighting shake (visual only).
 */
export function render(
  canvas: HTMLCanvasElement,
  players: PlayerState[],
  myId: string | null,
  healthBarAlpha: (id: string) => number,
  xpBarAlpha: (element: Element) => number,
  levelUpPopups: VisiblePopup[],
  elementInfoAlpha: number,
  inspecting: boolean,
  timeMs: number,
): void {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
  }

  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#ddd"; // outside the world
  ctx.fillRect(0, 0, width, height);

  const me = players.find((p) => p.id === myId);
  const camX = me ? me.x : WORLD_SIZE / 2;
  const camY = me ? me.y : WORLD_SIZE / 2;
  ctx.translate(width / 2 - camX, height / 2 - camY);

  // World + grid, so you can see that you are moving.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
  ctx.strokeStyle = "#eee";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= WORLD_SIZE; i += GRID_SPACING) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, WORLD_SIZE);
    ctx.moveTo(0, i);
    ctx.lineTo(WORLD_SIZE, i);
  }
  ctx.stroke();
  ctx.strokeStyle = "#000";
  ctx.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  // Balls: color = element, black border = player, grey = NPC.
  ctx.font = "20px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const p of players) {
    const shake = p.inCombat ? shakeOffset(p.id, timeMs) : { x: 0, y: 0 };
    ctx.beginPath();
    ctx.arc(p.x + shake.x, p.y + shake.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = ELEMENT_COLORS[p.element];
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.isNpc ? "#888" : "#000";
    ctx.stroke();

    ctx.fillStyle = "#000";
    ctx.fillText(p.name, p.x, p.y - BALL_RADIUS - 8);

    drawHealthBar(ctx, p, healthBarAlpha(p.id));
  }

  // UI in screen coordinates, on top of the world.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Inspect mode shows every level and XP bar, without fading.
  const elementXpAlpha = inspecting ? () => 1 : xpBarAlpha;
  drawElementBar(ctx, width, height, me ? me.element : null, me ? me.elementXp : null, elementXpAlpha);
  if (me) drawStatsPanel(ctx, me, inspecting);
  if (me) drawElementInfo(ctx, width, height, me.element, inspecting ? 1 : elementInfoAlpha);
  drawLevelUpPopups(ctx, width, height, levelUpPopups);
}

/** Health bar below the ball: red = lost, green = remaining. */
function drawHealthBar(ctx: CanvasRenderingContext2D, p: PlayerState, alpha: number): void {
  if (alpha <= 0) return;
  const fraction = Math.max(0, Math.min(1, p.health / p.maxHealth));
  const x = p.x - HEALTHBAR_WIDTH / 2;
  const y = p.y + BALL_RADIUS + HEALTHBAR_GAP;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#d32f2f";
  ctx.fillRect(x, y, HEALTHBAR_WIDTH, HEALTHBAR_HEIGHT);
  ctx.fillStyle = "#43a047";
  ctx.fillRect(x, y, HEALTHBAR_WIDTH * fraction, HEALTHBAR_HEIGHT);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, HEALTHBAR_WIDTH, HEALTHBAR_HEIGHT);
  ctx.restore();
}
