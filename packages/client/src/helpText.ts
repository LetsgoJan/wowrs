import { ELEMENTS, ELEMENT_ADVANTAGES, JOBS, POTION_HEAL_PERCENT, RECALL_MS, REGEN_DELAY_MS, type Element } from "@wowrs/shared";

/** The basics of the game, for the help window (see Menu in docs/DESIGN.md). Numbers come from the game rules. */

export interface HelpSection {
  title: string;
  lines: string[];
}

/** The elements in a circle: each is strong against (+50% damage) the next one, and the last against the first. */
export function elementCircle(): Element[] {
  const circle: Element[] = [ELEMENTS[0]];
  for (;;) {
    const next = ELEMENT_ADVANTAGES[circle[circle.length - 1]].strong;
    if (circle.includes(next)) return circle;
    circle.push(next);
  }
}

const lowestJobLevel = Math.min(...Object.values(JOBS).map((j) => j.requiredLevel));
const circle = elementCircle();

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    title: "Fighting",
    lines: [
      "Touch a creature to fight it. You both lose health until one of you dies or you walk away.",
      "The damage you deal gives XP to your active element. A higher level means more attack and more health.",
      `After ${REGEN_DELAY_MS / 1000} seconds without damage your health slowly comes back, also while you walk.`,
      "When you die you keep your levels, items and coins, and start again in the town.",
    ],
  },
  {
    title: "Elements",
    lines: [
      `Each element is strong against the next: ${[...circle, circle[0]].join(" > ")}.`,
      "The elemental spells at the bottom of the screen switch your element. They are locked until you touch their altar in Frelyord, but near a Wizard you can use them all.",
    ],
  },
  {
    title: "Jobs and coins",
    lines: [
      `Every element has a job in or around the town, from level ${lowestJobLevel}. Talk to the Fisher, the Smith and the others: they explain their work.`,
      "Jobs give XP and items. Hand in the items next to the one who gave you the job, for coins.",
    ],
  },
  {
    title: "Quests",
    lines: ["Bess, in the pirate outpost on the island off the Driftmoor Coast, south of the town, needs help. Your quest log (Q) keeps what you found out, but what to do with it is up to you. Come with an average level of 20 or more: sea monsters have taken the fishing village. On the road past it you are safe."],
  },
  {
    title: "The Wizard",
    lines: [
      `The Wizard in the middle of the town sells health potions (they heal ${POTION_HEAL_PERCENT}%) and a teleport scroll.`,
      "With the scroll you can travel to Frelyord, a much bigger and more dangerous land.",
      `To get back to the town from anywhere, press B and stand still for ${RECALL_MS / 1000} seconds. Damage stops it.`,
    ],
  },
];

export const HELP_KEYS: readonly { keys: string; does: string }[] = [
  { keys: "W A S D", does: "Walk" },
  { keys: "1 - 7", does: "Switch element" },
  { keys: "E", does: "Talk, work, trade" },
  { keys: "T", does: "Teleport, near a Wizard" },
  { keys: "B", does: "Recall to the town" },
  { keys: "Tab", does: "Inventory and coins" },
  { keys: "Click", does: "Use an item or a spell" },
  { keys: "Shift + click", does: "Throw an item away" },
  { keys: "Q", does: "Quest log" },
  { keys: "I (hold)", does: "See all your levels" },
  { keys: "Enter", does: "Chat" },
];
