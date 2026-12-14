import {
  BALL_RADIUS,
  BELL_PLACE,
  BESS,
  BESS_PLACE,
  CABIN_DOOR,
  CORVIN,
  CORVIN_PLACE,
  COVE_PLACES,
  ELEMENTS,
  INVENTORY_FULL,
  ITEMS,
  JOB_NPCS,
  LOCK_SYMBOLS,
  MAPS,
  MAREN,
  MAREN_DOOR,
  NPC_TYPES,
  PIRATE,
  PIRATE_PLACES,
  STONE_CARVINGS,
  STONE_PLACES,
  TALK_HINT,
  addItem,
  countItem,
  freeSlots,
  mapJobNpcs,
  removeItem,
  zoneAt,
  type Element,
  type ItemType,
  type QuestClue,
  type QuestEnding,
  type QuestPlace,
  type QuestView,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import { coveNotes, isSelection, shuffled, verseText } from "./bellPuzzles";
import { inventoryOf } from "./jobs";
import { TideWarden } from "./tideWarden";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";

/** The quest "The Drowned Bell" (see Quests in docs/DESIGN.md). */

/** The places of the steps in STEPS. */
export const STEP = { friend: 0, corvin: 1, thieves: 2, cove: 3, cabin: 4, smith: 5, stones: 6, bell: 7, maren: 8, done: 9 } as const;

/** The items that only belong in the inventory during the quest. */
export const BELL_QUEST_ITEMS: readonly ItemType[] = ["bellPiece", "drownedBell", "bellClapper"];

/** The reward for handing Maren over: this much XP in an element of choice. */
export const JUSTICE_XP = 10_000;
/** The reward for letting her flee: a part of her money. */
export const MERCY_COINS = 3000;

/** What the Smith needs to make the bell whole. */
export const BELL_COST = { bellPiece: 3, ironBar: 5 } as const;

/** The creatures that each have a piece of the bell, and where they live. */
export const THIEVES = [
  { name: "Goblin", text: "A piece from the Goblins on the moor" },
  { name: "Crab", text: "A piece from the Crabs on the beaches" },
  { name: "Crow", text: "A piece from the Crows on the cape" },
] as const;
/** The chance that a thief has its piece with it. */
export const PIECE_CHANCE = 1 / 3;

/** A wrong order on the locked room calls sea monsters, at these places from its door (units). */
export const AMBUSH = [
  { x: 60, y: -60 },
  { x: -30, y: -60 },
] as const;
export const AMBUSH_TYPE = "Deep Crawler";
/** They are gone when there is no player this near to them. */
const AMBUSH_RANGE = 600;

/** States saved before the story changed have no version (see parseDrownedBell). */
const VERSION = 2;

export interface DrownedBellState {
  version: typeof VERSION;
  /** The step the player is at: an index in STEPS, or STEPS.length when the quest is done. */
  step: number;
  /** The thieves whose piece of the bell the player has (indexes in THIEVES). */
  pieces: number[];
  /** The places in the cove where the player found a note (indexes in COVE_PLACES). */
  notes: number[];
  /** The order of the symbols that opens the locked room (indexes in LOCK_SYMBOLS). */
  lock: number[];
  /** The order to touch the stones in (indexes in STONE_CARVINGS). */
  verse: number[];
  /** How many stones the player touched in the right order. */
  stones: number;
  /** The bell and its clapper hang in the frame on the cape. They stay there: only who hung them sees them. */
  hung: boolean;
  /** What the player chose in the end. */
  ending: QuestEnding | null;
}

export function startDrownedBell(random: () => number): DrownedBellState {
  // The first step, the talk with Bess, is done.
  return {
    version: VERSION,
    step: STEP.corvin,
    pieces: [],
    notes: [],
    lock: shuffled(LOCK_SYMBOLS.length, random),
    verse: shuffled(STONE_CARVINGS.length, random),
    stones: 0,
    hung: false,
    ending: null,
  };
}

/** Is this a whole number from 0 to `max`? */
function isCount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

/**
 * Reads a saved state; undefined when it is missing or not right. From before the story changed
 * only a quest that was done still counts (it stays done); the others begin again.
 */
export function parseDrownedBell(raw: unknown): DrownedBellState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const s = raw as Partial<Record<keyof DrownedBellState, unknown>>;
  const { lock, verse, step, stones, pieces, notes } = s;
  if (!isSelection(lock, LOCK_SYMBOLS.length, LOCK_SYMBOLS.length)) return undefined;
  if (!isSelection(verse, STONE_CARVINGS.length, STONE_CARVINGS.length)) return undefined;
  if (s.version === undefined) {
    if (s.ending !== "truth" && s.ending !== "secret") return undefined;
    return {
      version: VERSION,
      step: STEP.done,
      pieces: THIEVES.map((_, i) => i),
      notes: COVE_PLACES.map((_, i) => i),
      lock,
      verse,
      stones: STONE_CARVINGS.length,
      hung: true,
      ending: s.ending === "truth" ? "justice" : "mercy",
    };
  }
  if (s.version !== VERSION || !isCount(step, STEPS.length) || !isCount(stones, STONE_CARVINGS.length)) return undefined;
  if (!Array.isArray(pieces) || !isSelection(pieces, THIEVES.length, pieces.length)) return undefined;
  if (!Array.isArray(notes) || !isSelection(notes, COVE_PLACES.length, notes.length)) return undefined;
  const ending = s.ending === "justice" || s.ending === "mercy" ? s.ending : null;
  if ((step === STEP.done) !== (ending !== null)) return undefined;
  return { version: VERSION, step, pieces, notes, lock, verse, stones, hung: s.hung === true, ending };
}

