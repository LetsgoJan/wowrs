import {
  CHEST_PLACE,
  CHEST_SYMBOLS,
  INVENTORY_FULL,
  NPC_TYPES,
  STONE_CARVINGS,
  addItem,
  countItem,
  freeSlots,
  removeItem,
  zoneAt,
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
import { isSelection, logbookPages, shuffled, verseText } from "./bellPuzzles";
import { inventoryOf } from "./jobs";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";

/** The quest "The Drowned Bell" (see Quests in docs/DESIGN.md). */

/** The places of the steps in STEPS. */
export const STEP = { light: 0, doors: 1, corvin: 2, thieves: 3, chest: 4, smith: 5 } as const;

/** The creatures that each have a piece of the clapper, and where they live. */
export const THIEVES = [
  { name: "Goblin", text: "A piece from the Goblins on the moor" },
  { name: "Crab", text: "A piece from the Crabs on the beaches" },
  { name: "Crow", text: "A piece from the Crows on the cape" },
] as const;
/** The chance that a thief has its piece with it. */
export const PIECE_CHANCE = 1 / 3;

/** A wrong order on the chest calls Crabs, at these places from the chest (units). */
export const AMBUSH = [
  { x: 40, y: 30 },
  { x: -20, y: 50 },
] as const;
/** The Crabs of an ambush are gone when there is no player this near to them. */
const AMBUSH_RANGE = 600;

export interface DrownedBellState {
  /** The step the player is at: an index in STEPS, or STEPS.length when the quest is done. */
  step: number;
  /** The houses where the player knocked (indexes in VILLAGE_DOORS). */
  doors: number[];
  /** The order of the symbols that opens the chest (indexes in CHEST_SYMBOLS). */
  lock: number[];
  /** The thieves whose piece of the clapper the player has (indexes in THIEVES). */
  pieces: number[];
  /** The order to touch the stones in (indexes in STONE_CARVINGS). */
  verse: number[];
}

export function startDrownedBell(random: () => number): DrownedBellState {
  // The first step, the talk with Maren, is done.
  return {
    step: STEP.doors,
    doors: [],
    lock: shuffled(CHEST_SYMBOLS.length, random),
    pieces: [],
    verse: shuffled(STONE_CARVINGS.length, random),
  };
}

/** Reads a saved state; undefined when it is missing or not right. */
export function parseDrownedBell(raw: unknown): DrownedBellState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const s = raw as Partial<DrownedBellState>;
  if (!Number.isInteger(s.step) || s.step! < 0 || s.step! > STEPS.length) return undefined;
  if (!isSelection(s.lock, CHEST_SYMBOLS.length, CHEST_SYMBOLS.length)) return undefined;
  if (!Array.isArray(s.doors) || !isSelection(s.doors, VILLAGE_DOORS.length, s.doors.length)) return undefined;
  if (!Array.isArray(s.pieces) || !isSelection(s.pieces, THIEVES.length, s.pieces.length)) return undefined;
  if (!isSelection(s.verse, STONE_CARVINGS.length, STONE_CARVINGS.length)) return undefined;
  return { step: s.step!, doors: s.doors, lock: s.lock, pieces: s.pieces, verse: s.verse };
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
    tasks: () => [{ text: "Bring Corvin a barrel of ale (the Brewer in the town teaches how to brew it)", done: false }],
    actions: (quest, player, s) => [{ place: CORVIN_PLACE, hint: TALK_HINT, act: () => quest.corvinThirsts(player, s) }],
  },
  {
    title: "Three Thieves",
    objective: "The clapper of the bell broke into three pieces on the rocks, and the creatures of the Driftmoor Coast took them. Defeat them until you have all three; not every one of them has a piece.",
    tasks: (s) => THIEVES.map((t, i) => ({ text: t.text, done: s.pieces.includes(i) })),
    actions: () => [],
  },
  {
    title: "The Smugglers' Chest",
    objective: "Open the chest in the hidden cove, in the bay west of the cape. The way in is on the land side. The pages of the logbook tell the order of the symbols. A wrong order wakes what sleeps in the sand.",
    actions: (quest, player, s) => [{ place: CHEST_PLACE, hint: "Press E to turn the dials", act: () => quest.openChest(player, s) }],
  },
  {
    title: "The Smith",
    objective: "The Smith in the town can forge the clapper again.",
    actions: () => [],
  },
];

