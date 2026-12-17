import {
  ALDOUS,
  ALDOUS_DOOR,
  BODY_PLACE,
  CART_PLACE,
  ELEMENTS,
  HOLD_PLACE,
  INVENTORY_FULL,
  JOREN,
  LOW_LAMP,
  MAUD,
  SUMMON_PLACE,
  TALK_HINT,
  TURNED_LAMP,
  VILLAGE_PLACE,
  addItem,
  countItem,
  removeItem,
  type Element,
  type QuestEnding,
  type Villager,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import { PERSON_SPOTS, SIGHT, whereIs, type Spot } from "./fortyPacesPeople";
import { STEP, lampsTurned, startFortyPaces, type FortyPacesState } from "./fortyPacesState";
import { THIRTEENTH_LETTER, TWELFTH_LETTER, jorenAtNight, maudAtNight, villagerTalks } from "./fortyPacesTexts";
import { inventoryOf } from "./jobs";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld, type Viewer } from "./quests";

/** The quest "Forty Paces" (see Quests in docs/DESIGN.md): what happens at its places. */

/** The reward for killing Maud: this much XP in an element of choice. */
export const DEATH_XP = 10_000;
/** The reward for taking what the village kept, and saying nothing. */
export const TREASURE_COINS = 3000;

/** The sea comes when a player with a crate is this near to the middle of the village (units). */
export const HOME_RANGE = 200;

type Page = readonly [speaker: string, text: string, button: string];

/** A conversation with more than one voice: each page has a button to go on, and `end` comes after the last. */
function scene(pages: readonly Page[], end: () => Dialog | null): Dialog {
  const [[speaker, text, button], ...rest] = pages;
  return say(speaker, text, button, () => (rest.length > 0 ? scene(rest, end) : end()));
}

export class FortyPaces implements Quest {
  /** The balls of the people: every person has one at each of its spots, and a player sees at most one of them. */
  private people: { id: string; name: string; spot: Spot }[] = [];
  private world: QuestWorld;

  constructor(world: QuestWorld) {
    this.world = world;
  }

  spawnNpcs(): void {
    for (const { name, spot, place } of PERSON_SPOTS) this.people.push({ id: this.world.spawnFriendly(name, place.x, place.y), name, spot });
  }

  hidden(viewer: Viewer): string[] {
    const s = viewer.quests?.fortyPaces;
    return this.people.filter((p) => whereIs(p.name, s, viewer) !== p.spot).map((p) => p.id);
  }

  actions(player: Ball): QuestAction[] {
    const s = player.quests?.fortyPaces;
    const people = PERSON_SPOTS.filter(({ name, spot }) => whereIs(name, s, player) === spot);
    return [
      ...people.map(({ name, spot, place }) => ({ place, hint: TALK_HINT, act: () => this.talk(player, s, name, spot) })),
      ...lampActions(player, s),
      ...(s ? this.stepActions(player, s) : []),
      { place: ALDOUS_DOOR, hint: "Press E to knock", act: () => knock(s) },
    ];
  }

  /** What a player can do at this step, besides talking. */
  private stepActions(player: Ball, s: FortyPacesState): QuestAction[] {
    switch (s.step) {
      case STEP.search:
      case STEP.letter:
        return [
          { place: HOLD_PLACE, hint: "Press E to search the ship", act: searchShip },
          { place: BODY_PLACE, hint: "Press E to look", act: () => this.findLetter(player, s) },
        ];
      case STEP.wreck:
      case STEP.haul:
        return [
          ...(s.attacked ? [] : [{ place: CART_PLACE, hint: "Press E to look in the cart", act: lookInCart }]),
          ...(countItem(inventoryOf(player), "salvage") > 0 ? [] : [{ place: HOLD_PLACE, hint: "Press E to climb into the hold", act: () => this.enterHold(player, s) }]),
        ];
      case STEP.done:
        return [{ place: SUMMON_PLACE, hint: "Press E to summon the Warden", act: () => this.summon(player) }];
      default:
        return [];
    }
  }