/** The hiding places in the cove, in the order of COVE_PLACES, each with one of coveNotes. */
const HIDING_PLACES = [
  { name: "The chest", text: "Empty bottles, a wet hat, and under the hat a note:" },
  { name: "The barrel", text: "It smells of fish that died long ago. A note is nailed to the inside of the lid:" },
  { name: "The crate", text: "Somebody packed it with straw and forgot what for. Between the straw lies a note:" },
] as const;

interface Step {
  title: string;
  objective: string;
  tasks?(state: DrownedBellState): { text: string; done: boolean }[];
  actions(quest: DrownedBell, player: Ball, state: DrownedBellState): QuestAction[];
}

const STEPS: readonly Step[] = [
  {
    title: "The Missing Friend",
    objective: "Talk to Bess in the pirate outpost, on the island south of the fishing village.",
    actions: () => [],
  },
  {
    title: "The Stranded Ship",
    objective: "Corvin sailed to the fishing village to buy something, and never came back. Look for his ship, the Grey Gull, along the coast.",
    actions: (quest, _player, s) => [{ place: CORVIN_PLACE, hint: TALK_HINT, act: () => quest.corvinTells(s) }],
  },
  {
    title: "Three Thieves",
    objective: "The bell broke into three pieces when the Grey Gull was wrecked, and the creatures of the Driftmoor Coast took them. Defeat them until you have all three; not every one of them has a piece.",
    tasks: (s) => THIEVES.map((t, i) => ({ text: t.text, done: s.pieces.includes(i) })),
    actions: () => [],
  },
  {
    title: "The Pirate Cove",
    objective: "The clapper is in a locked room on the Grey Gull. The crew hid the code in three parts in their cove, in the bay west of the cape. The way in is on the land side.",
    tasks: (s) => HIDING_PLACES.map((h, i) => ({ text: h.name, done: s.notes.includes(i) })),
    actions: (quest, _player, s) => COVE_PLACES.map((place, i) => ({ place, hint: "Press E to search", act: () => quest.searchCove(s, i) })),
  },
  {
    title: "The Locked Room",
    objective: "Open the locked room on the wreck of the Grey Gull. The three notes tell the order of the symbols. A wrong order makes a noise that the sea can hear.",
    actions: (quest, player, s) => [{ place: CABIN_DOOR, hint: "Press E to turn the dials", act: () => quest.openCabin(player, s) }],
  },
  {
    title: "The Smith",
    objective: "The Smith in the town can make the bell whole again.",
    tasks: () => [{ text: `Bring the Smith the ${BELL_COST.bellPiece} pieces and ${BELL_COST.ironBar} iron bars (he teaches how to smelt them)`, done: false }],
    actions: (quest, player, s) => [{ place: smithPlace(), hint: TALK_HINT, act: () => quest.smithForges(player, s) }],
  },
  {
    title: "Nine Stones",
    objective: "The bell is whole, but it does not ring yet: it has to be woken. Touch the nine stones of the stone circle in the order of the verse. It lies in the forest in the north-west of the Driftmoor Coast. One mistake, and you begin again.",
    tasks: (s) => [{ text: `${s.stones} of ${STONE_CARVINGS.length} stones touched`, done: false }],
    actions: (quest, player, s) =>
      STONE_PLACES.map((place, i) => ({ place, hint: `Press E to touch the ${STONE_CARVINGS[i]} stone`, act: () => quest.touchStone(player, s, i) })),
  },
  {
    title: "The Bell Rings",
    objective: "Hang the bell in its frame at the end of the cape and ring it. The Tide Warden will come to silence it. When he hides behind a shield of water, ring the bell again. He is of water, so fire hurts him most, and others may help you.",
    tasks: (s) => [
      { text: "Hang the bell in its frame", done: s.hung },
      { text: "Ring it and defeat the Tide Warden", done: false },
    ],
    actions: (quest, player, s) => (s.hung ? [] : [{ place: BELL_PLACE, hint: "Press E to hang the bell", act: () => quest.hangBell(player, s) }]),
  },
  {
    title: "The One Who Sold It",
    objective: "Maren never got away. In the fishing village, between the sea monsters, there is still somebody behind a door. Find her, and decide what happens to her. You cannot change it afterwards.",
    actions: (quest, player, s) => [{ place: MAREN_DOOR, hint: "Press E to knock", act: () => quest.marenOpens(player, s) }],
  },
];

