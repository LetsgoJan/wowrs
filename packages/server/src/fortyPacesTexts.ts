import { JOREN, MAUD, type Villager } from "@wowrs/shared";
import { say, type Dialog } from "./quests";

/**
 * What is written in "Forty Paces" and what the village says (see Quests in docs/DESIGN.md).
 * People only tell what they saw or did themselves, and not everything of it.
 */

export const THIRTEENTH_LETTER =
  '"Father,\nI hope my last letter did not make you angry. I would rather say the rest to your face than on paper. The sea is calm, and the captain says we"\nThere it stops.';

export const TWELFTH_LETTER =
  '"Father,\nI know what you do with the lamp. I have the books here in front of me: nineteen ships in eleven years, all in the same channel, all on the same sand. I have not told anybody yet. I am coming home to hear it from you. Let the lamp stand until then.\nLinne"';

interface Lines {
  /** In the night of the storm. */
  night: string;
  /** In the village, when they know who lay on the beach. */
  known: string;
  /** On the beach, at the wreck. */
  wreck: string;
}

const LINES: Record<Villager, Lines> = {
  Hilda: {
    night: "Yes, we are wet. All of us. It is raining.",
    known: "His own daughter. And he stood out there all night, with his lamps.",
    wreck: "We gave them all back to the sea this morning. The captain, the boys, all of them. That is how it is done here. Only her he kept. He has her at home.",
  },
  Osric: {
    night: "You should not be out in this. We only went to look at the boats.",
    known: "Nobody drowns here. You have to understand that. Never, not one.",
    wreck: "There was never anybody who drowned before. You can ask them all.",
  },
  Greta: {
    night: "I have soup for twelve men, and nobody came to eat it. Do you want soup?",
    known: "I took him soup. He did not open the door.",
    wreck: "There is always a crew to make soup for. I made soup again today. I do not know why I made soup.",
  },
  Tobias: {
    night: "I said that the wind was turning. I said so! ...I mean, anybody could see that.",
    known: "Do not look at me like that.",
    wreck: "Forty paces. My father always said thirty was enough, but with that wind...",
  },
  Wenna: {
    night: "Ask Joren. Joren knows what we... what happened.",
    known: "We do not talk about it out here.",
    wreck: "Take the other end, will you? And do not listen to Tobias. He talks when he is tired.",
  },
  Pell: {
    night: "What did she carry? The ship. I am only asking.",
    known: "The sand falls dry at noon. I am only saying.",
    wreck: "Flour. Nails. Lamp oil. That is a winter. That is a whole winter.",
  },
  Edda: {
    night: "The channel is narrow, and captains are proud. That is what we always say.",
    known: "I taught her to swim.",
    wreck: "I will carry whatever you give me. But do not ask me to walk over there, where she lay.",
  },
  Corin: {
    night: "Nobody can have come through that. So nobody needs to go and look.",
    known: "Poor man. Poor, poor man. ...Is it true that she is full of flour?",
    wreck: "Of course it is sad. It was sad last year too, and then we were hungry as well.",
  },
};

export function villagerTalks(name: Villager, when: keyof Lines): Dialog {
  const text = LINES[name][when];
  if (name === "Tobias" && when === "wreck") return say(name, text, "Forty paces?", () => say("Wenna", "Tobias. Carry.", "Walk on"));
  return say(name, text, "Walk on");
}

/** Maud and Joren in the night of the storm, to a player that has no letter. */
export const maudAtNight = (): Dialog => say(MAUD, "If you are looking for Aldous: he is with his lamps, on the cape. He is always with his lamps.", "Walk on");
export const jorenAtNight = (): Dialog => say(JOREN, "A ship. Yes. A storm. It happens.", "Walk on");
