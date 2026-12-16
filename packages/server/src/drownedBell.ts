import {
  BALL_RADIUS,
  BELL_PLACE,
  BESS,
  BESS_PLACE,
  CABIN_DOOR,
  CIRCLE_PLACE,
  RACKHAM,
  RACKHAM_PLACE,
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
  WIZARD_NAME,
  addItem,
  countItem,
  freeSlots,
  mapJobNpcs,
  removeItem,
  tileCenter,
  zoneAt,
  type Element,
  type QuestEnding,
  type QuestPlace,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import { lockClues, verseText } from "./bellPuzzles";
import { CLUE, CLUE_COUNT, STEP, THIEVES, startDrownedBell, type DrownedBellState } from "./drownedBellState";
import { inventoryOf } from "./jobs";
import { TideWarden } from "./tideWarden";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";
import { canSteal, piratesTalk } from "./thirstyPirates";

/** The quest "The Drowned Bell" (see Quests in docs/DESIGN.md): what happens at its places. */

/** What Rackham eats before he can think of anything else. */
export const RACKHAM_MEAT = 3;

/** The reward for handing Maren over: this much XP in an element of choice. */
export const JUSTICE_XP = 10_000;
/** The reward for letting her flee: a part of her money. */
export const MERCY_COINS = 3000;

/** What the Smith needs to make the bell whole. The clapper goes inside. */
export const BELL_COST = { bellPiece: 3, bellClapper: 1, ironBar: 5 } as const;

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

/** The hiding places in the cove, in the order of COVE_PLACES. For every player one of them has the clue, the others have nothing. */
const HIDING_PLACES = [
  {
    name: "The chest",
    clue: "Empty bottles, a wet hat, and in the hat a note:",
    nothing: 'Empty bottles, a wet hat, and in the hat a note: "Fish, Fish, Anchor, Fish." On the back it says: "Shopping for Thursday. Last time you forgot the anchor."',
  },
  {
    name: "The barrel",
    clue: "It smells of fish that died long ago. A note is nailed to the inside of the lid:",
    nothing: 'It smells of fish that died long ago. A note is nailed to the inside of the lid: "If you can read this, you are in my barrel. Get out."',
  },
  {
    name: "The crate",
    clue: "Straw, and under the straw a note:",
    nothing: "Only straw.",
  },
] as const;

/** Where the Smith and the Wizard of the town stand. */
const townPlace = (x: number, y: number): QuestPlace => ({ x, y, radius: BALL_RADIUS });
const SMITH_PLACES = mapJobNpcs(MAPS.town).flatMap((n) => (n.job === "smelting" ? [townPlace(n.x, n.y)] : []));
const WIZARD_PLACES = MAPS.town.markers.flatMap((m) => (m.type === "wizardSpawn" ? [townPlace(tileCenter(m.tileX), tileCenter(m.tileY))] : []));

/** What everybody on the coast knows, as it stands on the frame of the bell. */
const PLATE =
  "A copper plate on the empty frame: 'Ring me every night. As long as I sing, he sleeps.' Below it somebody scratched, in a hurry: 'IT IS SO QUIET.'";

/** What Bess says to a player that has the quest. */
function bessTalks(s: DrownedBellState): Dialog {
  if (s.ending) return say(BESS, "Rackham sends his regards. He says he will come home as soon as the ship floats. It has no bottom. I did not have the heart to tell him.");
  if (s.step === STEP.rackham) return say(BESS, "Still no Rackham? Search the coast. If the Grey Gull was wrecked, she will be lying somewhere on the shore.");
  if (s.step === STEP.bell) return say(BESS, "Last night I thought I heard it. One soft stroke, and then nothing. Be careful out there. I do not think I was the only one who was listening.");
  return say(BESS, "He lives! Thank you. Help him where you can, he will not manage on his own.");
}

/** What the other pirates say when there is nothing to drink for, in the order of PIRATE_PLACES. */
const PIRATE_TALK = [
  "We do not talk about the bell on the cape. Everybody on this coast knows what it was for. That is why we do not talk about it.",
  "I have a cousin from the fishing village. He sleeps here now, with the lamp on, as far from the water as he can. On an island that is not very far.",
] as const;

/** What happens at Maren's door when the player has nothing to ask her. */
function closedDoor(s: DrownedBellState | undefined): Dialog {
  if (s?.ending) return say("Maren's house", "Nobody answers. This time it is true.", "Walk away");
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
    this.world.spawnFriendly(RACKHAM, RACKHAM_PLACE.x, RACKHAM_PLACE.y);
  }

  actions(player: Ball): QuestAction[] {
    const s = player.quests?.drownedBell;
    return [
      ...(s ? this.stepActions(player, s) : []),
      { place: BESS_PLACE, hint: TALK_HINT, act: () => (s ? bessTalks(s) : this.bessAsks(player)) },
      ...PIRATE_PLACES.map((place, i) => ({
        place,
        hint: s && canSteal(s) ? "Press E to search his pockets" : TALK_HINT,
        act: () => (s && piratesTalk(player, s)) || say(PIRATE, PIRATE_TALK[i]),
      })),
      { place: RACKHAM_PLACE, hint: TALK_HINT, act: () => this.rackhamTalks(player, s) },
      { place: MAREN_DOOR, hint: "Press E to knock", act: () => (s?.step === STEP.maren ? this.marenOpens(player, s) : closedDoor(s)) },
      // Only who hung the bell sees it. Others see an empty frame with a plate.
      ...(s?.hung ? [] : [{ place: BELL_PLACE, hint: "Press E to read the plate", act: () => say("The frame of the bell", PLATE, "Step back") }]),
    ];
  }

  /** What a player can do at this step, besides talking. */
  private stepActions(player: Ball, s: DrownedBellState): QuestAction[] {
    const hang = { place: BELL_PLACE, hint: "Press E to hang the bell", act: () => this.hangBell(player, s) };
    const takeDown = s.hung ? [{ place: BELL_PLACE, hint: "Press E to take the bell down", act: () => this.takeBell(player, () => (s.hung = false)) }] : [];
    switch (s.step) {
      case STEP.wreck:
        return [
          ...COVE_PLACES.map((place, i) => ({ place, hint: "Press E to search", act: () => this.searchCove(s, i) })),
          ...(s.clapper ? [] : [{ place: CABIN_DOOR, hint: "Press E to look at the lock", act: () => this.openCabin(player, s) }]),
          // Without a piece of the bell there is nothing to ask the Smith: then he explains his job.
          ...(s.pieces.length > 0 ? SMITH_PLACES.map((place) => ({ place, hint: TALK_HINT, act: () => this.smithForges(player, s) })) : []),
        ];
      case STEP.silent:
        return [s.hung ? { place: BELL_PLACE, hint: "Press E to ring the bell", act: () => this.ringSilentBell(player, s) } : hang];
      case STEP.wizard:
        return [...takeDown, ...WIZARD_PLACES.map((place) => ({ place, hint: TALK_HINT, act: () => this.wizardTalks(player, s) }))];
      case STEP.stones:
        return [...takeDown, ...this.circleActions(player, s)];
      case STEP.bell:
      case STEP.maren:
      case STEP.done:
        if (!s.hung) return [hang];
        // It calls the Tide Warden, as often as the player wants, and breaks his shield.
        if (this.warden.isHere() && !this.warden.isShielded()) return [];
        return [{ place: BELL_PLACE, hint: "Press E to ring the bell", act: () => this.warden.ring() }];
      default:
        return [];
    }
  }

  private circleActions(player: Ball, s: DrownedBellState): QuestAction[] {
    if (s.stones === STONE_CARVINGS.length) {
      const taken = () => {
        s.placed = false;
        s.step = STEP.bell;
      };
      return [{ place: CIRCLE_PLACE, hint: "Press E to pick up the bell", act: () => this.takeBell(player, taken) }];
    }
    const canPlace = !s.placed && countItem(inventoryOf(player), "drownedBell") > 0;
    return [
      ...(canPlace ? [{ place: CIRCLE_PLACE, hint: "Press E to put the bell down", act: () => this.placeBell(player, s) }] : []),
      ...STONE_PLACES.map((place, i) => ({ place, hint: `Press E to touch the ${STONE_CARVINGS[i]} stone`, act: () => this.touchStone(player, s, i) })),
    ];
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
      if (s?.step !== STEP.wreck || s.pieces.includes(thief) || this.world.random() >= PIECE_CHANCE) continue;
      if (!addItem(inventoryOf(player), "bellPiece")) {
        this.world.tell(player.id, { type: "notice", text: `The ${npc.name} had a piece of the bell, but your inventory is full.` });
        continue;
      }
      s.pieces.push(thief);
      const left = THIEVES.length - s.pieces.length;
      this.world.tell(player.id, { type: "questNews", text: left === 0 ? "You found the last piece of the bell!" : `You found a piece of the bell. ${left} to go.` });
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

  /** Bess asks to look for her friend. */
  private bessAsks(player: Ball): Dialog {
    return say(BESS, "Well, look at that, a visitor. Sit down, there is room by the fire.", "Quiet here", () =>
      say(BESS, "Too quiet. On a still night you could hear the bell on the cape from here. A few months ago it stopped. Since then there are lights out in the fishing village, and things in the street that are not fishermen. And Rackham had sailed there that very week.", "Who is Rackham?", () => ({
        speaker: BESS,
        text: "My best friend, and a captain of this outpost. He was going to buy something, and he would not say what. He always tells me what. He never came back. Would you look for him? I have to warn you: it is no walk for a beginner. (Meant for an average level of 20 or more.)",
        options: [
          {
            text: "I will find Rackham.",
            choose: () => {
              (player.quests ??= {}).drownedBell = startDrownedBell(this.world.random);
              return say(BESS, "His ship is the Grey Gull. Maybe she was wrecked somewhere. Search the coast. (Press Q to open your quest log.)", "I will");
            },
          },
          { text: "Not now." },
        ],
      })),
    );
  }

  /** Rackham is too hungry to talk, then tells his story, and after that only has small talk. */
  private rackhamTalks(player: Ball, s: DrownedBellState | undefined): Dialog {
    if (!s) return say(RACKHAM, "Leave me be. I am looking at what is left of my ship. If you ever meet Bess, in the pirate outpost, tell her I am alive.", "Leave him");
    if (s.ending) return say(RACKHAM, "I heard it ring, right across the bay. Thank you. I will never buy a bell again.");
    if (s.step <= STEP.hungry) return this.rackhamIsHungry(player, s);
    if (s.step > STEP.wreck) return say(RACKHAM, "So it is whole again. Good. Keep it away from me. I still hear that knocking when I lie down.");
    if (s.clapper) return say(RACKHAM, "You got that door open? Then it has its tongue back. The rest is a matter of fire and a hammer, and I have neither.");
    return {
      speaker: RACKHAM,
      text: "Still here. Without a ship I am not going anywhere.",
      options: [{ text: "Tell me about the bell again.", choose: () => this.rackhamTells(s) }, { text: "Goodbye, Rackham." }],
    };
  }

  private rackhamIsHungry(player: Ball, s: DrownedBellState): Dialog {
    const ask = (): Dialog => {
      const meat = countItem(inventoryOf(player), "cookedMeat");
      if (meat >= RACKHAM_MEAT) {
        return {
          speaker: RACKHAM,
          text: "Wait. Do not move. What do I smell there?",
          options: [{ text: "Give him the meat.", choose: () => this.feedRackham(player, s) }, { text: "Nothing. It is my hat." }],
        };
      }
      const text =
        meat > 0
          ? "Is that all? I need three pieces before I can think straight."
          : "I cannot think on an empty stomach. Bring me three pieces of cooked meat, then you may ask me anything.";
      return say(RACKHAM, text, "I will see what I can do");
    };
    if (s.step === STEP.hungry) return ask();
    s.step = STEP.hungry;
    return say(RACKHAM, "Somebody, at last! I have been stuck on this beach for weeks.", "Bess sent me", () =>
      say(RACKHAM, "Good old Bess. ...What was I going to say? I have had nothing but seaweed for weeks. This morning I caught myself looking at my boot. The left one. It has more flavour.", "What happened here?", ask),
    );
  }

  private feedRackham(player: Ball, s: DrownedBellState): Dialog | null {
    const inventory = inventoryOf(player);
    if (s.step !== STEP.hungry || countItem(inventory, "cookedMeat") < RACKHAM_MEAT) return null;
    for (let i = 0; i < RACKHAM_MEAT; i++) removeItem(inventory, "cookedMeat");
    // What he tells now is in the quest log, also when the player walks away in the middle of it.
    s.step = STEP.wreck;
    s.clues.push(CLUE.rackham);
    return say(RACKHAM, "(It is gone in no time.) Thank you. Right. I do not look good in this story, so do not look at me while I tell it.", "Go on", () => this.rackhamTells(s));
  }

  /** How he bought the bell, and what came of it. */
  private rackhamTells(s: DrownedBellState): Dialog {
    return say(RACKHAM, "I came to buy a bell. Yes, that bell. Maren, from the fishing village, had it for sale. I knew what it was for, everybody knows. On the black market, a relic like that sells for fortunes! I hoped I could get out of there before disaster struck.", "And did you?", () =>
      say(RACKHAM, "No. Maren was still counting when it went quiet. No gulls, no waves. Then the sea stood up and walked into the village. I ran for the ship, with the bell in my arms. I did not look back, and I did not see her come out.", "But you got away", () =>
        say(RACKHAM, "For an hour. Then something knocked on the bottom of the ship, from below. It knocked until it was inside. When I woke up here, the bell lay on the beach in three pieces. A goblin ran off with one. Something with wings took another. The third left sideways. Only the clapper is still on board, behind a lock with four symbols.", "You can open your own lock?", () =>
          say(RACKHAM, `You would think so. But after the thing with the rum my crew changed the order. All I ever got out of them is this:\n${lockClues(s.lock)[CLUE.rackham]}\nThey write everything down, and then they hide it. We have a cove, behind the rocks west of the cape. And two of them could swim. I like to think they made it home.`, "Is that all?", () =>
            say(RACKHAM, "That is all I know. It should never have left that cape. I think about that mostly at night."),
          ),
        ),
      ),
    );
  }

  /** Searches a hiding place in the cove: one of them has the clue. */
  private searchCove(s: DrownedBellState, i: number): Dialog {
    const { name, clue, nothing } = HIDING_PLACES[i];
    if (i !== s.cove) return say(name, nothing, "Put it back");
    if (!s.clues.includes(CLUE.cove)) s.clues.push(CLUE.cove);
    return say(name, `${clue}\n${lockClues(s.lock)[CLUE.cove]}`, "Keep it");
  }

  /** The four dials of the locked room, one after the other. Without all the clues there is no guessing. */
  private openCabin(player: Ball, s: DrownedBellState, turned: readonly number[] = []): Dialog | null {
    if (s.clues.length < CLUE_COUNT) {
      return say(
        "The locked room",
        "An iron door with four symbols: an anchor, a fish, a moon and a wave. In the wood around it are deep scratches. They are fresh. You do not know enough to try it.",
        "Step back",
      );
    }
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
          ? "Four dials, each with its own symbol. Behind the door something drips. Which one do you turn first?"
          : `Turned: ${turned.map((i) => LOCK_SYMBOLS[i]).join(", ")}. Which one is next?`,
      options: LOCK_SYMBOLS.flatMap((text, i) => (turned.includes(i) ? [] : [{ text, choose: () => turn(i) }])),
    };
  }

  private tryLock(player: Ball, s: DrownedBellState, order: readonly number[]): Dialog | null {
    if (s.step !== STEP.wreck || s.clapper) return null;
    if (order.some((symbol, i) => symbol !== s.lock[i])) {
      const type = NPC_TYPES.find((t) => t.name === AMBUSH_TYPE)!;
      for (const { x, y } of AMBUSH) this.ambushers.push(this.world.callNpc(type, CABIN_DOOR.x + x, CABIN_DOOR.y + y));
      this.world.tell(player.id, { type: "notice", text: "The dials spring back with a bang. Something heard it!" });
      return null;
    }
    if (!addItem(inventoryOf(player), "bellClapper")) return null;
    s.clapper = true;
    return say(
      "The locked room",
      "The door opens, and water runs out. On a shelf lies the clapper of the bell, dry and shining.",
      "Take the clapper",
    );
  }

  /** The Smith makes the bell whole, with the clapper inside. */
  private smithForges(player: Ball, s: DrownedBellState): Dialog {
    const smith = JOB_NPCS.smelting.name;
    const inventory = inventoryOf(player);
    const cost = Object.entries(BELL_COST) as [keyof typeof BELL_COST, number][];
    const enough = (item: keyof typeof BELL_COST) => countItem(inventory, item) >= BELL_COST[item];
    const ask = (text: string, ...options: Dialog["options"]): Dialog => ({
      speaker: smith,
      text,
      options: [...options, { text: "How do I make iron bars?", choose: () => say(smith, JOB_NPCS.smelting.speech) }, { text: "Later." }],
    });
    if (!enough("bellPiece")) return ask("A piece of a bell! Old work, good work. But pieces are missing. Bring me all of them.");
    if (!enough("bellClapper")) return ask("The bell of the cape, in three parts! But where is its clapper? That goes in before I close it.");
    if (!enough("ironBar")) {
      return ask(`It is all there, even the clapper. Now I only need something to hold it together: ${BELL_COST.ironBar} iron bars. You have ${countItem(inventory, "ironBar")}.`);
    }
    const forge = () => {
      if (s.step !== STEP.wreck || !cost.every(([item]) => enough(item))) return null;
      for (const [item, count] of cost) for (let i = 0; i < count; i++) removeItem(inventory, item);
      addItem(inventory, "drownedBell");
      s.step = STEP.silent;
      return say(smith, "(He hammers for a long time.) There. Whole, with the clapper inside.", "It looks beautiful", () =>
        say(smith, "There are scribbles on the inside, did you see? Very old. The price, probably.", "Thank you"),
      );
    };
    return ask("Bell, clapper, iron. You come prepared. Shall I?", {
      text: `Give him the pieces, the clapper and ${BELL_COST.ironBar} ${ITEMS.ironBar.plural}.`,
      choose: forge,
    });
  }

  private hangBell(player: Ball, s: DrownedBellState): null {
    if (!removeItem(inventoryOf(player), "drownedBell")) return null;
    s.hung = true;
    this.world.tell(player.id, { type: "questNews", text: "The bell hangs where it belongs." });
    return null;
  }

  /** Puts the bell back in the inventory, when there is room for it. */
  private takeBell(player: Ball, taken: () => void): null {
    if (addItem(inventoryOf(player), "drownedBell")) taken();
    else this.world.tell(player.id, { type: "notice", text: INVENTORY_FULL });
    return null;
  }

  /** The first time it rings the player finds out that the magic is gone. */
  private ringSilentBell(player: Ball, s: DrownedBellState): Dialog {
    s.step = STEP.wizard;
    return {
      speaker: "The bell",
      text: "Clonk.\nYou try it again. Clonk. The sea does not even look up. There is not a crack in the bell, and still something is missing. It is nothing that a hammer can put back.",
      options: [{ text: "Take it down.", choose: () => this.takeBell(player, () => (s.hung = false)) }, { text: "Leave it there for now." }],
    };
  }

  /** The Wizard knows from his grandmother how a bell gets its magic back. His shop stays open. */
  private wizardTalks(player: Ball, s: DrownedBellState): Dialog {
    const rhyme = () => {
      if (s.step === STEP.wizard) s.step = STEP.stones;
      return say(
        WIZARD_NAME,
        `Then she laid her hand on the stones, one by one. After one mistake she had to begin again. She hummed a rhyme with it, so as not to forget the order. I had to learn it before I could read:\n${verseText(s.verse)}`,
        "What a strange grandmother",
      );
    };
    const explain = () =>
      say(WIZARD_NAME, "Clonk? Let me listen. ...Hm. It is not broken. It is empty. I have seen that before, with things that were sold and should not have been.", "Can you put it back?", () =>
        say(WIZARD_NAME, "Me? I sell potions. What lived in there is older than any wizard. But my grandmother used to go to the nine stones, in the forest in the north-west of the Driftmoor Coast. I had to wait at the edge of the trees.", "What did she do there?", () =>
          say(WIZARD_NAME, "What had lost its voice, she put down in the middle of the circle. The stones do not answer to an empty place, she said.", "And then?", rhyme),
        ),
      );
    return {
      speaker: WIZARD_NAME,
      text: "Ah, a customer! A potion? A scroll?",
      options: [
        { text: "My bell goes clonk.", choose: explain },
        { text: "Show me your shop.", choose: () => this.world.tell(player.id, { type: "shop" }) },
        { text: "It is a nice hat." },
      ],
    };
  }

  private placeBell(player: Ball, s: DrownedBellState): null {
    if (!removeItem(inventoryOf(player), "drownedBell")) return null;
    s.placed = true;
    this.world.tell(player.id, { type: "questNews", text: "The bell stands in the middle. The stones seem to lean in a little." });
    return null;
  }

  /** Touches a stone of the circle: the next one of the rhyme glows, another one ends all the light. */
  private touchStone(player: Ball, s: DrownedBellState, stone: number): Dialog | null {
    if (!s.placed) return say("A standing stone", "It is cold and a bit damp. Nothing happens. The middle of the circle is empty.", "Step back");
    if (s.verse.slice(0, s.stones).includes(stone)) return null;
    if (s.verse[s.stones] !== stone) {
      s.stones = 0;
      this.world.tell(player.id, { type: "notice", text: "The stones go dark. Begin again." });
      return null;
    }
    s.stones++;
    if (s.stones < STONE_CARVINGS.length) return null;
    return say(
      "The stone circle",
      "All nine stones glow, and then the light runs through the grass and into the bell. Very softly, without anybody touching it, it rings. Somewhere far away something turns over in its sleep.",
      "That is probably nothing",
    );
  }

  /** The end: hand Maren over, or let her flee. */
  private marenOpens(player: Ball, s: DrownedBellState): Dialog {
    return say(MAREN, "Go away! There is nobody here! ...Wait. You knock. They never knock.", "Nobody is very talkative", () =>
      say(MAREN, "I heard the bell. I thought I was dreaming. ...So you know whose hands it went through. I grew up with that sound. Of course I knew what it was for. But have you ever seen that much money in one bag? It did not even close.", "And then it went quiet", () =>
        say(MAREN, "I was still counting. I wanted to be gone before anybody noticed. Then they were in the street. At night they stand still in front of my door, all of them, and listen. For months I have been sitting here, with a fortune and nothing to buy.", "What now?", () => ({
          speaker: MAREN,
          text: `Please. Let me go. There is a boat behind the house. You get ${MERCY_COINS.toLocaleString("en-US")} of the coins, and nobody will ever see me again.`,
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
      text: `You bring Maren to the town. She tells everything, and it is very quiet on the square. Only the Smith says: "So it was not the price." Then the Wizard thanks you, and teaches you something in return. (Choose the element that gets ${JUSTICE_XP.toLocaleString("en-US")} XP.)`,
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
      return say(MAREN, "Wait, there is something on my table that you should have, and you have no hand free. Make some room in your inventory, and come back. I am not going anywhere.");
    }
    s.step = STEP.done;
    s.ending = ending;
    const shell = "On Maren's table lay a shell. Hold it to your ear, and you do not hear the sea, but a bell. Blow on it, wherever you are, and it brings you to the cape. (Click it in your inventory.)";
    if (ending === "justice" && element) {
      player.elementXp[element] += JUSTICE_XP;
      return say("The Driftmoor Shell", shell, "Keep it");
    }
    player.coins = (player.coins ?? 0) + MERCY_COINS;
    this.world.tell(player.id, { type: "coins", coins: MERCY_COINS });
    return say(MAREN, "You never saw me. Take what is on the table, I only want the boat.", "Let her go", () => say("The Driftmoor Shell", shell, "Keep it"));
  }
}
