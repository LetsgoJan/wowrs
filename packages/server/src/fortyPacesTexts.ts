import { JOREN, MAUD, type Villager } from "@wowrs/shared";
import { say, type Dialog } from "./quests";

/**
 * What is written in "Forty Paces" and what the village says (see Quests in docs/DESIGN.md).
 * People only tell what they saw or did themselves, and not everything of it.
 */

export const THIRTEENTH_LETTER =
  '"Father,\nI hope my last letter did not make you angry. I would rather tell you the rest face to face than on paper. The sea is calm, and the captain says we"\nIt stops there.';

export const TWELFTH_LETTER =
  '"Father,\nI know what you do with the lamp. I have the books here in front of me: nineteen ships in eleven years, all in the same channel, all on the same sand. I have told nobody yet. I am coming home to hear it from you. Leave the lamp where it is until then.\nLinne"';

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
    night: "Yes, we are wet. All of us. It's raining.",
    known: "His own daughter. And he stood out there all night, with his lamps.",
    wreck: "We gave them all back to the sea this morning. The captain, the boys, all of them. That is how it is done here. All but her. He has her at home.",
  },
  Osric: {
    night: "You shouldn't be out in this. We only went to look at the boats.",
    known: "Nobody drowns here. You have to understand that. Not one, ever.",
    wreck: "Nobody ever drowned before. Ask anybody.",
  },
  Greta: {
    night: "I have soup for twelve men, and nobody came to eat it. Do you want some?",
    known: "I took him soup. He didn't open the door.",
    wreck: "There is always a crew to make soup for. I made soup again today. I don't know why.",
  },
  Tobias: {
    night: "I said the wind was turning. I said so! ...I mean, anybody could see that.",
    known: "Don't look at me like that.",
    wreck: "Forty paces. My father always said thirty was enough, but with that wind...",
  },
  Wenna: {
    night: "Ask Joren. Joren knows what we... what happened.",
    known: "We don't talk about it out here.",
    wreck: "Take the other end, will you? And don't listen to Tobias. He talks when he's tired.",
  },
  Pell: {
    night: "What was she carrying? The ship, I mean. I'm only asking.",
    known: "It's low tide at noon. I'm only saying.",
    wreck: "Flour. Nails. Lamp oil. That's a winter. That's a whole winter.",
  },
  Edda: {
    night: "The channel is narrow, and captains are proud. That's what we always say.",
    known: "I taught her to swim.",
    wreck: "I will carry whatever you give me. But don't ask me to walk over there, where she lay.",
  },
  Corin: {
    night: "Nobody could have come through that. So there's no need to go and look.",
    known: "Poor man. Poor, poor man. ...Is it true that the ship is full of flour?",
    wreck: "Of course it's sad. It was sad last year too, and we were hungry then as well.",
  },
};

export function villagerTalks(name: Villager, when: keyof Lines): Dialog {
  const text = LINES[name][when];
  if (name === "Tobias" && when === "wreck") return say(name, text, "Forty paces?", () => say("Wenna", "Tobias. Carry.", "Walk on"));
  return say(name, text, "Walk on");
}

/** Maud and Joren in the night of the storm, to a player that has no letter. */
export const maudAtNight = (): Dialog => say(MAUD, "If you're looking for Aldous, he's with his lamps, on the cape. He's always with his lamps.", "Walk on");
export const jorenAtNight = (): Dialog => say(JOREN, "A ship, yes. A storm. It happens.", "Walk on");
