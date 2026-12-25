import { ANCIENT_BRANCH, BALANCED_LEVEL, ELDERGROVE_ANCIENT, ELEMENT_COLORS, levelForXp, type BallState } from "@prymoris/shared";

/**
 * Text above a ball: its name and the level it fights with, e.g. "Goblin (1)": for a player the level of its active
 * element in its active combat style (with balanced levels in the arena that one), for an NPC the level of its element.
 */
export function nameLabel(ball: Pick<BallState, "name" | "element" | "elementLevels" | "friendly" | "style" | "styleXp" | "balanced"> & { totalLevel?: number }): string {
  // A friendly NPC (the Wizard) has no level: just its name.
  if (ball.friendly) return ball.name;
  // The element of the Eldergrove Ancient keeps changing: its total level.
  if (ball.name === ELDERGROVE_ANCIENT) return `${ball.name} (${ball.totalLevel})`;
  if (ball.name === ANCIENT_BRANCH) return "";
  const level = ball.balanced ? BALANCED_LEVEL : ball.styleXp ? levelForXp(ball.styleXp[ball.style][ball.element]) : ball.elementLevels[ball.element];
  return `${ball.name} (${level})`;
}

/** What is left of a label when there is no room for the name: the level, "(1)"; null when it has none. */
export function shortLabel(label: string): string | null {
  return /\(\d+\)$/.exec(label)?.[0] ?? null;
}

/** Width of the dark border around the text of a label, so it can be read on any terrain. */
export const LABEL_BORDER_WIDTH = 4;
export const LABEL_BORDER_COLOR = "#000";

/**
 * How the label is drawn: an NPC's label is in the color of its element (that is how its element
 * shows); a player's label is white (its figure already shows its element), and so is that of a
 * friendly NPC (the Wizard), that has no element. All have a dark border.
 */
export function nameLabelStyle(ball: Pick<BallState, "isNpc" | "element" | "friendly">): { fill: string; border: string } {
  return { fill: ball.isNpc && !ball.friendly ? ELEMENT_COLORS[ball.element] : "#fff", border: LABEL_BORDER_COLOR };
}
