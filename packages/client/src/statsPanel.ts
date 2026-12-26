import { bountyKind, plural, type Bounty, regenPerSecond, type BallState } from "@prymoris/shared";
import type { Rect } from "./rect";

const MARGIN = 12;
const PADDING = 10;
const WIDTH = 220;
const BAR_HEIGHT = 22;
const LINE_HEIGHT = 22;
const FONT = "bold 16px system-ui, sans-serif";

const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  regen: "#66bb6a", // green
  attack: "#ef5350", // red
  level: "#ffffff", // white
  bounty: "#ffd54f", // gold
};

export interface StatLine {
  text: string;
  color: string;
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Text inside the health bar, e.g. "50/100". Rounded up: alive is never "0". */
export function healthText(p: BallState): string {
  return `${Math.ceil(p.health)}/${p.maxHealth}`;
}

/**
 * The lines below the health bar, top to bottom.
 * Compact: attack only. Expanded (inspect mode): all stats; the levels of the elements are below their spells.
 */
export function statLines(p: BallState, expanded: boolean): StatLine[] {
  const attack = { text: `Attack: ${formatNumber(p.attack)}`, color: COLORS.attack };
  if (!expanded) return [attack];
  return [
    { text: `+${formatNumber(regenPerSecond(p))} HP/s`, color: COLORS.regen },
    attack,
    { text: `Style: ${p.style}`, color: COLORS.level },
    { text: `Total level: ${p.totalLevel}`, color: COLORS.level },
  ];
}

/** The bounty of the Captain: "Goblins 4 / 10", or where to go when it is done. */
export function bountyLine(bounty: Bounty): StatLine {
  const goal = bountyKind(bounty.npc)?.kills ?? 0;
  const done = bounty.spawns.length >= goal;
  return { text: done ? "Bounty: see the Captain" : `${plural(bounty.npc)} ${bounty.spawns.length} / ${goal}`, color: COLORS.bounty };
}

const linesOf = (p: BallState, expanded: boolean, bounty: Bounty | null) => [...statLines(p, expanded), ...(bounty ? [bountyLine(bounty)] : [])];

/** Where the stats panel is on the screen. */
export function statsPanelRect(p: BallState, expanded: boolean, bounty: Bounty | null): Rect {
  return { x: MARGIN, y: MARGIN, width: WIDTH, height: PADDING * 2 + BAR_HEIGHT + linesOf(p, expanded, bounty).length * LINE_HEIGHT };
}

/** Draws the stats panel top left, with the bounty of the player as its last line. Expects a context in screen coordinates. */
export function drawStatsPanel(ctx: CanvasRenderingContext2D, p: BallState, expanded: boolean, bounty: Bounty | null = null): void {
  const lines = linesOf(p, expanded, bounty);
  const { height } = statsPanelRect(p, expanded, bounty);
  const x = MARGIN + PADDING;
  const barWidth = WIDTH - PADDING * 2;

  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(MARGIN, MARGIN, WIDTH, height);

  // Health bar with the exact value inside.
  const barY = MARGIN + PADDING;
  const fraction = Math.max(0, Math.min(1, p.health / p.maxHealth));
  ctx.fillStyle = "#d32f2f";
  ctx.fillRect(x, barY, barWidth, BAR_HEIGHT);
  ctx.fillStyle = "#43a047";
  ctx.fillRect(x, barY, barWidth * fraction, BAR_HEIGHT);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, barY, barWidth, BAR_HEIGHT);

  ctx.font = FONT;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = "#000";
  ctx.fillText(healthText(p), x + barWidth / 2, barY + BAR_HEIGHT / 2);

  ctx.textAlign = "left";
  lines.forEach((line, i) => {
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, x, barY + BAR_HEIGHT + LINE_HEIGHT * i + LINE_HEIGHT / 2 + 4);
  });
  ctx.restore();
}
