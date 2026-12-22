import { BOUNTY_KILLS, plural, type Bounty, ELEMENTS, ELEMENT_COLORS, regenPerSecond, styleLevels, type BallState } from "@wowrs/shared";

const MARGIN = 12;
const PADDING = 10;
const WIDTH = 220;
const BAR_HEIGHT = 22;
const LINE_HEIGHT = 22;
const FONT = "bold 16px system-ui, sans-serif";

const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  regen: "#66bb6a", // green
  armour: "#42a5f5", // blue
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

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Text inside the health bar, e.g. "50/100". Rounded up: alive is never "0". */
export function healthText(p: BallState): string {
  return `${Math.ceil(p.health)}/${p.maxHealth}`;
}

/**
 * The lines below the health bar, top to bottom.
 * Compact: armour and attack only. Expanded (inspect mode): all stats, with the level of every element.
 */
export function statLines(p: BallState, expanded: boolean): StatLine[] {
  const armour = { text: `Armour: ${p.armour}`, color: COLORS.armour };
  const attack = { text: `Attack: ${formatNumber(p.attack)}`, color: COLORS.attack };
  if (!expanded) return [armour, attack];
  const levels = p.styleXp ? styleLevels(p.styleXp) : null;
  const elementText = (e: (typeof ELEMENTS)[number]) =>
    levels ? `${capitalize(e)} (melee ${levels.melee[e]}, ranged ${levels.ranged[e]}, magic ${levels.magic[e]})` : `${capitalize(e)} (${p.elementLevels[e]})`;
  return [
    { text: `+${formatNumber(regenPerSecond(p))} HP/s`, color: COLORS.regen },
    armour,
    attack,
    ...ELEMENTS.map((e) => ({ text: `${elementText(e)}${e === p.element ? " - active" : ""}`, color: ELEMENT_COLORS[e] })),
    { text: `Style: ${p.style}`, color: COLORS.level },
    { text: `Total level: ${p.totalLevel}`, color: COLORS.level },
  ];
}

/** The bounty of the Captain: "Goblins 4 / 10", or where to go when it is done. */
export function bountyLine(bounty: Bounty): StatLine {
  const done = bounty.spawns.length >= BOUNTY_KILLS;
  return { text: done ? "Bounty: see the Captain" : `${plural(bounty.npc)} ${bounty.spawns.length} / ${BOUNTY_KILLS}`, color: COLORS.bounty };
}

/** Draws the stats panel top left, with the bounty of the player as its last line. Expects a context in screen coordinates. */
export function drawStatsPanel(ctx: CanvasRenderingContext2D, p: BallState, expanded: boolean, bounty: Bounty | null = null): void {
  const lines = [...statLines(p, expanded), ...(bounty ? [bountyLine(bounty)] : [])];
  const height = PADDING * 2 + BAR_HEIGHT + lines.length * LINE_HEIGHT;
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