  /** Who finished the quest can fight the sea again, as often as it wants. */
  private summon(player: Ball): Dialog {
    return {
      speaker: "The pier",
      text: "A lantern hangs on the last post. Turned to the land, it shines into an empty village. The water under the planks is very still.",
      options: [{ text: "Summon the Warden.", choose: () => this.world.enterBattle(player.id) }, { text: "Leave it." }],
    };
  }

  defeated(): void {}

  tick(): void {
    for (const player of this.world.playersNear(VILLAGE_PLACE, Infinity)) {
      const s = player.quests?.fortyPaces;
      if (!s) continue;
      const distance = Math.hypot(player.x - VILLAGE_PLACE.x, player.y - VILLAGE_PLACE.y);
      if (s.step === STEP.wreck && distance > SIGHT) s.left = true;
      // Home with a crate: the sea comes, for this player alone.
      if (s.step === STEP.haul && distance <= HOME_RANGE && removeItem(inventoryOf(player), "salvage")) this.world.enterBattle(player.id);
    }
  }

  private talk(player: Ball, s: FortyPacesState | undefined, name: string, spot: Spot): Dialog {
    if (name === ALDOUS) return spot === "cape" || !s ? aldousOnCape(player, s) : aldousInVillage(s);
    if (name === MAUD) return this.maudTalks(player, s, spot);
    if (name === JOREN) return jorenTalks(s, spot);
    return villagerTalks(name as Villager, spot === "wreck" ? "wreck" : s && s.step >= STEP.maud ? "known" : "night");
  }

  private maudTalks(player: Ball, s: FortyPacesState | undefined, spot: Spot): Dialog {
    if (spot === "wreck") return say(MAUD, "(She wrings out a sheet and does not look up.)\nSalt comes out, if you are quick.", "Walk on");
    if (!s || s.step === STEP.search) return maudAtNight();
    if (s.step === STEP.letter && !hasLetter(player)) return maudAtNight();
    if (s.step === STEP.letter) return say(MAUD, "Where did you get that? ...Give it to me. I do the letters here.", "I would rather keep it");
    if (s.step === STEP.maud) return atMaudsDoor(s);
    if (s.step === STEP.confession) return s.twelfth ? this.maudGivesLetter(player, s) : this.maudConfesses(player, s);
    return say(MAUD, "I have nothing to say to you.", "Walk on");
  }

  /** The young woman on the beach, and the letter in her coat. It needs a free slot. */
  private findLetter(player: Ball, s: FortyPacesState): Dialog {
    if (hasLetter(player)) return say("The beach", "You closed her coat again. There is nothing else that you can do for her.", "Step back");
    return scene(
      [
        ["The beach", "A young woman lies on her back, as if she is looking at the sky. She has been dead for hours. Her shoes are made for the street, not for a ship.", "Look closer"],
        ["The beach", "In her coat is a letter, folded into waxed cloth. It is dry. At the top of the page somebody drew a row of little gulls. Thirteen.", "Read it"],
        ["The letter", THIRTEENTH_LETTER, "Take it with you"],
      ],
      () => {
        if (addItem(inventoryOf(player), "gullLetter")) s.step = STEP.letter;
        else this.world.tell(player.id, { type: "notice", text: INVENTORY_FULL });
        return null;
      },
    );
  }

  /** Takes a crate out of the hold. After a lost fight it can be done again, and then the sea comes again. */
  private enterHold(player: Ball, s: FortyPacesState): Dialog {
    const take = () => {
      if (countItem(inventoryOf(player), "salvage") > 0) return;
      if (!addItem(inventoryOf(player), "salvage")) {
        this.world.tell(player.id, { type: "notice", text: INVENTORY_FULL });
        return;
      }
      s.step = STEP.haul;
      if (!s.attacked) this.world.tell(player.id, { type: "questNews", text: "Far away on the cape, the two lights do not stand the way they did." });
    };
    return {
      speaker: "The hold",
      text: s.attacked
        ? "There is enough left, and nobody else is going to fetch it. Whatever came for the village still waits for somebody to come home with a crate."
        : "Crates, row upon row. On the nearest one stands GREY GULL, and below that the name of a shop in the town. It is heavy.",
      options: [{ text: "Take a crate.", choose: take }, { text: "Leave it." }],
    };
  }

