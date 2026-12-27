import { COMBAT_STYLES, ELEMENT_COLORS, SPELL_ORDER, elementDamageMultiplier, levelProgress, type CombatStyle, type Element, type PerElement } from "@prymoris/shared";
import { keys } from "./keyBindings";
import { drawStyleIcon } from "./styleIcons";
import { drawSymbolStone } from "./altars";
import { lockPose, lockShards, type UnlockPhase } from "./spellUnlock";
import { touchMode } from "./touchMode";
import { xpBarText } from "./xpBar";

export const ELEMENT_BAR_RADIUS = 40;
const GAP = 10;
const MARGIN_BOTTOM = 4;
const BORDER = 3;
const ACTIVE_BORDER = 7;
const OUTLINE = 1.5;

// XP bar below each ball, with the level above it.
export const XP_BAR_WIDTH = ELEMENT_BAR_RADIUS * 2;
export const XP_BAR_HEIGHT = 16;
const LEVEL_TEXT_HEIGHT = 16;
const XP_GAP = 2;
const XP_COLORS = { fill: "#ab47bc", background: "#e0e0e0", text: "#000" };

/**
 * On a touch screen everything is in one low row, that leaves room for the thumbs on both sides: the combat styles, the
 * spells (this much smaller) with a thin XP bar below them, and the recall spell.
 */
const TOUCH_SCALE = 0.53;
const TOUCH_XP_BAR_HEIGHT = 12;
/** Between the middles of two buttons of the combat styles. */
const TOUCH_STYLE_STEP = 42;
/** The spells are this far right of the middle, so that the whole row is in the middle. */
const TOUCH_SPELLS_SHIFT = 43;
const spellScale = () => (touchMode.on ? TOUCH_SCALE : 1);
/** The radius of an elemental spell on the screen. */
const spellRadius = () => ELEMENT_BAR_RADIUS * spellScale();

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
 * Positions of the 7 element balls, in the order of the circle of +50% damage, centered at the bottom of the screen.
 * Room for the XP bar is always reserved, so the balls do not jump when it appears.
 */
export function elementBarLayout(screenWidth: number, screenHeight: number): ElementSlot[] {
  const step = (ELEMENT_BAR_RADIUS * 2 + GAP) * spellScale();
  const left = screenWidth / 2 - ((SPELL_ORDER.length - 1) / 2) * step;
  if (touchMode.on) {
    const xpBarY = screenHeight - MARGIN_BOTTOM - TOUCH_XP_BAR_HEIGHT;
    const y = xpBarY - XP_GAP - (ACTIVE_BORDER / 2) * TOUCH_SCALE - spellRadius();
    return SPELL_ORDER.map((element, i) => ({ element, x: left + TOUCH_SPELLS_SHIFT + i * step, y, levelY: xpBarY + TOUCH_XP_BAR_HEIGHT / 2, xpBarY }));
  }
  const xpBarY = screenHeight - MARGIN_BOTTOM - XP_BAR_HEIGHT;
  const levelY = xpBarY - XP_GAP - LEVEL_TEXT_HEIGHT / 2;
  const y = levelY - LEVEL_TEXT_HEIGHT / 2 - XP_GAP - ACTIVE_BORDER / 2 - ELEMENT_BAR_RADIUS;
  return SPELL_ORDER.map((element, i) => ({ element, x: left + i * step, y, levelY, xpBarY }));
}

/** The top of the elemental spells. */
export function spellsTop(screenWidth: number, screenHeight: number): number {
  return elementBarLayout(screenWidth, screenHeight)[0].y - spellRadius();
}

/** The recall spell: a small ball right of the last elemental spell, with its key in it. */
export const RECALL_RADIUS = 18;
const RECALL_COLOR = "#78909c";

export function recallSpellPosition(screenWidth: number, screenHeight: number): { x: number; y: number } {
  const last = elementBarLayout(screenWidth, screenHeight)[SPELL_ORDER.length - 1];
  return { x: last.x + spellRadius() + GAP + RECALL_RADIUS, y: last.y };
}

/**
 * The buttons of the combat styles: a column of three small balls left of the elemental spells, with the middle one
 * (ranged) exactly next to them, and with their keys left of them. On a touch screen a row, without keys.
 */
export const STYLE_RADIUS = 18;
const STYLE_GAP = 8;
/** Between the column and the first spell (with its wide border). */
const STYLE_MARGIN = 12;
/** Room for the name of a key left of its button. */
const STYLE_KEY_WIDTH = 30;
const STYLE_KEY_GAP = 6;
const STYLE_COLOR = "#455a64";

