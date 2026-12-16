import type { QuestClue, QuestEnding, QuestView } from "@wowrs/shared";
import { STEP, lampsTurned, type FortyPacesState } from "./fortyPacesState";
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
  { from: STEP.letter, text: "On the beach lay a young woman, dead, in shoes for the street. In her coat was a letter that is not finished. Thirteen little gulls are drawn above it." },
  { from: STEP.maud, text: "Aldous cannot read. He counted the gulls twice. At home he has eleven. Maud fetches his letters." },
  { from: STEP.joren, text: "Maud knew that his daughter was coming home. She says that she burned the letter, and that everybody knew." },
  { from: STEP.asked, text: 'Joren told Aldous: "We all knew that it could happen one day."' },
  { from: STEP.wreck, text: "The whole village goes to the Grey Gull with handcarts. Aldous does not." },
  { from: STEP.haul, text: "When I climbed out of the hold, the two lights on the cape did not stand the way they did." },
];

export function journal(s: FortyPacesState): string[] {
  const lines = ENTRIES.filter((e) => e.from <= s.step).map((e) => e.text);
  if (s.attacked) lines.push("When I came back with the crate, the sea walked into the village.");
  if (s.step >= STEP.confession) lines.push("The Tide Warden is gone. So are the voices in the houses, except one.");
  if (s.twelfth) lines.push("Maud told me what she did, and what she did not say. She never burned the letter.");
  if (s.laid) lines.push("Thirteen letters lie in a row at the lamps.");
  if (s.lampBack) lines.push("The low lamp is back on its old spot.");
  if (s.ending) lines.push(ENDINGS[s.ending]);
  return lines;
}

function letters(s: FortyPacesState): QuestClue[] {
  return [
    ...(s.step >= STEP.letter ? [{ title: "The letter with thirteen gulls", text: THIRTEENTH_LETTER }] : []),
    ...(s.twelfth ? [{ title: "The letter with twelve gulls", text: TWELFTH_LETTER }] : []),
  ];
}

export function fortyPacesView(s: FortyPacesState): QuestView {
  return {
    id: "fortyPaces",
    title: "Forty Paces",
    journal: journal(s),
    clues: letters(s),
    done: s.step === STEP.done,
    lampsTurned: lampsTurned(s),
    bodyOnBeach: s.step === STEP.search || s.step === STEP.letter,
    cartOnBeach: s.step === STEP.wreck || (s.step === STEP.haul && !s.attacked),
    lettersAtLamps: s.step < STEP.confession ? 0 : s.laid ? 13 : 12,
    ending: s.ending,
  };
}
