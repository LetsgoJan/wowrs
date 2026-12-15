import { PIRATE, countItem, removeItem } from "@wowrs/shared";
import type { Ball } from "./ball";
import { lockClues } from "./bellPuzzles";
import { ALE_NEEDED, CLUE, STEP, piratesAsleep, type DrownedBellState } from "./drownedBellState";
import { inventoryOf } from "./jobs";
import { say, type Dialog } from "./quests";

/**
 * The two pirates of "The Drowned Bell" that know a part of the code (see Quests in docs/DESIGN.md).
 * They want ale, and more ale, until they fall asleep and the player can take their note.
 */

/** What they say when they have drunk this much, and what they say when the player comes back after that. */
export const ALE_STAGES: readonly { from: number; text: string; waits: string }[] = [
  {
    from: 1,
    text: "To Rackham! May his next ship have a bottom. Now, the code. It is on the tip of my tongue. One more barrel and it slides right off.",
    waits: "The code, yes. Still on the tip of my tongue.",
  },
  {
    from: 4,
    text: "Aaah. That first one was only to rinse. What did you want to know?",
    waits: "We were just talking about you! About your ale, mostly.",
  },
  {
    from: 8,
    text: "(They sing you a long song about a herring. Singing, they explain, makes thirsty.)",
    waits: "Did you bring something to drink?",
  },
  {
    from: 12,
    text: "The code is coming back. Slowly. Like the tide. Keep it coming.",
    waits: "More ale. Then the code.",
  },
  {
    from: 16,
    text: "I love you. I make you admiral. Kneel. No, I will kneel. No, I will sit. Admiral, your first order is: more ale.",
    waits: "Admiral on deck! Permission to be thirsty, admiral?",
  },
  {
    from: 20,
    text: "Psst. The code. I will tell you now. It is... it is... One more. Then I will remember.",
    waits: "It comes back to me when I drink.",
  },
  {
    from: 24,
    text: "Hold on to something, the ishland is moving! Shomebody has to drink on the other shide, or we tip over!",
    waits: "We are shtill tipping, admiral. One more barrel. For balanshe.",
  },
  {
    from: ALE_NEEDED,
    text: "One more and I tell you ev... everyth...\n(One falls against the other, and the other falls against nothing. Together they snore like a sawmill in a storm.)",
    waits: "Zzz... left, gull, left... zzz.",
  },
];

const stageAt = (ale: number) => ALE_STAGES.filter((s) => ale >= s.from).at(-1);

/** Do the pirates still have something the player wants? */
function knowSomething(s: DrownedBellState): boolean {
  return s.step === STEP.wreck && !s.clues.includes(CLUE.pirates);
}

/** Can the player take the note now? */
export function canSteal(s: DrownedBellState): boolean {
  return knowSomething(s) && piratesAsleep(s);
}

function takeNote(s: DrownedBellState): Dialog {
  s.clues.push(CLUE.pirates);
  return say(
    "A sleeping pirate",
    `In his pockets: nothing of use. In his hat: a note:\n${lockClues(s.lock)[CLUE.pirates]}`,
    "Take it, and tiptoe away",
  );
}

/** They drink what the player has with them, with a page for everything that comes of it. */
function drink(player: Ball, s: DrownedBellState): Dialog | null {
  const inventory = inventoryOf(player);
  const before = s.ale;
  while (knowSomething(s) && s.ale < ALE_NEEDED && removeItem(inventory, "barrelOfAle")) s.ale++;
  if (s.ale === before) return null;
  const pages = ALE_STAGES.filter((stage) => stage.from > before && stage.from <= s.ale).map((stage) => stage.text);
  if (pages.length === 0) pages.push("Gone already? Is there no more?");
  const page = (i: number): Dialog =>
    i < pages.length - 1 ? say(PIRATE, pages[i], "Pour another one", () => page(i + 1)) : say(PIRATE, pages[i], s.ale < ALE_NEEDED ? "Sigh" : "Wait until it is quiet");
  return page(0);
}

function askForAle(player: Ball, s: DrownedBellState, text: string): Dialog {
  return {
    speaker: PIRATE,
    text,
    options: [
      ...(countItem(inventoryOf(player), "barrelOfAle") > 0 ? [{ text: "Give them the ale.", choose: () => drink(player, s) }] : []),
      {
        text: "How much more do you need?",
        choose: () => say(PIRATE, "How much? One! Just one. And then we see. The Brewer in the town makes a good one."),
      },
      { text: "Later." },
    ],
  };
}

/** What happens when the player talks to one of them; null: they have nothing special to say. */
export function piratesTalk(player: Ball, s: DrownedBellState): Dialog | null {
  if (canSteal(s)) return takeNote(s);
  if (piratesAsleep(s)) return say(PIRATE, stageAt(s.ale)!.waits, "Let them sleep");
  if (!knowSomething(s)) {
    return s.step >= STEP.maren && s.ale >= ALE_NEEDED ? say(PIRATE, "Not so loud! Who hung that bell there? Right next to my head? ...Have we met? You look like an admiral.") : null;
  }
  const stage = stageAt(s.ale);
  if (stage) return askForAle(player, s, stage.waits);
  return say(PIRATE, "The Grey Gull? Never heard of her. Never heard of a lock, either. And certainly not of one with four symbols.", "Rackham sent me", () =>
    askForAle(player, s, "Rackham lives? Ha! Well, the code, let me think. No. It is gone. My memory dries out when the rest of me does. A barrel of ale might help."),
  );
}