export function styleButtonPositions(screenWidth: number, screenHeight: number): { style: CombatStyle; x: number; y: number }[] {
  const first = elementBarLayout(screenWidth, screenHeight)[0];
  const x = first.x - spellRadius() - STYLE_MARGIN - STYLE_RADIUS;
  if (touchMode.on) return COMBAT_STYLES.map((style, i) => ({ style, x: x - (COMBAT_STYLES.length - 1 - i) * TOUCH_STYLE_STEP, y: first.y }));
  const middle = (COMBAT_STYLES.length - 1) / 2;
  return COMBAT_STYLES.map((style, i) => ({ style, x, y: first.y + (i - middle) * (STYLE_RADIUS * 2 + STYLE_GAP) }));
}

/** Where all the buttons at the bottom of the screen begin on the left, with the keys of the combat styles. */
export function spellButtonsLeft(screenWidth: number): number {
  return styleButtonPositions(screenWidth, 0)[0].x - STYLE_RADIUS - STYLE_KEY_GAP - STYLE_KEY_WIDTH;
}

/** The combat style of the button under the point (x, y) of the screen, or null. */
export function styleButtonAt(screenWidth: number, screenHeight: number, x: number, y: number): CombatStyle | null {
  return styleButtonPositions(screenWidth, screenHeight).find((b) => Math.hypot(x - b.x, y - b.y) <= STYLE_RADIUS + BORDER)?.style ?? null;
}

/** Draws the buttons of the combat styles; the active one has a wide border. Expects a context in screen coordinates. */
export function drawStyleButtons(ctx: CanvasRenderingContext2D, screenWidth: number, screenHeight: number, active: CombatStyle | null): void {
  ctx.save();
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  styleButtonPositions(screenWidth, screenHeight).forEach((b) => {
    drawSpellBall(ctx, b.x, b.y, STYLE_RADIUS, STYLE_COLOR, b.style === active ? 5 : BORDER);
    drawStyleIcon(ctx, b.style, b.x, b.y, STYLE_RADIUS * 1.5);
    if (touchMode.on) return;
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    const right = b.x - STYLE_RADIUS - STYLE_KEY_GAP;
    ctx.strokeText(keys.label(b.style), right, b.y, STYLE_KEY_WIDTH);
    ctx.fillStyle = "#fff";
    ctx.fillText(keys.label(b.style), right, b.y, STYLE_KEY_WIDTH);
  });
  ctx.restore();
}

/** The spell under the point (x, y) of the screen: an element, "recall", or null. */
export function spellAt(screenWidth: number, screenHeight: number, x: number, y: number): Element | "recall" | null {
  const recall = recallSpellPosition(screenWidth, screenHeight);
  if (Math.hypot(x - recall.x, y - recall.y) <= RECALL_RADIUS + BORDER) return "recall";
  const slot = elementBarLayout(screenWidth, screenHeight).find((s) => Math.hypot(x - s.x, y - s.y) <= spellRadius() + BORDER);
  return slot?.element ?? null;
}

/** Draws the recall spell; `active` while the own player is doing a recall. Expects a context in screen coordinates. */
export function drawRecallSpell(ctx: CanvasRenderingContext2D, screenWidth: number, screenHeight: number, active: boolean): void {
  const { x, y } = recallSpellPosition(screenWidth, screenHeight);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  drawSpellBall(ctx, x, y, RECALL_RADIUS, RECALL_COLOR, active ? 5 : BORDER);
  if (touchMode.on) drawHouse(ctx, x, y);
  else drawKey(ctx, keys.label("recall"), x, y + 1, RECALL_RADIUS * 2 - 6);
  ctx.restore();
}

/** A little house, for the recall to the town. */
function drawHouse(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.beginPath();
  ctx.moveTo(x - 11, y);
  ctx.lineTo(x, y - 10);
  ctx.lineTo(x + 11, y);
  ctx.closePath();
  ctx.rect(x - 7, y, 14, 9);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.fillStyle = "#455a64";
  ctx.fillRect(x - 2, y + 3, 4, 6);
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
  symbol: { dy: -13.5, radius: 17 },
  lock: { dy: 10.5, width: 11, height: 8, shackle: 3.6, scale: 1 },
  key: { dy: 26, size: 18, longSize: 11 },
  /** On the right, its height exactly halfway between the lock and the key; `width` is room for "+50%". */
  matchup: { dx: 18, dy: 18.25, size: 10, width: 23 },
};
/** On a touch screen, where a ball is smaller and has no key: a large symbol with the lock over it, and the matchup at the bottom. */
export const TOUCH_SPELL_PARTS = {
  symbol: { dy: -6, radius: 27 },
  lock: { dy: 4, scale: 1.6 },
  matchup: { dx: 0, dy: 27, size: 22 },
};
const spellParts = () => (touchMode.on ? TOUCH_SPELL_PARTS : SPELL_PARTS);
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

