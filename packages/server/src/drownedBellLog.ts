import { STONE_CARVINGS, type QuestClue, type QuestEnding, type QuestView } from "@wowrs/shared";
import { lockClues, verseText } from "./bellPuzzles";
import { ALE_NEEDED, CLUE, STEP, THIEVES, piratesAsleep, type DrownedBellState } from "./drownedBellState";

/**
 * What the quest log tells about "The Drowned Bell" (see Quests in docs/DESIGN.md): a short summary
 * of what the player knows by now. It never tells what to do next.
 */

const AGAIN = "The bell hangs on the cape, and the Tide Warden still has not learned to ignore it.";
const ENDINGS: Record<QuestEnding, string> = {
  justice: "The Tide Warden is beaten. I brought Maren to the town, and everybody knows now who sold the bell.",
  mercy: "The Tide Warden is beaten. I let Maren flee, for a part of her money. Nobody has seen her since.",
};

function piecesLine(s: DrownedBellState): string {
  if (s.pieces.length === THIEVES.length) return "The bell broke in three, and I have all the pieces.";
  const broke = "The bell broke in three. The Goblins, the Crabs and the Crows of the Driftmoor Coast each ran off with a piece.";
  if (s.pieces.length === 0) return broke;
  return `${broke} I got it back from the ${s.pieces.map((i) => THIEVES[i].plural).join(" and the ")}.`;
}

function clapperLines(s: DrownedBellState): string[] {
  if (s.clapper) return ["I have the clapper from the locked room on the wreck."];
  const lines = [
    "The clapper is on the wreck, behind a lock with four symbols. Rackham only knows a part of the order. His crew hid a part in their cove, in the bay west of the cape, and two of them swam home to Bess with the rest.",
  ];
  if (s.clues.includes(CLUE.cove)) lines.push("I found the note in the cove, between the rubbish.");
  if (s.clues.includes(CLUE.pirates)) lines.push("I took the note of the two pirates while they slept. They will not miss it. They will not remember it.");
  else if (s.ale >= ALE_NEEDED) lines.push("The two pirates drank until they fell over. They are fast asleep.");
  else if (s.ale > 0) lines.push(`The two pirates had ${s.ale} ${s.ale === 1 ? "barrel" : "barrels"} of ale from me. They say they are still thirsty.`);
  return lines;
}

/** The summary, as short paragraphs. */
export function journal(s: DrownedBellState): string[] {
  switch (s.step) {
    case STEP.rackham:
      return [
        "Bess, in the pirate outpost, misses her friend Rackham. He sailed to the fishing village on the Grey Gull to buy something, and never came back.",
        "In that same week the bell on the cape disappeared, and the sea monsters came.",
      ];
    case STEP.hungry:
      return ["I found Rackham on the beach, next to both halves of the Grey Gull.", "He is too hungry to talk sense. He wants three pieces of cooked meat."];
    case STEP.wreck:
      return ["Rackham bought the bell of the cape from Maren, in the fishing village. The moment it was sold, the sea monsters came.", piecesLine(s), ...clapperLines(s)];
    case STEP.silent:
      return [
        "The Smith made the bell of the cape whole again, with the clapper inside.",
        "There are scribbles on the inside. He thinks it is the price.",
        ...(s.hung ? ["It hangs in its old frame on the cape."] : []),
      ];
    case STEP.wizard:
      return ["I rang the bell on the cape, and it went clonk. It is whole, but the magic in it is gone.", "A smith cannot help with that."];
    case STEP.stones:
      return [
        "The magic leaked out of the bell. The Wizard says it can come back at the nine old stones, in the forest in the north-west of the Driftmoor Coast.",
        "The bell has to stand in the middle, and the stones want to be touched in the order of his rhyme. After a mistake I have to begin again.",
        ...(s.stones === STONE_CARVINGS.length ? ["All nine stones glow, and the bell hums."] : s.placed ? ["The bell stands in the middle of the circle."] : []),
      ];
    case STEP.bell:
      return [
        "The magic is back in the bell. When it woke, something far away turned over in its sleep.",
        ...(s.hung ? ["It hangs in its frame on the cape."] : []),
      ];
    case STEP.maren:
      return ["The Tide Warden is beaten, and the bell hangs on the cape.", "Maren sold it to Rackham. She wanted to be gone before anybody noticed, but nobody ever saw her leave the fishing village."];
    default:
      return s.ending ? [ENDINGS[s.ending], AGAIN] : [];
  }
}

const CLUE_TITLES = ["What Rackham remembers", "The note from the cove", "The note of the pirates"] as const;

/** Only the clues that can still be of use. */
function clues(s: DrownedBellState): QuestClue[] {
  if (s.step === STEP.wreck && !s.clapper) {
    const texts = lockClues(s.lock);
    return CLUE_TITLES.flatMap((title, i) => (s.clues.includes(i) ? [{ title, text: texts[i] }] : []));
  }
  if (s.step === STEP.stones && s.stones < STONE_CARVINGS.length) return [{ title: "The Wizard's rhyme", text: verseText(s.verse) }];
  return [];
}

export function drownedBellView(s: DrownedBellState): QuestView {
  return {
    id: "drownedBell",
    title: "The Drowned Bell",
    journal: journal(s),
    clues: clues(s),
    done: s.step === STEP.done,
    glowing: s.verse.slice(0, s.stones),
    bellHangs: s.hung,
    bellInCircle: s.placed,
    piratesAsleep: piratesAsleep(s),
    ending: s.ending,
  };
}
