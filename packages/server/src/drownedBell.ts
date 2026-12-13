import {
  CHEST_SYMBOLS,
  CORVIN,
  CORVIN_PLACE,
  MAREN,
  MAREN_PLACE,
  TALK_HINT,
  VILLAGE_DOORS,
  type QuestClue,
  type QuestView,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import { isSelection, logbookPages, shuffled } from "./bellPuzzles";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";

/** The quest "The Drowned Bell" (see Quests in docs/DESIGN.md). */

/** The places of the steps in STEPS. */
export const STEP = { light: 0, doors: 1, corvin: 2 } as const;

export interface DrownedBellState {
  /** The step the player is at: an index in STEPS, or STEPS.length when the quest is done. */
  step: number;
  /** The houses where the player knocked (indexes in VILLAGE_DOORS). */
  doors: number[];
  /** The order of the symbols that opens the chest (indexes in CHEST_SYMBOLS). */
  lock: number[];
}

export function startDrownedBell(random: () => number): DrownedBellState {
  // The first step, the talk with Maren, is done.
  return { step: STEP.doors, doors: [], lock: shuffled(CHEST_SYMBOLS.length, random) };
}

/** Reads a saved state; undefined when it is missing or not right. */
export function parseDrownedBell(raw: unknown): DrownedBellState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const s = raw as Partial<DrownedBellState>;
  if (!Number.isInteger(s.step) || s.step! < 0 || s.step! > STEPS.length) return undefined;
  if (!isSelection(s.lock, CHEST_SYMBOLS.length, CHEST_SYMBOLS.length)) return undefined;
  if (!Array.isArray(s.doors) || !isSelection(s.doors, VILLAGE_DOORS.length, s.doors.length)) return undefined;
  return { step: s.step!, doors: s.doors, lock: s.lock };
}

/** What is behind each door: the page of the logbook there (an index in logbookPages), and what the player sees. */
const HOUSES: readonly { name: string; page: number | null; text: string }[] = [
  {
    name: "The net maker's house",
    page: 0,
    text: "Nobody answers. The door gives way. The table is still set for four, and the plates are white with salt. Under a torn net lies a page of a child's logbook:",
  },
  {
    name: "The baker's house",
    page: null,
    text: "Nobody answers. Through the window you see an oven with thirty loaves in it, as hard as stone. Somebody scratched a line in the wall for every day without fish. There are ninety-one.",
  },
  {
    name: "The boat builder's house",
    page: 1,
    text: "Nobody answers. Inside, a boat stands half finished, and its ribs are wet. It has not rained for weeks. A page is nailed to the mast:",
  },
  {
    name: "The widow's house",
    page: null,
    text: "Nobody answers, but you hear somebody breathe. Then you see that it is the tide, coming and going under the floor.",
  },
  {
    name: "The schoolmaster's house",
    page: 2,
    text: "Nobody answers. Nine small coats hang by the door. On the blackboard stands one word, written over and over: LISTEN. Behind it hides a page:",
  },
];

interface Step {
  title: string;
  objective: string;
  tasks?(state: DrownedBellState): { text: string; done: boolean }[];
  actions(quest: DrownedBell, player: Ball, state: DrownedBellState): QuestAction[];
}

const STEPS: readonly Step[] = [
  {
    title: "A Light in the Window",
    objective: "Talk to Maren in the fishing village.",
    actions: () => [],
  },
  {
    title: "Five Doors",
    objective: "Knock on the doors of the five empty houses of the fishing village. Somebody must have written down what happened that night.",
    tasks: (s) => HOUSES.map((h, i) => ({ text: h.name, done: s.doors.includes(i) })),
    actions: (quest, _player, s) =>
      VILLAGE_DOORS.map((place, i) => ({ place, hint: "Press E to knock", act: () => quest.knock(s, i) })),
  },
  {
    title: "The Thirsty Dead",
    objective: "The Grey Gull took the bell of the village on board that night. Her wreck lies on the beach east of the cape. Look for anybody who sailed on her.",
    actions: () => [],
  },
];

function clues(s: DrownedBellState): QuestClue[] {
  const pages = logbookPages(s.lock);
  return HOUSES.flatMap((h, i) => (h.page !== null && s.doors.includes(i) ? [{ title: `Logbook page: ${h.name}`, text: pages[h.page] }] : []));
}

export function drownedBellView(s: DrownedBellState): QuestView {
  const step = STEPS[s.step] as Step | undefined;
  return {
    id: "drownedBell",
    title: "The Drowned Bell",
    step: s.step + 1,
    steps: STEPS.length,
    stepTitle: step?.title ?? "Done",
    objective: step?.objective ?? "",
    tasks: step?.tasks?.(s) ?? [],
    clues: clues(s),
    done: !step,
    finished: STEPS.slice(0, s.step).map((x) => x.title),
    glowing: [],
    bellHangs: false,
    ending: null,
  };
}

export class DrownedBell implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {
    this.world.spawnFriendly(MAREN, MAREN_PLACE.x, MAREN_PLACE.y);
    this.world.spawnFriendly(CORVIN, CORVIN_PLACE.x, CORVIN_PLACE.y);
  }

  actions(player: Ball): QuestAction[] {
    const state = player.quests?.drownedBell;
    const step = state && (STEPS[state.step] as Step | undefined);
    return [
      ...(state && step ? step.actions(this, player, state) : []),
      { place: MAREN_PLACE, hint: TALK_HINT, act: () => (state ? this.marenWaits() : this.marenAsks(player)) },
      { place: CORVIN_PLACE, hint: TALK_HINT, act: () => say(CORVIN, "The ghost of a sailor looks right through you, at the sea. He does not seem to hear you.", "Leave him") },
    ];
  }

  /** Maren tells what happened and asks for help. */
  private marenAsks(player: Ball): Dialog {
    return say(MAREN, "A visitor. We have not had one for thirty years. I say 'we', but I am the only one left. One night the whole village was gone: every bed empty, every door closed.", "What happened?", () =>
      say(MAREN, "That night somebody stole our bell. It hung on the cape, and it was rung for every ship. Now it lies on the bottom of the sea, and still, when the fog comes in, I hear it ring.", "What do you want from me?", () => ({
        speaker: MAREN,
        text: "Find out who took the bell, and bring it back. It is no work for a beginner: what lives on this coast bites. Come back when you are strong (an average level of 20 or more), or begin now, if you dare.",
        options: [
          {
            text: "I will find your bell.",
            choose: () => {
              (player.quests ??= {}).drownedBell = startDrownedBell(this.world.random);
              return say(MAREN, "Then begin with the houses. Five doors. Knock on all of them, the dead are easily offended. (Press Q to open your quest log.)", "I will");
            },
          },
          { text: "Not now." },
        ],
      })),
    );
  }

  private marenWaits(): Dialog {
    return say(MAREN, "Have you found it? No. I would have heard it. Go on, please. The fog is coming in again.");
  }

  knock(s: DrownedBellState, house: number): Dialog {
    const { name, page, text } = HOUSES[house];
    if (!s.doors.includes(house)) s.doors.push(house);
    const last = s.step === STEP.doors && s.doors.length === HOUSES.length;
    if (last) s.step = STEP.corvin;
    const found = page === null ? text : `${text} ${logbookPages(s.lock)[page]}`;
    if (!last) return say(name, found, "Close the door");
    return say(name, found, "Close the door", () =>
      say("Five doors", "That was the last one. Every page tells of the same night, and of the same ship: the Grey Gull. Her wreck still lies on the beach, east of the cape.", "Go on"),
    );
  }
}
