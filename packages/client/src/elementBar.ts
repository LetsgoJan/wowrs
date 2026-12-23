import { COMBAT_STYLES, ELEMENTS, ELEMENT_COLORS, elementDamageMultiplier, levelProgress, type CombatStyle, type Element, type PerElement } from "@wowrs/shared";
import { keys } from "./keyBindings";
import { drawStyleIcon } from "./styleIcons";
import { drawSymbolStone } from "./altars";
import { lockPose, lockShards, type UnlockPhase } from "./spellUnlock";
import { xpBarText } from "./xpBar";

export const ELEMENT_BAR_RADIUS = 50;
const GAP = 12;
const MARGIN_BOTTOM = 16;
const BORDER = 3;
const ACTIVE_BORDER = 9;
const OUTLINE = 1.5;

// XP bar below each ball, with the level above it.
export const XP_BAR_WIDTH = ELEMENT_BAR_RADIUS * 2;
export const XP_BAR_HEIGHT = 16;
const LEVEL_TEXT_HEIGHT = 16;
const XP_GAP = 4;
const XP_COLORS = { fill: "#ab47bc", background: "#e0e0e0", text: "#000" };

export interface ElementSlot {
  element: Element;
  /** Center of the ball. */
  x: number;
  y: number;
  /** Vertical center of the level text above the XP bar. */
  levelY: number;
  /** Top of the XP bar. */
  xpBarY: number;
}

/**
 * Positions of the 7 element balls, centered at the bottom of the screen.
 * Room for the XP bar is always reserved, so the balls do not jump when it appears.
 */
export function elementBarLayout(screenWidth: number, screenHeight: number): ElementSlot[] {
  const step = ELEMENT_BAR_RADIUS * 2 + GAP;
  const totalWidth = ELEMENTS.length * step - GAP;
  const left = screenWidth / 2 - totalWidth / 2 + ELEMENT_BAR_RADIUS;
  const xpBarY = screenHeight - MARGIN_BOTTOM - XP_BAR_HEIGHT;
  const levelY = xpBarY - XP_GAP - LEVEL_TEXT_HEIGHT / 2;
  const y = levelY - LEVEL_TEXT_HEIGHT / 2 - XP_GAP - ACTIVE_BORDER / 2 - ELEMENT_BAR_RADIUS;
  return ELEMENTS.map((element, i) => ({ element, x: left + i * step, y, levelY, xpBarY }));
}

/** The recall spell: a small ball right of the last elemental spell, with its key in it. */
export const RECALL_RADIUS = 22;
const RECALL_COLOR = "#78909c";

export function recallSpellPosition(screenWidth: number, screenHeight: number): { x: number; y: number } {
  const last = elementBarLayout(screenWidth, screenHeight)[ELEMENTS.length - 1];
  return { x: last.x + ELEMENT_BAR_RADIUS + GAP + RECALL_RADIUS, y: last.y };
}

/**
 * The buttons of the combat styles: a row of three small balls just above the left end of the elemental spells (the
 * chat is left of the spells, the inventory screen right), with their keys above them.
 */
export const STYLE_RADIUS = 22;
const STYLE_GAP = 8;
const STYLE_COLOR = "#455a64";

export function styleButtonPositions(screenWidth: number, screenHeight: number): { style: CombatStyle; x: number; y: number }[] {
  const first = elementBarLayout(screenWidth, screenHeight)[0];
  const left = first.x - ELEMENT_BAR_RADIUS + STYLE_RADIUS;
  const y = first.y - ELEMENT_BAR_RADIUS - ACTIVE_BORDER - STYLE_GAP - STYLE_RADIUS;
  return COMBAT_STYLES.map((style, i) => ({ style, x: left + i * (STYLE_RADIUS * 2 + STYLE_GAP), y }));
}

/** The combat style of the button under the point (x, y) of the screen, or null. */
export function styleButtonAt(screenWidth: number, screenHeight: number, x: number, y: number): CombatStyle | null {
  return styleButtonPositions(screenWidth, screenHeight).find((b) => Math.hypot(x - b.x, y - b.y) <= STYLE_RADIUS + BORDER)?.style ?? null;
}

/** Draws the buttons of the combat styles; the active one has a wide border. Expects a context in screen coordinates. */
export function drawStyleButtons(ctx: CanvasRenderingContext2D, screenWidth: number, screenHeight: number, active: CombatStyle | null): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  styleButtonPositions(screenWidth, screenHeight).forEach((b) => {
    drawSpellBall(ctx, b.x, b.y, STYLE_RADIUS, STYLE_COLOR, b.style === active ? 6 : BORDER);
    drawStyleIcon(ctx, b.style, b.x, b.y, STYLE_RADIUS * 1.5);
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    const width = STYLE_RADIUS * 2 + STYLE_GAP - 4;
    ctx.strokeText(keys.label(b.style), b.x, b.y - STYLE_RADIUS - 12, width);
    ctx.fillStyle = "#fff";
    ctx.fillText(keys.label(b.style), b.x, b.y - STYLE_RADIUS - 12, width);
  });
  ctx.restore();
}