function clues(s: DrownedBellState): QuestClue[] {
  const pages = logbookPages(s.lock);
  const found = HOUSES.flatMap((h, i) => (h.page !== null && s.doors.includes(i) ? [{ title: `Logbook page: ${h.name}`, text: pages[h.page] }] : []));
  if (s.step > STEP.chest) found.push({ title: "The contract: a verse on the back", text: verseText(s.verse) });
  return found;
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

/** What Corvin says when he does not need anything. */
function corvinTalks(s: DrownedBellState | undefined): Dialog {
  if (!s || s.step < STEP.corvin) return say(CORVIN, "The ghost of a sailor looks right through you, at the sea. He does not seem to hear you.", "Leave him");
  return say(CORVIN, "The pieces of the clapper: Goblins on the moor, Crabs on the beaches, Crows on the cape. And the chest is in the hidden cove, west of the cape. Good ale, that was.");
}

export class DrownedBell implements Quest {
  /** The Crabs of ambushes that are still there. */
  private ambushers: string[] = [];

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
      { place: CORVIN_PLACE, hint: TALK_HINT, act: () => corvinTalks(state) },
    ];
  }

  /** A thief that is defeated can have its piece of the clapper with it, for every player that fought it. */
  defeated(npc: Ball, players: readonly Ball[]): void {
    const thief = THIEVES.findIndex((t) => t.name === npc.name);
    if (thief < 0 || zoneAt("town", npc.x, npc.y)?.name !== "Driftmoor Coast") return;
    for (const player of players) {
      const s = player.quests?.drownedBell;
      if (s?.step !== STEP.thieves || s.pieces.includes(thief) || this.world.random() >= PIECE_CHANCE) continue;
      if (!addItem(inventoryOf(player), "clapperPiece")) {
        this.world.tell(player.id, { type: "notice", text: `The ${npc.name} had a piece of the clapper, but your inventory is full.` });
        continue;
      }
      s.pieces.push(thief);
      const left = THIEVES.length - s.pieces.length;
      if (left === 0) s.step = STEP.chest;
      this.world.tell(player.id, {
        type: "questNews",
        text: left === 0 ? "The last piece of the clapper! Now the chest in the hidden cove." : `You found a piece of the clapper. ${left} to go.`,
      });
    }
  }

  tick(_dtMs: number): void {
    this.ambushers = this.ambushers.filter((id) => {
      const crab = this.world.ball(id);
      if (crab && this.world.playersNear(crab, AMBUSH_RANGE).length === 0) this.world.remove(id);
      return this.world.ball(id) !== undefined;
    });
  }

  /** Corvin only talks for a barrel of ale. */
  corvinThirsts(player: Ball, s: DrownedBellState): Dialog {
    const hasAle = countItem(inventoryOf(player), "barrelOfAle") > 0;
    const give = () => {
      if (s.step !== STEP.corvin || !removeItem(inventoryOf(player), "barrelOfAle")) return null;
      s.step = STEP.thieves;
      return this.corvinRemembers();
    };
    return {
      speaker: CORVIN,
      text: "Corvin, first mate of the Grey Gull. Drowned, as you see. Thirty years with my mouth full of salt water... You want to know about the bell? Bring me a barrel of ale, and I will remember everything.",
      options: hasAle ? [{ text: "Give him a barrel of ale.", choose: give }, { text: "Not now." }] : [{ text: "I will find you some." }],
    };
  }

  private corvinRemembers(): Dialog {
    return say(CORVIN, "Ahh. It runs right through me, but it tastes of home. Yes, we had the bell. We did not steal it. It was sold to us, at night, by somebody from the village. A signature, a seal, a bag of coins.", "Who sold it?", () =>
      say(CORVIN, "No. I gave my word, and a dead man has nothing else left. Read it yourself: the contract lies in our chest, in the hidden cove west of the cape, and the bell with it.", "And what happened then?", () =>
        say(CORVIN, "We were not a mile out when the sea stood up. The ship broke, and the clapper broke on the rocks, in three pieces. The Goblins, the Crabs and the Crows took them. They love what shines. Without its clapper the bell is only a pot.", "I will get them back"),
      ),
    );
  }

  /** The four dials of the chest, one after the other. */
  openChest(player: Ball, s: DrownedBellState, turned: readonly number[] = []): Dialog | null {
    if (freeSlots(inventoryOf(player)) === 0) {
      this.world.tell(player.id, { type: "notice", text: INVENTORY_FULL });
      return null;
    }
    const turn = (symbol: number) => {
      const next = [...turned, symbol];
      return next.length < CHEST_SYMBOLS.length ? this.openChest(player, s, next) : this.tryLock(player, s, next);
    };
    return {
      speaker: "The smugglers' chest",
      text:
        turned.length === 0
          ? "A heavy chest with four dials, each with its own symbol. Which one do you turn first?"
          : `Turned: ${turned.map((i) => CHEST_SYMBOLS[i]).join(", ")}. Which one is next?`,
      options: CHEST_SYMBOLS.flatMap((text, i) => (turned.includes(i) ? [] : [{ text, choose: () => turn(i) }])),
    };
  }

  private tryLock(player: Ball, s: DrownedBellState, order: readonly number[]): Dialog | null {
    if (s.step !== STEP.chest) return null;
    if (order.some((symbol, i) => symbol !== s.lock[i])) {
      const crab = NPC_TYPES.find((t) => t.name === "Crab")!;
      for (const { x, y } of AMBUSH) this.ambushers.push(this.world.callNpc(crab, CHEST_PLACE.x + x, CHEST_PLACE.y + y));
      this.world.tell(player.id, { type: "notice", text: "The dials spring back. Something moves in the sand!" });
      return null;
    }
    if (!addItem(inventoryOf(player), "drownedBell")) return null;
    s.step = STEP.smith;
    return say("The smugglers' chest", "The lid opens with a sigh. There lies the bell, green with age, and it hums when you touch it. Below it lies a contract: 'One bell, sold for two hundred coins.' The name is scratched out, and so is most of the seal.", "Turn it over", () =>
      say("The contract", `On the back somebody wrote a verse:\n${verseText(s.verse)}`, "Keep it (it is in your quest log)"),
    );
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