  private maudConfesses(player: Ball, s: FortyPacesState): Dialog {
    return scene(
      [
        [MAUD, "You are alive. I lay under the table. I counted the voices, one by one, when they stopped.", "Where are the others?"],
        [MAUD, "There are no others.\nSit down. I want to say it once, to somebody who will leave again.", "Sit down"],
        [
          MAUD,
          "We move the low lamp. Forty paces. Then a ship comes in exactly as it should, and runs onto the sand. We fetch the crew, we give them soup, and at night we take what will not be missed. In the morning the lamp is back, and the captain thinks that it was his own mistake. Nobody ever died of it.",
          "Until the Grey Gull",
        ],
        [
          MAUD,
          "Linne worked for the people who insure the ships. She had seen it in their books. She wrote that she was coming home, and that he had to stop. I read that, and I told him there was no post. I wanted to talk to her first.",
          "But you moved the lamp again",
        ],
        [
          MAUD,
          "We did. I knew that she could be on any ship that came. I only had to say so. But then I would have had to say the rest too. So I said nothing, and Aldous carried the lamp.",
          "You said that everybody knew",
        ],
        [
          MAUD,
          "You saw how he looked at me. I could not stand there alone. They did not know about her, not one of them. It was one word. I still do not understand why he believed it so quickly.",
          "And the lights?",
        ],
        [
          MAUD,
          "His grandfather told all of us the same story, when we were small. What comes when you turn the lamps to the land. You give the sea somebody you love, and then you say the names. Mine first, I think. I wonder whether he said his own.",
          "Where is the letter?",
        ],
      ],
      () => {
        s.twelfth = true;
        return this.maudGivesLetter(player, s);
      },
    );
  }

  /** Maud gives the twelfth letter, which needs a free slot. After that, and not before, she makes her offer. */
  private maudGivesLetter(player: Ball, s: FortyPacesState): Dialog {
    const inventory = inventoryOf(player);
    if (s.laid || countItem(inventory, "twelfthLetter") > 0) return this.maudOffers(player, s);
    return scene(
      [
        [MAUD, "(She takes it from behind the stove. It was never burned.)\nTwelve gulls. Keep it. I have read it often enough.", "Read it"],
        ["The letter", TWELFTH_LETTER, "Fold it up"],
      ],
      () => (addItem(inventory, "twelfthLetter") ? this.maudOffers(player, s) : noHandFree()),
    );
  }

  /** The end: take the treasure and say nothing, or kill her. */
  private maudOffers(player: Ball, s: FortyPacesState): Dialog {
    return {
      speaker: MAUD,
      text: "Under the floor is what we kept, of all those years. There is nobody left to share it with. Take it, and let me walk up that road. If they ask you in the town, it was a storm. It happens.",
      options: [
        { text: `Take the chest, and say it was a storm. (${TREASURE_COINS.toLocaleString("en-US")} coins)`, choose: () => this.finish(player, s, "treasure") },
        { text: `Kill her. (${DEATH_XP.toLocaleString("en-US")} XP)`, choose: () => this.killMaud(player, s) },
        { text: "I have to think about it." },
      ],
    };
  }

  private killMaud(player: Ball, s: FortyPacesState): Dialog {
    return {
      speaker: MAUD,
      text: "(She does not run. She sits down, and pulls her apron straight.)\nWill you put the lamp back, afterwards? There are ships.\n(Choose the element that gets the XP.)",
      options: ELEMENTS.map((element) => ({
        text: element.charAt(0).toUpperCase() + element.slice(1),
        choose: () => this.finish(player, s, "death", element),
      })),
    };
  }