/** What the quest log tells when the quest is done. */
const AGAIN = "Ring the bell on the cape whenever you want to fight the Tide Warden again.";
const ENDINGS: Record<QuestEnding, string> = {
  justice: `You brought Maren to the town, and everybody knows now who sold the bell. ${AGAIN}`,
  mercy: `You let Maren flee, for a part of her money. Nobody has seen her since. ${AGAIN}`,
};

/** Where the Smith stands in the town. */
function smithPlace(): QuestPlace {
  const smith = mapJobNpcs(MAPS.town).find((n) => n.job === "smelting")!;
  return { x: smith.x, y: smith.y, radius: BALL_RADIUS };
}

function clues(s: DrownedBellState): QuestClue[] {
  const notes = coveNotes(s.lock);
  const found = HIDING_PLACES.flatMap((h, i) => (s.notes.includes(i) ? [{ title: `Note: ${h.name.toLowerCase()} in the cove`, text: notes[i] }] : []));
  if (s.step > STEP.smith) found.push({ title: "The verse inside the bell", text: verseText(s.verse) });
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
    objective: step?.objective ?? (s.ending ? ENDINGS[s.ending] : ""),
    tasks: step?.tasks?.(s) ?? [],
    clues: clues(s),
    done: !step,
    finished: STEPS.slice(0, s.step).map((x) => x.title),
    glowing: s.verse.slice(0, s.stones),
    bellHangs: s.hung,
    ending: s.ending,
  };
}

/** What everybody on the coast knows: it stands on the frame of the bell. */
const PLATE =
  "A copper plate on the empty frame: 'This bell keeps the Tide Warden and his sea monsters asleep. Ring it every night. Never take it away.' Below it somebody scratched: 'TOO LATE.'";

/** What Bess says to a player that has the quest. */
function bessTalks(s: DrownedBellState): Dialog {
  if (s.ending) return say(BESS, "The Tide Warden beaten, and Corvin sends his regards. He says he will come home as soon as the ship floats. It has no bottom, but I did not tell him that.");
  if (s.step === STEP.corvin) return say(BESS, "The Grey Gull, remember. She sailed for the fishing village. If she is anywhere, she is on this coast.");
  return say(BESS, "He lives! I knew it. I won ten coins on that. Help him put that bell back, will you? It is hard to be a pirate when the sea is full of monsters.");
}

