import { ELEMENT_COLORS, type BallState } from "@wowrs/shared";

/** Text above a ball: its name and the level of its active element, e.g. "Goblin (1)". */
export function nameLabel(ball: Pick<BallState, "name" | "element" | "elementLevels">): string {
  return `${ball.name} (${ball.elementLevels[ball.element]})`;
}

/** Width of the dark border around the text of an NPC's label, so it can be read on any terrain. */
export const LABEL_BORDER_WIDTH = 4;
export const LABEL_BORDER_COLOR = "#000";

/**
 * How the label is drawn: an NPC's label is in the color of its element (that is how its element
 * shows) with a dark border; a player's label is black without a border (its figure already
 * shows its element).
 */
export function nameLabelStyle(ball: Pick<BallState, "isNpc" | "element">): { fill: string; border: string | null } {
  return ball.isNpc ? { fill: ELEMENT_COLORS[ball.element], border: LABEL_BORDER_COLOR } : { fill: "#000", border: null };
}