/** The spell under the point (x, y) of the screen: an element, "recall", or null. */
export function spellAt(screenWidth: number, screenHeight: number, x: number, y: number): Element | "recall" | null {
  const recall = recallSpellPosition(screenWidth, screenHeight);
  if (Math.hypot(x - recall.x, y - recall.y) <= RECALL_RADIUS + BORDER) return "recall";
  const slot = elementBarLayout(screenWidth, screenHeight).find((s) => Math.hypot(x - s.x, y - s.y) <= ELEMENT_BAR_RADIUS + BORDER);
  return slot?.element ?? null;
}

/** Draws the recall spell; `active` while the own player is doing a recall. Expects a context in screen coordinates. */
export function drawRecallSpell(ctx: CanvasRenderingContext2D, screenWidth: number, screenHeight: number, active: boolean): void {
  const { x, y } = recallSpellPosition(screenWidth, screenHeight);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawSpellBall(ctx, x, y, RECALL_RADIUS, RECALL_COLOR, active ? 6 : BORDER);
  drawKey(ctx, keys.label("recall"), x, y + 1, RECALL_RADIUS * 2 - 6);
  ctx.restore();
}

/** A ball with a white border and a thin black outline around that. */
function drawSpellBall(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, border: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = border;
  ctx.strokeStyle = "#fff";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, radius + border / 2 + OUTLINE / 2, 0, Math.PI * 2);
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = "#000";
  ctx.stroke();
}

/** A key in white with a black outline: readable on every color. A long name ("Page Up") is smaller. */
function drawKey(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, maxWidth: number): void {
  ctx.font = `bold ${key.length > 1 ? SPELL_PARTS.key.longSize : SPELL_PARTS.key.size}px system-ui, sans-serif`;
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#000";
  ctx.strokeText(key, x, y, maxWidth);
  ctx.fillStyle = "#fff";
  ctx.fillText(key, x, y, maxWidth);
}

/**
 * Inside each spell ball, from top to bottom: the symbol of the element on a small stone, a lock
 * if the spell is locked, and its key. Offsets from the center of the ball.
 */
export const SPELL_PARTS = {
  symbol: { dy: -17, radius: 21 },
  lock: { dy: 13, width: 14, height: 10, shackle: 4.5 },
  key: { dy: 32, size: 22, longSize: 12 },
  /** On the right, its height exactly halfway between the lock and the key; `width` is room for "+50%". */
  matchup: { dx: 23, dy: 22.5, size: 11, width: 25 },
};
const MATCHUP_COLORS = { strong: "#76ff5a", weak: "#ff8a80" };
/** A locked spell is drawn darker: covered with black at this opacity. */
export const LOCKED_SHADE = 0.4;
const LOCK_COLOR = "#ffd54f";

/** Is this spell locked for the own player? Nothing is locked without a player. */
export function spellLocked(element: Element, available: readonly Element[] | null): boolean {
  return available !== null && !available.includes(element);
}

/**
 * How the active element does against another one, in percent: above 0 the bonus on the damage you
 * deal to it, below 0 the bonus on the damage it deals to you. 0 is neither.
 */
export function matchupPercent(active: Element, other: Element): number {
  const bonus = (attacker: Element, defender: Element) => Math.round((elementDamageMultiplier(attacker, defender) - 1) * 100);
  return bonus(active, other) || -bonus(other, active) || 0;
}

/** The matchup as shown in the ball of a spell: "+50%" or "+25%" (green or red tells which way). */
export function matchupText(percent: number): string {
  return `+${Math.abs(percent)}%`;
}

/** The matchup of a spell with the active one, small, green or red. */
function drawMatchup(ctx: CanvasRenderingContext2D, slot: ElementSlot, percent: number): void {
  const { dx, dy, size } = SPELL_PARTS.matchup;
  ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#000";
  ctx.strokeText(matchupText(percent), slot.x + dx, slot.y + dy);
  ctx.fillStyle = percent > 0 ? MATCHUP_COLORS.strong : MATCHUP_COLORS.weak;
  ctx.fillText(matchupText(percent), slot.x + dx, slot.y + dy);
}

/**
 * Draws the elemental spells, each with its matchup with the active one. Expects a context in screen coordinates.
 * `xp` is the own player's XP per element in its active combat style, `levelLabel` that style ("Ranged 5");
 * `xpBarAlpha` how visible each XP bar is;
 * `available` the spells the own player can switch to (the others are drawn locked);
 * `unlocking` where the unlock animation of a spell is, if it has one now.
 */