/** The matchup of a spell with the active one, small, green or red. Expects the middle of the spell at (0, 0). */
function drawMatchup(ctx: CanvasRenderingContext2D, percent: number): void {
  const { dx, dy, size } = spellParts().matchup;
  ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#000";
  ctx.strokeText(matchupText(percent), dx, dy);
  ctx.fillStyle = percent > 0 ? MATCHUP_COLORS.strong : MATCHUP_COLORS.weak;
  ctx.fillText(matchupText(percent), dx, dy);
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
  const parts = spellParts();
  /** Draws with the middle of a spell at (0, 0), at its size. */
  const inSpell = (slot: ElementSlot, draw: () => void) => {
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.scale(spellScale(), spellScale());
    draw();
    ctx.restore();
  };
  for (const slot of slots) {
    inSpell(slot, () => {
      drawSpellBall(ctx, 0, 0, ELEMENT_BAR_RADIUS, ELEMENT_COLORS[slot.element], slot.element === active ? ACTIVE_BORDER : BORDER);
      drawSymbolStone(ctx, slot.element, 0, parts.symbol.dy, parts.symbol.radius);
      const growing = unlocking(slot.element)?.phase === "grow";
      if (growing || spellLocked(slot.element, available)) {
        // Darker: the ball and its symbol under a layer of black.
        ctx.beginPath();
        ctx.arc(0, 0, ELEMENT_BAR_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 0, 0, ${LOCKED_SHADE})`;
        ctx.fill();
        if (!growing) {
          ctx.save();
          ctx.translate(0, parts.lock.dy);
          ctx.scale(parts.lock.scale, parts.lock.scale);
          drawLock(ctx, 0, 0);
          ctx.restore();
        }
      }

      if (!touchMode.on) drawKey(ctx, keys.label(slot.element), 0, SPELL_PARTS.key.dy, 50);
      const matchup = active ? matchupPercent(active, slot.element) : 0;
      if (matchup !== 0) drawMatchup(ctx, matchup);
    });

    if (xp) drawXpBar(ctx, slot, xp[slot.element], xpBarAlpha(slot.element), levelLabel);
  }
  // Locks that are being unlocked get bigger than their ball: over all the balls.
  for (const slot of slots) {
    const unlock = unlocking(slot.element);
    if (unlock) inSpell(slot, () => drawUnlocking(ctx, unlock, timeMs));
  }
  ctx.restore();
}

/** The lock of a spell trembling and growing, or bursting into pieces with a flash. Expects the middle of the spell at (0, 0). */
function drawUnlocking(ctx: CanvasRenderingContext2D, { phase, progress }: UnlockPhase, timeMs: number): void {
  ctx.save();
  if (phase === "grow") {
    const pose = lockPose(progress, timeMs);
    // It grows from its own place towards the middle of the ball.
    const { dy, scale } = spellParts().lock;
    ctx.translate(pose.dx, dy * (1 - progress) + pose.dy);
    ctx.rotate(pose.angle);
    ctx.scale(pose.scale * scale, pose.scale * scale);
    drawLock(ctx, 0, 0);
    ctx.restore();
    return;
  }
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
  // On a touch screen there is only room for the level, in the bar.
  const width = XP_BAR_WIDTH * spellScale();
  const height = touchMode.on ? TOUCH_XP_BAR_HEIGHT : XP_BAR_HEIGHT;
  const x = slot.x - width / 2;
  ctx.save();
  ctx.globalAlpha = alpha;

  if (!touchMode.on) {
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.fillStyle = "#000";
    ctx.fillText(`${label} ${progress.level}`, slot.x, slot.levelY);
  }

  ctx.fillStyle = XP_COLORS.background;
  ctx.fillRect(x, slot.xpBarY, width, height);
  ctx.fillStyle = XP_COLORS.fill;
  ctx.fillRect(x, slot.xpBarY, width * progress.fraction, height);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, slot.xpBarY, width, height);

  ctx.font = `bold ${touchMode.on ? 10 : 12}px system-ui, sans-serif`;
  ctx.fillStyle = XP_COLORS.text;
  ctx.fillText(touchMode.on ? `Lv ${progress.level}` : xpBarText(xp), slot.x, slot.xpBarY + height / 2, width - 4); // narrower when there are many digits
  ctx.restore();
}
