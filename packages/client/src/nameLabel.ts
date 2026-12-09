import { ELEMENT_COLORS, type BallState } from "@wowrs/shared";

/** Text above a ball: its name and the level of its active element, e.g. "Goblin (1)". */
export function nameLabel(ball: Pick<BallState, "name" | "element" | "elementLevels" | "friendly">): string {
  // A friendly NPC (the Wizard) has no level: just its name.
  if (ball.friendly) return ball.name;
  return `${ball.name} (${ball.elementLevels[ball.element]})`;
}

/** Width of the dark border around the text of an NPC's label, so it can be read on any terrain. */
export const LABEL_BORDER_WIDTH = 4;
export const LABEL_BORDER_COLOR = "#000";

/**
 * How the label is drawn: an NPC's label is in the color of its element (that is how its element
 * shows) with a dark border; a player's label is black without a border (its figure already
 * shows its element). A friendly NPC (the Wizard) has no element: its label is white with the border.
 */
export function nameLabelStyle(ball: Pick<BallState, "isNpc" | "element" | "friendly">): { fill: string; border: string | null } {
  if (ball.friendly) return { fill: "#fff", border: LABEL_BORDER_COLOR };
  return ball.isNpc ? { fill: ELEMENT_COLORS[ball.element], border: LABEL_BORDER_COLOR } : { fill: "#000", border: null };
}