  /** Ends the quest with its reward, and the Driftmoor Shell (one is enough). */
  private finish(player: Ball, s: FortyPacesState, ending: QuestEnding, element?: Element): Dialog | null {
    if (s.step !== STEP.confession) return null;
    const inventory = inventoryOf(player);
    const hasShell = countItem(inventory, "driftmoorShell") > 0;
    if (!hasShell && !addItem(inventory, "driftmoorShell")) {
      return noHandFree();
    }
    s.step = STEP.done;
    s.ending = ending;
    const shell = () =>
      hasShell
        ? null
        : say("The Driftmoor Shell", "On her window sill lies a shell. Blow on it, wherever you are, and it brings you to the lamps on the cape. (Click it in your inventory.)", "Keep it");
    if (ending === "death" && element) {
      player.elementXp[element] += DEATH_XP;
      return say("The village", "It does not take long. Afterwards you hear the sea again, and nothing else.", "Look around", shell);
    }
    player.coins = (player.coins ?? 0) + TREASURE_COINS;
    this.world.tell(player.id, { type: "coins", coins: TREASURE_COINS });
    return say("The village", "The chest is heavier than the crate was. Maud walks up the road without a coat, and does not look back.", "Look around", shell);
  }
}

const noHandFree = (): Dialog => say(MAUD, "You have no hand free. Make some room in your inventory, and come back. I am not going anywhere.", "I will be back");

/** Does the player have the letter with the thirteen gulls? Who saved before it was an item can take it on the beach again. */
function hasLetter(player: Ball): boolean {
  return countItem(inventoryOf(player), "gullLetter") > 0;
}

/* ---- Aldous, his lamps and his house ---- */

function aldousOnCape(player: Ball, s: FortyPacesState | undefined): Dialog {
  if (!s) return aldousAsks(player);
  if (s.step <= STEP.letter && !hasLetter(player)) return say(ALDOUS, "Nobody? ...Did you look on the beach too? The sea does not keep everything it takes.", "I will look again");
  if (s.step > STEP.letter) return say(ALDOUS, "Go ahead to Maud. I have to go by the beach first.");
  return scene(
    [
      [ALDOUS, "And? Is there anybody?", "A young woman. She is dead"],
      [ALDOUS, "We have no young women here. They all leave. ...What is that you have there?", "A letter"],
      [
        ALDOUS,
        "I cannot read. Show me anyway.\n(He holds it next to the lamp. He does not look at the words. His finger goes along the top of the page, from gull to gull. Then it does that again.)",
        "Thirteen",
      ],
      [ALDOUS, "I have eleven at home. ...What does it say?", "Read it to him"],
      ["The letter", THIRTEENTH_LETTER, "Fold it up"],
      [ALDOUS, "(For a long time he only looks at the lamp.)\nThere was no last letter. There is one person who fetches my post.", "Give him the letter"],
    ],
    () => {
      if (!removeItem(inventoryOf(player), "gullLetter")) return null;
      s.step = STEP.maud;
      return say(ALDOUS, "(He puts it inside his coat, on the dry side.)\nMaud. You will find her in the village, in front of her door. Wait for me there. I have to go by the beach first.", "I will wait");
    },
  );
}

/** The first talk, with the promise that begins the quest. */
function aldousAsks(player: Ball): Dialog {
  return scene(
    [
      [
        ALDOUS,
        "You are standing in the light. ...There. Every ship to the town steers by these two. As long as one lamp stands right above the other, you are in the channel, and you are safe.",
        "There is a ship on the beach",
      ],
      [
        ALDOUS,
        "The Grey Gull. I saw her come round the point, just before the wind turned. After that I saw nothing more. In the village they say that nobody can have come through it.",
        "Did anybody go and look?",
      ],
    ],
    () => ({
      speaker: ALDOUS,
      text: "No. And I cannot leave the lamps, not tonight. If somebody is still alive out there, I would like to know it. (This story is meant for an average level of 20 or more.)",
      options: [
        {
          text: "I will look.",
          choose: () => {
            (player.quests ??= {}).fortyPaces ??= startFortyPaces();
            return say(ALDOUS, "She lies to the east of the cape. (Press Q to open your quest log.)", "Go");
          },
        },
        { text: "Not tonight." },
      ],
    }),
  );
}