/** What the other pirates say, in the order of PIRATE_PLACES. */
const PIRATE_TALK = [
  "Everybody knows you do not touch the bell on the cape. It keeps the Tide Warden asleep. My mother told me that, and she could not even swim.",
  "Stay out of the fishing village. The sea monsters came the night the bell was gone, and they never left. On the road you are safe.",
] as const;

/** What Corvin says when the player does not have to do anything for him. */
function corvinTalks(s: DrownedBellState | undefined): Dialog {
  if (!s) return say(CORVIN, "Do not mind me. I am only looking at my ship. Both halves of it. If you ever meet Bess, on the island south of here... no, never mind.", "Leave him");
  if (s.ending) return say(CORVIN, "I heard it ring, right across the bay! I will never buy a bell again. From nobody.");
  if (s.step === STEP.thieves) return say(CORVIN, "Three pieces: the Goblins on the moor, the Crabs on the beaches, the Crows on the cape. They love what shines.");
  if (s.step === STEP.cove) return say(CORVIN, "The code is in our cove, in the bay west of the cape. A chest, a barrel and a crate. You have to walk around the rocks.");
  if (s.step === STEP.cabin) return say(CORVIN, "The locked room is in the front half of the ship, right there. Four dials. Be careful with them: the sea has good ears.");
  return say(CORVIN, "The Smith in the town can make it whole, and then it belongs on the cape. I will stay here. I am done with bells.");
}

/** What happens at Maren's door when the player has nothing to ask her. */
function closedDoor(s: DrownedBellState | undefined): Dialog {
  if (s?.ending) return say("Maren's house", "Nobody answers. The house is empty now, and the sea monsters walk around it as if it was never there.", "Walk away");
  return say("A locked house", "Nobody answers. But behind the shutters a light goes out, very quickly.", "Walk away");
}

export class DrownedBell implements Quest {
  /** The sea monsters of ambushes that are still there. */
  private ambushers: string[] = [];
  private warden: TideWarden;
  private world: QuestWorld;

  constructor(world: QuestWorld) {
    this.world = world;
    this.warden = new TideWarden(world);
  }

  spawnNpcs(): void {
    this.world.spawnFriendly(BESS, BESS_PLACE.x, BESS_PLACE.y);
    for (const { x, y } of PIRATE_PLACES) this.world.spawnFriendly(PIRATE, x, y);
    this.world.spawnFriendly(CORVIN, CORVIN_PLACE.x, CORVIN_PLACE.y);
  }

  actions(player: Ball): QuestAction[] {
    const state = player.quests?.drownedBell;
    const step = state && (STEPS[state.step] as Step | undefined);
    return [
      ...(state && step ? step.actions(this, player, state) : []),
      ...this.bellActions(state),
      { place: BESS_PLACE, hint: TALK_HINT, act: () => (state ? bessTalks(state) : this.bessAsks(player)) },
      ...PIRATE_PLACES.map((place, i) => ({ place, hint: TALK_HINT, act: () => say(PIRATE, PIRATE_TALK[i]) })),
      { place: CORVIN_PLACE, hint: TALK_HINT, act: () => corvinTalks(state) },
      { place: MAREN_DOOR, hint: "Press E to knock", act: () => closedDoor(state) },
    ];
  }

  /**
   * The bell is only there for who hung it: they can call the Tide Warden, as often as they want,
   * and break his shield. Others see an empty frame with a plate.
   */
  private bellActions(s: DrownedBellState | undefined): QuestAction[] {
    if (!s?.hung) return [{ place: BELL_PLACE, hint: "Press E to read the plate", act: () => say("The frame of the bell", PLATE, "Step back") }];
    if (!this.canRing()) return [];
    return [{ place: BELL_PLACE, hint: "Press E to ring the bell", act: () => this.warden.ring() }];
  }

  private canRing(): boolean {
    return !this.warden.isHere() || this.warden.isShielded();
  }

  hangBell(player: Ball, s: DrownedBellState): null {
    const inventory = inventoryOf(player);
    if (countItem(inventory, "drownedBell") === 0 || countItem(inventory, "bellClapper") === 0) return null;
    removeItem(inventory, "drownedBell");
    removeItem(inventory, "bellClapper");
    s.hung = true;
    this.world.tell(player.id, { type: "questNews", text: "The bell hangs where it belongs. Ring it when you are ready." });
    return null;
  }

