import { ELEMENTS, type Element } from "./elements";
import { levelForXp } from "./levels";
import { perElement, type PerElement } from "./stats";

/**
 * Combat styles (see Combat styles in docs/DESIGN.md): every player fights in melee, ranged or magic, and has a level
 * for every element in every style. Melee beats ranged, ranged beats magic, magic beats melee.
 */

export const COMBAT_STYLES = ["melee", "ranged", "magic"] as const;
export type CombatStyle = (typeof COMBAT_STYLES)[number];

export function isCombatStyle(value: unknown): value is CombatStyle {
  return (COMBAT_STYLES as readonly unknown[]).includes(value);
}

/** The XP of a player per combat style and element. */
export type StyleXp = Record<CombatStyle, PerElement>;
export type StyleLevels = Record<CombatStyle, PerElement>;

export function emptyStyleXp(): StyleXp {
  return { melee: perElement(0), ranged: perElement(0), magic: perElement(0) };
}

export function cloneStyleXp(xp: StyleXp): StyleXp {
  return { melee: { ...xp.melee }, ranged: { ...xp.ranged }, magic: { ...xp.magic } };
}

/** The level of every element in every style. */
export function styleLevels(xp: StyleXp): StyleLevels {
  const of = (style: CombatStyle) => Object.fromEntries(ELEMENTS.map((e) => [e, levelForXp(xp[style][e])])) as PerElement;
  return { melee: of("melee"), ranged: of("ranged"), magic: of("magic") };
}

/** The element level of a player: the highest of the three levels of each element. */
export function bestElementLevels(xp: StyleXp): PerElement {
  const levels = styleLevels(xp);
  return Object.fromEntries(ELEMENTS.map((e) => [e, Math.max(...COMBAT_STYLES.map((s) => levels[s][e]))])) as PerElement;
}

/** The XP of every element, its three styles together. */
export function xpPerElement(xp: StyleXp): PerElement {
  return Object.fromEntries(ELEMENTS.map((e) => [e, COMBAT_STYLES.reduce((sum, s) => sum + xp[s][e], 0)])) as PerElement;
}

/** The total level of a player: the sum of all 21 levels. */
export function styleTotalLevel(xp: StyleXp): number {
  const levels = styleLevels(xp);
  return COMBAT_STYLES.reduce((sum, s) => sum + ELEMENTS.reduce((t, e) => t + levels[s][e], 0), 0);
}

/** The weight of the active style in the attack, and of each of the two others. */
export const ACTIVE_STYLE_WEIGHT = 0.6;
export const OTHER_STYLE_WEIGHT = 0.2;

/** The levels that make the attack: 60% of the active style of the active element, 20% of each other style of it. */
export function styleAttackLevel(levels: StyleLevels, element: Element, style: CombatStyle): number {
  return COMBAT_STYLES.reduce((sum, s) => sum + levels[s][element] * (s === style ? ACTIVE_STYLE_WEIGHT : OTHER_STYLE_WEIGHT), 0);
}

/** Who has this style deals STYLE_BONUS times the damage to who has the style it beats. */
export const STYLE_BONUS = 1.3;
const BEATS: Record<CombatStyle, CombatStyle> = { melee: "ranged", ranged: "magic", magic: "melee" };

export function styleBeats(attacker: CombatStyle, target: CombatStyle): boolean {
  return BEATS[attacker] === target;
}

export function styleDamageMultiplier(attacker: CombatStyle, target: CombatStyle): number {
  return styleBeats(attacker, target) ? STYLE_BONUS : 1;
}

/** The combat triangle in words ({...}: the keys, that the client fills in), for next to its picture. */
export const TRIANGLE_TEXT = `Melee beats ranged, ranged beats magic, and magic beats melee. The style that beats the other does ${Math.round((STYLE_BONUS - 1) * 100)}% more damage. Switch with {melee} (melee), {ranged} (ranged) and {magic} (magic).`;

/**
 * Projectiles of ranged and magic: how big and fast, how often (ms between two shots), how far from the middle of the
 * shooter they fly, and how close an NPC comes to shoot. With the radii of a projectile and a target (26 at most) a hit
 * is always within 300 of the shooter: within every leash range, so an NPC can always come for who shoots at it. The
 * Dragon shoots twice as far (its shootingRangeFactor), and its leash range is long enough for that.
 */
export const PROJECTILES: Record<Exclude<CombatStyle, "melee">, { radius: number; speed: number; intervalMs: number; range: number; npcDistance: number }> = {
  ranged: { radius: 3, speed: 700, intervalMs: 250, range: 260, npcDistance: 230 },
  magic: { radius: 9, speed: 300, intervalMs: 1000, range: 220, npcDistance: 200 },
};

/** While shooting a player walks this much slower (%). */
export const SHOOTING_SLOW_PERCENT = 30;

export function shoots(style: CombatStyle): style is "ranged" | "magic" {
  return style !== "melee";
}

/** "Fire ranged" */
export function styleSkillName(element: Element, style: CombatStyle): string {
  return `${element.charAt(0).toUpperCase()}${element.slice(1)} ${style}`;
}

/** XP in melee only (how XP was saved before there were combat styles). */
export function meleeOnly(xp: PerElement): StyleXp {
  return { melee: { ...xp }, ranged: perElement(0), magic: perElement(0) };
}

/** The same XP in all three combat styles. */
export function allStyles(xp: PerElement): StyleXp {
  return { melee: { ...xp }, ranged: { ...xp }, magic: { ...xp } };
}