function aldousInVillage(s: FortyPacesState): Dialog {
  if (s.step === STEP.maud) return atMaudsDoor(s);
  if (s.step === STEP.joren) return aldousAndJoren(s);
  if (s.left) {
    return say(
      ALDOUS,
      "(He stands in the empty street as if he wants to hit something, and there is nobody left to hit.)\nEvery cart. They took every cart there is. ...What are you looking at? Go. Bring it home, all of it.",
      "Leave him",
    );
  }
  return say(ALDOUS, "Go with them. Carry something heavy.", "Leave him");
}

function knock(s: FortyPacesState | undefined): Dialog {
  if (!s || s.step <= STEP.letter) {
    return say("A locked door", "Nobody is home. Through the window you see a table with one chair. On the shelf above it lies a small pile of letters, very straight.", "Walk away");
  }
  if (s.step < STEP.haul) return say("The house of Aldous", "The door is locked. A trail of wet sand goes in under it. None comes out.", "Walk away");
  return say(
    "The house of Aldous",
    "The door is open. The bed is made with the good sheets, and in the middle they are wet. The shelf is empty. A trail of wet sand goes out of the door, towards the cape.",
    "Walk away",
  );
}

/** What E does at the lamps on the cape. */
function lampActions(player: Ball, s: FortyPacesState | undefined): QuestAction[] {
  const hint = "Press E to look at the lamps";
  if (s && s.step >= STEP.confession) {
    const letters = { place: LOW_LAMP, hint, act: () => lettersAtLamps(player, s) };
    return lampsTurned(s) ? [letters, { place: TURNED_LAMP, hint: "Press E to look at the low lamp", act: () => turnedLamp(s) }] : [letters];
  }
  return lampsTurned(s) ? [LOW_LAMP, TURNED_LAMP].map((place) => ({ place, hint, act: lampsMoved })) : [{ place: LOW_LAMP, hint, act: lampsInOrder }];
}

function lampsInOrder(): Dialog {
  return say(
    "The lamps",
    "A high lamp on a post, that stands fast, and a low one with a handle. There are two worn spots in the grass, forty paces apart. The low lamp stands on one of them.",
    "Step back",
  );
}

function lampsMoved(): Dialog {
  return say(
    "The lamps",
    "The low lamp stands on the land side now, in grass where no lamp ever stood. Look along the two of them, and you look at the village.\nIn the sand a pair of feet went down to the water. They sank in deep. The same feet came back, and on the way back they did not.",
    "Step back",
  );
}

/** What Aldous left behind. */
function lettersAtLamps(player: Ball, s: FortyPacesState): Dialog {
  if (s.laid) return say("The lamps", "Thirteen letters under thirteen stones. The wind turns up the corners, but none of them goes.", "Step back");
  const text =
    "A coat hangs on the post of the high lamp. Below it letters lie in a row, each under a stone, in the order of their gulls. One, two, three. After the eleventh there is an open place. Then comes the last one.\nThere is one trail in the sand, down to the water.";
  // Who finished the quest before the letter was an item can lay it there without it.
  const hasIt = countItem(inventoryOf(player), "twelfthLetter") > 0;
  if (!s.twelfth || (!hasIt && s.step !== STEP.done)) return say("The lamps", text, "Step back");
  const lay = () => {
    removeItem(inventoryOf(player), "twelfthLetter");
    s.laid = true;
  };
  return { speaker: "The lamps", text, options: [{ text: "Lay the twelfth letter in the open place.", choose: lay }, { text: "Step back." }] };
}