  /** The Tide Warden is defeated: everybody near him that hung the bell goes on to the next step. */
  private wardenDefeated(): void {
    for (const player of this.warden.playersNear()) {
      const s = player.quests?.drownedBell;
      if (s?.step === STEP.bell && s.hung) s.step = STEP.maren;
      this.world.tell(player.id, { type: "questNews", text: "The Tide Warden falls apart into salt water. It is quiet on the cape." });
    }
    this.warden.leave();
  }

  /** A thief that is defeated can have its piece of the bell with it, for every player that fought it. */
  defeated(npc: Ball, players: readonly Ball[]): void {
    if (this.warden.is(npc)) this.wardenDefeated();
    const thief = THIEVES.findIndex((t) => t.name === npc.name);
    if (thief < 0 || zoneAt("town", npc.x, npc.y)?.name !== "Driftmoor Coast") return;
    for (const player of players) {
      const s = player.quests?.drownedBell;
      if (s?.step !== STEP.thieves || s.pieces.includes(thief) || this.world.random() >= PIECE_CHANCE) continue;
      if (!addItem(inventoryOf(player), "bellPiece")) {
        this.world.tell(player.id, { type: "notice", text: `The ${npc.name} had a piece of the bell, but your inventory is full.` });
        continue;
      }
      s.pieces.push(thief);
      const left = THIEVES.length - s.pieces.length;
      if (left === 0) s.step = STEP.cove;
      this.world.tell(player.id, {
        type: "questNews",
        text: left === 0 ? "The last piece of the bell! Now the code, in the pirate cove." : `You found a piece of the bell. ${left} to go.`,
      });
    }
  }

  tick(dtMs: number): void {
    this.warden.tick(dtMs);
    this.ambushers = this.ambushers.filter((id) => {
      const monster = this.world.ball(id);
      if (monster && this.world.playersNear(monster, AMBUSH_RANGE).length === 0) this.world.remove(id);
      return this.world.ball(id) !== undefined;
    });
  }

  /** Corvin tells how he wanted to buy the bell, and what came of it. */
  corvinTells(s: DrownedBellState): Dialog {
    return say(CORVIN, "Bess sent you? Then tell her I am alive. My ship is not. Sit down, it is a short story and I do not look good in it.", "What happened?", () =>
      say(CORVIN, "I came to buy a bell. Yes, that bell. Maren from the fishing village offered it to me. She knew what it was for, just like everybody. She wanted the money, and to be far away before anybody heard that it was quiet.", "And you bought it?", () =>
        say(CORVIN, "I thought it was an old story. I counted out the coins, she took them, and before she could even close her bag the sea stood up. They came out of the water and went through the village, house by house. She never got away. We only just did, with a hole in the ship.", "And then?", () =>
          say(CORVIN, "The hole won. We ran onto the rocks, and the bell broke in three. The Goblins, the Crabs and the Crows each ran off with a piece. The clapper is still on board, in the locked room. I would open it, but the crew had the code, and they swam home without me.", "Where is the code?", () => {
            if (s.step === STEP.corvin) s.step = STEP.thieves;
            return say(CORVIN, "Hidden in our cove, west of the cape, in three parts, so that nobody could rob the rest. First get the pieces of the bell. Somebody has to put that thing back, and I would rather it was not me.", "I will put it back");
          }),
        ),
      ),
    );
  }

  /** Searches a hiding place in the cove. The third note ends the step. */
  searchCove(s: DrownedBellState, i: number): Dialog {
    const { name, text } = HIDING_PLACES[i];
    if (!s.notes.includes(i)) s.notes.push(i);
    const last = s.step === STEP.cove && s.notes.length === HIDING_PLACES.length;
    if (last) s.step = STEP.cabin;
    const found = `${text} ${coveNotes(s.lock)[i]}`;
    if (!last) return say(name, found, "Keep it");
    return say(name, found, "Keep it", () => say("Three notes", "That was the last one. Together they tell the order of the dials. Back to the wreck of the Grey Gull.", "Go on"));
  }

