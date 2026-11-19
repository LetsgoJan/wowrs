import { ELEMENT_COLORS, regenPerSecond, type PlayerState } from "@wowrs/shared";

const MARGIN = 12;
const PADDING = 10;
const WIDTH = 220;
const BAR_HEIGHT = 22;
const LINE_HEIGHT = 22;
const FONT = "bold 16px system-ui, sans-serif";

const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  regen: "#66bb6a", // groen
  armour: "#42a5f5", // blauw
  attack: "#ef5350", // rood
  level: "#ffffff", // wit
};

export interface StatLine {
  text: string;
  color: string;
}

function formatNumber(value: number): string {
  return value.toLocaleString("nl-NL", { maximumFractionDigits: 2 });
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Tekst in de healthbar, bv. "50/100". Naar boven afgerond: levend is nooit "0". */
export function healthText(p: PlayerState): string {
  return `${Math.ceil(p.health)}/${p.maxHealth}`;
}

/** De regels onder de healthbar, van boven naar beneden. */
export function statLines(p: PlayerState): StatLine[] {
  return [
    { text: `+${formatNumber(regenPerSecond(p))} HP/s`, color: COLORS.regen },
    { text: `Armour: ${p.armour}`, color: COLORS.armour },
    { text: `Attack: ${p.attack}`, color: COLORS.attack },
    { text: `${capitalize(p.element)} (${p.elementLevels[p.element]})`, color: ELEMENT_COLORS[p.element] },
    { text: `Total level: ${p.totalLevel}`, color: COLORS.level },
  ];
}

/** Tekent het statspaneel linksboven. Verwacht een context in schermcoördinaten. */
export function drawStatsPanel(ctx: CanvasRenderingContext2D, p: PlayerState): void {
  const lines = statLines(p);
  const height = PADDING * 2 + BAR_HEIGHT + lines.length * LINE_HEIGHT;
  const x = MARGIN + PADDING;
  const barWidth = WIDTH - PADDING * 2;

  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(MARGIN, MARGIN, WIDTH, height);

  // Healthbar met exacte waarde erin.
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
