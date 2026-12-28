import type { QuestClue, QuestEnding, QuestView } from "@prymoris/shared";
import { STEP, type FortyPacesState } from "./fortyPacesState";
import { THIRTEENTH_LETTER, TWELFTH_LETTER } from "./fortyPacesTexts";

/**
 * What the quest log tells about "Forty Paces" (see Quests in docs/DESIGN.md): what the player saw
 * and heard. It draws no conclusions and never tells what to do next.
 */

const ENDINGS: Record<QuestEnding, string> = {
  treasure: "I have the chest of the village. If anybody asks, there was a storm.",
  death: "Nobody is left in the village.",
};

/** What happened, with the first step at which the player knows it. */
const ENTRIES: readonly { from: number; text: string }[] = [
  {
    from: STEP.search,
    text: "The Grey Gull lies broken on the beach of the Driftmoor Coast. Aldous keeps the two lamps on the cape. He cannot leave them, and he wants to know whether anybody is alive.",
  },
  { from: STEP.letter, text: "On the beach lay a young woman, dead, in fancy shoes. In her coat was an unfinished letter. A row of little gulls is drawn above it." },
  { from: STEP.maud, text: "Aldous cannot read. He counted the gulls twice. At home he has eleven. Maud fetches his letters." },
  { from: STEP.joren, text: "I read another letter to Aldous, with twelve gulls. Maud had it in her apron. She says that everybody knew." },
  { from: STEP.asked, text: 'Joren told Aldous: "We all knew it could happen one day."' },
  { from: STEP.wreck, text: "The whole village goes to the Grey Gull with handcarts. Aldous does not." },
  { from: STEP.haul, text: "When I climbed out of the hold, somebody far away called names over the water, one after the other." },
];

export function journal(s: FortyPacesState): string[] {
  const lines = ENTRIES.filter((e) => e.from <= s.step).map((e) => e.text);
  if (s.step >= STEP.maud && s.linne !== "beach") lines.splice(3, 0, "Aldous left his lamps. He carried the young woman from the beach to his house.");
  if (s.attacked) lines.push("We came home with the crates, and the sea walked into the village. They ran at it, and did not come back. Maud bolted her door.");
  if (s.step >= STEP.confession) lines.push("The Tide Warden is gone. It is quiet in the houses, except in one.");
  if (s.confessed) lines.push("Maud told me what she did, and what she did not say.");
  if (s.ending) lines.push(ENDINGS[s.ending]);
  return lines;
}

function letters(s: FortyPacesState): QuestClue[] {
  return [
    ...(s.step >= STEP.letter ? [{ title: "The unfinished letter", text: THIRTEENTH_LETTER }] : []),
    ...(s.step >= STEP.joren ? [{ title: "The letter with twelve gulls", text: TWELFTH_LETTER }] : []),
  ];
}

export function fortyPacesView(s: FortyPacesState): QuestView {
  return {
    id: "fortyPaces",
    title: "Forty Paces",
    journal: journal(s),
    clues: letters(s),
    done: s.step === STEP.done,
    bodyOnBeach: s.step <= STEP.maud && s.linne === "beach",
    bodyCarried: s.linne === "carried",
    cartOnBeach: s.step === STEP.wreck || (s.step === STEP.haul && !s.attacked),
    lettersAtLamps: s.step >= STEP.confession,
    wardenBeaten: s.step >= STEP.confession,
    ending: s.ending,
  };
}