  /** The four dials of the locked room, one after the other. */
  openCabin(player: Ball, s: DrownedBellState, turned: readonly number[] = []): Dialog | null {
    if (freeSlots(inventoryOf(player)) === 0) {
      this.world.tell(player.id, { type: "notice", text: INVENTORY_FULL });
      return null;
    }
    const turn = (symbol: number) => {
      const next = [...turned, symbol];
      return next.length < LOCK_SYMBOLS.length ? this.openCabin(player, s, next) : this.tryLock(player, s, next);
    };
    return {
      speaker: "The locked room",
      text:
        turned.length === 0
          ? "A door with iron bands and four dials, each with its own symbol. Which one do you turn first?"
          : `Turned: ${turned.map((i) => LOCK_SYMBOLS[i]).join(", ")}. Which one is next?`,
      options: LOCK_SYMBOLS.flatMap((text, i) => (turned.includes(i) ? [] : [{ text, choose: () => turn(i) }])),
    };
  }

  private tryLock(player: Ball, s: DrownedBellState, order: readonly number[]): Dialog | null {
    if (s.step !== STEP.cabin) return null;
    if (order.some((symbol, i) => symbol !== s.lock[i])) {
      const type = NPC_TYPES.find((t) => t.name === AMBUSH_TYPE)!;
      for (const { x, y } of AMBUSH) this.ambushers.push(this.world.callNpc(type, CABIN_DOOR.x + x, CABIN_DOOR.y + y));
      this.world.tell(player.id, { type: "notice", text: "The dials spring back with a bang. Something heard it!" });
      return null;
    }
    if (!addItem(inventoryOf(player), "bellClapper")) return null;
    s.step = STEP.smith;
    return say("The locked room", "The door opens, and a lot of water comes out, and one surprised fish. On a shelf lies the clapper of the bell, dry and shining. Now the Smith in the town has to make the bell whole.", "Take it");
  }

  /** Bess asks to look for her friend. */
  private bessAsks(player: Ball): Dialog {
    return say(BESS, "Well, look at that. A visitor with dry feet. We do not get many here, with those monsters in the sea.", "Which monsters?", () =>
      say(BESS, "Have you been asleep too? The bell on the cape is gone, the one that kept the Tide Warden and his sea monsters sleeping. Since then they sit in the fishing village as if they pay rent. That was months ago, in the same week that Corvin sailed there.", "Who is Corvin?", () => ({
        speaker: BESS,
        text: "My friend, and the worst captain on this coast. He went to the village to buy something, he did not say what, and he never came back. Find him for me. It is no work for a beginner: come back when you are strong (an average level of 20 or more), or go now, if you dare.",
        options: [
          {
            text: "I will find Corvin.",
            choose: () => {
              (player.quests ??= {}).drownedBell = startDrownedBell(this.world.random);
              return say(BESS, "His ship is the Grey Gull. Look along the coast, and stay on the road when you pass the village. (Press Q to open your quest log.)", "I will");
            },
          },
          { text: "Not now." },
        ],
      })),
    );
  }

  /** The Smith makes the bell whole, and finds the verse. */
  smithForges(player: Ball, s: DrownedBellState): Dialog {
    const smith = JOB_NPCS.smelting.name;
    const cost = Object.entries(BELL_COST) as [keyof typeof BELL_COST, number][];
    const enough = () => cost.every(([item, count]) => countItem(inventoryOf(player), item) >= count);
    const forge = () => {
      if (s.step !== STEP.smith || !enough()) return null;
      for (const [item, count] of cost) for (let i = 0; i < count; i++) removeItem(inventoryOf(player), item);
      addItem(inventoryOf(player), "drownedBell");
      s.step = STEP.stones;
      return say(smith, "There. Whole again, and it will outlive us both. But hear that? Nothing. The bell itself is asleep.", "How do I wake it?", () =>
        say(smith, `There is a verse on the inside, look. It must be about the old stone circle, in the forest west of the moor:\n${verseText(s.verse)}`, "Thank you (it is in your quest log)"),
      );
    };
    const explain = () => say(smith, JOB_NPCS.smelting.speech);
    return {
      speaker: smith,
      text: enough()
        ? "The bell of the cape! So that is where it went. And you brought the iron too. Give me an hour. Well, a moment."
        : `The bell of the cape! So that is where it went. I can make it whole, but not from these pieces alone: I need ${BELL_COST.ironBar} iron bars with them. You have ${countItem(inventoryOf(player), "ironBar")}.`,
      options: [
        ...(enough() ? [{ text: `Give him the pieces and ${BELL_COST.ironBar} ${ITEMS.ironBar.plural}.`, choose: forge }] : []),
        { text: "How do I make iron bars?", choose: explain },
        { text: "Later." },
      ],
    };
  }