function turnedLamp(s: FortyPacesState): Dialog {
  const carryBack = () => {
    s.lampBack = true;
  };
  return {
    speaker: "The low lamp",
    text: "It still burns, and it still shows the way to the village. The handle is worn smooth by one hand.",
    options: [{ text: "Carry it back to its old spot.", choose: carryBack }, { text: "Leave it." }],
  };
}

/* ---- The beach and the wreck ---- */

function searchShip(): Dialog {
  return say(
    "The Grey Gull",
    "The hatch hangs open. Nobody answers. Below deck hang eleven hammocks, and behind a curtain there is one bunk with clean sheets. Somebody paid for that one.",
    "Climb out",
  );
}

function lookInCart(): Dialog {
  return say(
    "A handcart",
    "The wheels are greased, so that they make no sound. At the bottom, under a sail, lies the name plate of a ship. Somebody began to file the letters off and got tired of it. MARIGOLD.",
    "Put the sail back",
  );
}

/* ---- The two talks in the village ---- */

/** Aldous asks Maud for the letter that is missing. */
function atMaudsDoor(s: FortyPacesState): Dialog {
  return scene(
    [
      [ALDOUS, "(His sleeves are wet to the elbows.)\nThirteen, Maud. I have eleven.", "Say nothing"],
      [MAUD, "Letters get lost, Aldous. You know how it goes with the post.", "Say nothing"],
      [ALDOUS, "She wrote that she was coming home.", "Say nothing"],
      [MAUD, "...Yes. But not when! And not on which ship. I wanted to tell you. Then it was a week later, and then it was two.", "Say nothing"],
      [ALDOUS, "Give it to me.", "Say nothing"],
      [MAUD, "I burned it.\n(She looks at her stove when she says that. It is cold, and swept clean.)", "Say nothing"],
      [ALDOUS, "Who else knew?", "Say nothing"],
      [MAUD, "(She looks at his hands.)\nEverybody.", "Look at Aldous"],
    ],
    () => {
      s.step = STEP.joren;
      return say(ALDOUS, "(He nods slowly, as if somebody told him what something costs.)\nJoren has never lied to me. Not in sixty years.", "Go with him");
    },
  );
}

/** Aldous wants to hear it from Joren. They do not talk about the same thing, and neither of them notices. */
function aldousAndJoren(s: FortyPacesState): Dialog {
  return scene(
    [
      [ALDOUS, "You all knew.", "Say nothing"],
      [JOREN, "(He puts down the rope that he was mending. He does not look up.)\nWe all knew that it could happen one day.", "Say nothing"],
      [ALDOUS, "And nobody said a word.", "Say nothing"],
      [JOREN, "What was there to say? We had to eat.", "Say nothing"],
      [ALDOUS, "(He looks at him for a long time.)\nYes. You had to eat.", "Say nothing"],
    ],
    () => {
      s.step = STEP.asked;
      return jorenAsks(s);
    },
  );
}

function jorenAsks(s: FortyPacesState): Dialog {
  const come = () => {
    s.step = STEP.wreck;
    return say(JOREN, "Then go ahead. We bring the carts.", "Go");
  };
  return {
    speaker: JOREN,
    text: "We leave him alone today. That is better. ...The sand falls dry at noon. The next storm takes the Gull, with everything that is in her, and the dead have no use for it. You have two good arms. There is a share in it for you.",
    options: [{ text: "I will come.", choose: come }, { text: "Not now." }],
  };
}

function jorenTalks(s: FortyPacesState | undefined, spot: Spot): Dialog {
  if (!s || s.step <= STEP.letter) return jorenAtNight();
  if (s.step === STEP.maud) return say(JOREN, "So it was Linne. ...I carried that girl on my shoulders.", "Walk on");
  if (s.step === STEP.joren) return aldousAndJoren(s);
  if (s.step === STEP.asked) return jorenAsks(s);
  if (spot === "wreck") return say(JOREN, "Down in the hold. The heavy ones are the good ones. Then up the road with it, before the water is back.", "Go");
  return say(JOREN, "Go ahead. We are right behind you with the carts.", "Go");
}