export function drawElementBar(
  ctx: CanvasRenderingContext2D,
  screenWidth: number,
  screenHeight: number,
  active: Element | null,
  xp: PerElement | null,
  xpBarAlpha: (element: Element) => number,
  available: readonly Element[] | null,
  unlocking: (element: Element) => UnlockPhase | null = () => null,
  timeMs = 0,
  levelLabel = "Level",
): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const slots = elementBarLayout(screenWidth, screenHeight);
  for (const slot of slots) {
    drawSpellBall(ctx, slot.x, slot.y, ELEMENT_BAR_RADIUS, ELEMENT_COLORS[slot.element], slot.element === active ? ACTIVE_BORDER : BORDER);
    drawSymbolStone(ctx, slot.element, slot.x, slot.y + SPELL_PARTS.symbol.dy, SPELL_PARTS.symbol.radius);
    const growing = unlocking(slot.element)?.phase === "grow";
    if (growing || spellLocked(slot.element, available)) {
      // Darker: the ball and its symbol under a layer of black.
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, ELEMENT_BAR_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 0, 0, ${LOCKED_SHADE})`;
      ctx.fill();
      if (!growing) drawLock(ctx, slot.x, slot.y + SPELL_PARTS.lock.dy);
    }

    drawKey(ctx, keys.label(slot.element), slot.x, slot.y + SPELL_PARTS.key.dy, 64);
    const matchup = active ? matchupPercent(active, slot.element) : 0;
    if (matchup !== 0) drawMatchup(ctx, slot, matchup);

    if (xp) drawXpBar(ctx, slot, xp[slot.element], xpBarAlpha(slot.element), levelLabel);
  }
  // Locks that are being unlocked get bigger than their ball: over all the balls.
  for (const slot of slots) {
    const unlock = unlocking(slot.element);
    if (unlock) drawUnlocking(ctx, slot, unlock, timeMs);
  }
  ctx.restore();
}

/** The lock of a spell trembling and growing, or bursting into pieces with a flash. */
function drawUnlocking(ctx: CanvasRenderingContext2D, slot: ElementSlot, { phase, progress }: UnlockPhase, timeMs: number): void {
  ctx.save();
  if (phase === "grow") {
    const pose = lockPose(progress, timeMs);
    // It grows from its own place towards the middle of the ball.
    ctx.translate(slot.x + pose.dx, slot.y + SPELL_PARTS.lock.dy * (1 - progress) + pose.dy);
    ctx.rotate(pose.angle);
    ctx.scale(pose.scale, pose.scale);
    drawLock(ctx, 0, 0);
    ctx.restore();
    return;
  }
  ctx.translate(slot.x, slot.y);
  // A white flash on the ball, and a ring that runs outwards.
  ctx.globalAlpha = (1 - progress) ** 2;
  ctx.beginPath();
  ctx.arc(0, 0, ELEMENT_BAR_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, ELEMENT_BAR_RADIUS * (1 + progress), 0, Math.PI * 2);
  ctx.lineWidth = 6 * (1 - progress) + 1;
  ctx.strokeStyle = LOCK_COLOR;
  ctx.stroke();

  ctx.globalAlpha = Math.min(1, 2 * (1 - progress));
  ctx.fillStyle = LOCK_COLOR;
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5;
  for (const s of lockShards(progress)) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.beginPath();
    ctx.moveTo(s.size, 0);
    ctx.lineTo(-s.size * 0.6, s.size * 0.7);
    ctx.lineTo(-s.size * 0.5, -s.size * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** A small padlock centered at (x, y): a yellow body with a shackle on top. */
function drawLock(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const { width, height, shackle } = SPELL_PARTS.lock;
  const top = y - height / 2 + 2; // the body, a bit below the middle, the shackle above it
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#000";
  ctx.beginPath();
  ctx.arc(x, top, shackle, Math.PI, 0);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = LOCK_COLOR;
  ctx.stroke();
  ctx.fillStyle = LOCK_COLOR;
  ctx.fillRect(x - width / 2, top, width, height);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(x - width / 2, top, width, height);
  ctx.restore();
}

/** Level text with a purple XP bar below it, showing progress within the level. */
function drawXpBar(ctx: CanvasRenderingContext2D, slot: ElementSlot, xp: number, alpha: number, label: string): void {
  if (alpha <= 0) return;
  const progress = levelProgress(xp);
  const x = slot.x - XP_BAR_WIDTH / 2;
  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillStyle = "#000";
  ctx.fillText(`${label} ${progress.level}`, slot.x, slot.levelY);

  ctx.fillStyle = XP_COLORS.background;
  ctx.fillRect(x, slot.xpBarY, XP_BAR_WIDTH, XP_BAR_HEIGHT);
  ctx.fillStyle = XP_COLORS.fill;
  ctx.fillRect(x, slot.xpBarY, XP_BAR_WIDTH * progress.fraction, XP_BAR_HEIGHT);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, slot.xpBarY, XP_BAR_WIDTH, XP_BAR_HEIGHT);

  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillStyle = XP_COLORS.text;
  ctx.fillText(xpBarText(xp), slot.x, slot.xpBarY + XP_BAR_HEIGHT / 2);
  ctx.restore();
}