  /** Touches a stone of the circle: the next one of the verse glows, another one ends all the light. */
  touchStone(player: Ball, s: DrownedBellState, stone: number): Dialog | null {
    if (s.step !== STEP.stones || s.verse.slice(0, s.stones).includes(stone)) return null;
    if (s.verse[s.stones] !== stone) {
      s.stones = 0;
      this.world.tell(player.id, { type: "notice", text: "The stones go dark. You have to begin again." });
      return null;
    }
    s.stones++;
    if (s.stones < STONE_CARVINGS.length) return null;
    s.step = STEP.bell;
    return say("The stone circle", "All nine stones glow, and then the light runs into the bell. It is warm now. Very softly, without anybody touching it, it rings. Somewhere far away something turns over in its sleep.", "To the cape");
  }

  /** The end: hand Maren over, or let her flee. */
  marenOpens(player: Ball, s: DrownedBellState): Dialog {
    return say(MAREN, "Go away! There is nobody here! ...Wait. You knock. They never knock.", "I know what you did", () =>
      say(MAREN, "The bell rang. I heard it. So it is back, and you know who sold it. Yes, I knew what it was for. Everybody knows. But it was so much money, and I would have been gone before the first wave.", "But you were not", () =>
        say(MAREN, "I had the bag in my hand and one foot out of the door. And then they were in the street. I have been sitting here for months, with a fortune and nothing to buy. Do you know what a bag of coins tastes like? I do.", "What now?", () => ({
          speaker: MAREN,
          text: `Please. Let me go. There is a boat behind the house. I will give you ${MERCY_COINS.toLocaleString("en-US")} of the coins, and nobody will ever see me again.`,
          options: [
            { text: "No. You will tell the town what you did.", choose: () => this.handOver(player, s) },
            { text: "Give me the coins, and run.", choose: () => this.finish(player, s, "mercy") },
            { text: "I have to think about it." },
          ],
        })),
      ),
    );
  }

  private handOver(player: Ball, s: DrownedBellState): Dialog {
    return {
      speaker: "The town",
      text: `You bring Maren to the town. She tells everything, and it is very quiet on the square. Then the Wizard thanks you, and teaches you something in return. (Choose the element that gets ${JUSTICE_XP.toLocaleString("en-US")} XP.)`,
      options: ELEMENTS.map((element) => ({
        text: element.charAt(0).toUpperCase() + element.slice(1),
        choose: () => this.finish(player, s, "justice", element),
      })),
    };
  }

  /** Ends the quest with its reward, and the Driftmoor Shell. */
  private finish(player: Ball, s: DrownedBellState, ending: QuestEnding, element?: Element): Dialog | null {
    if (s.step !== STEP.maren) return null;
    if (!addItem(inventoryOf(player), "driftmoorShell")) {
      return say(MAREN, "Wait, there is something on my table that you should have, and you have no hand free. Make some room in your inventory, and come back.");
    }
    s.step = STEP.done;
    s.ending = ending;
    const shell = "On Maren's table lay a shell. Blow on it, wherever you are, and it brings you to the bell on the cape. (Click it in your inventory.)";
    if (ending === "justice" && element) {
      player.elementXp[element] += JUSTICE_XP;
      return say("The Driftmoor Shell", shell, "Keep it");
    }
    player.coins = (player.coins ?? 0) + MERCY_COINS;
    this.world.tell(player.id, { type: "coins", coins: MERCY_COINS });
    return say(MAREN, "Thank you. You never saw me. Take what is on the table, I only want the boat.", "Let her go", () => say("The Driftmoor Shell", shell, "Keep it"));
  }
}
