import { COINS_EARNED, capitalize, count } from "@prymoris/shared";
import {
  ALDOUS,
  ALDOUS_CAPE_SPOT,
  ALDOUS_DOOR,
  BODY_PLACE,
  CART_PLACE,
  ELEMENTS,
  HOLD_PLACE,
  INVENTORY_FULL,
  JOREN,
  LOW_LAMP,
  MAUD,
  MAUD_DOOR,
  BOSS_BOARD_PLACES,
  bossBoardHint,
  SUMMON_PLACE,
  TALK_HINT,
  VILLAGE_PLACE,
  addItem,
  countItem,
  ownsItem,
  removeItem,
  type Element,
  type QuestEnding,
  type Villager,
} from "@prymoris/shared";
import { addXp, type Ball } from "./ball";
import { PERSON_SPOTS, SIGHT, near, whereIs, type Spot } from "./fortyPacesPeople";
import { STEP, startFortyPaces, type FortyPacesState } from "./fortyPacesState";
import { Walks } from "./fortyPacesWalks";
import { THIRTEENTH_LETTER, TWELFTH_LETTER, jorenAtNight, maudAtNight, villagerTalks } from "./fortyPacesTexts";
import { inventoryOf } from "./jobs";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld, type Viewer } from "./quests";

/** The quest "Forty Paces" (see Quests in docs/DESIGN.md): what happens at its places. */

/** The reward for killing Maud: this much XP in an element of choice. */
export const DEATH_XP = 40_000;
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
  private walks: Walks;

  constructor(world: QuestWorld) {
    this.world = world;
    this.walks = new Walks(world);
  }

  spawnNpcs(): void {
    for (const { name, spot, place } of PERSON_SPOTS) this.people.push({ id: this.world.spawnFriendly(name, place.x, place.y), name, spot });
  }

  hidden(viewer: Viewer): string[] {
    const s = viewer.quests?.fortyPaces;
    const walking = this.walks.isOn(viewer.id);
    return [...this.people.filter((p) => whereIs(p.name, s, viewer, walking) !== p.spot).map((p) => p.id), ...this.walks.hidden(viewer.id)];
  }

  actions(player: Ball): QuestAction[] {
    const s = player.quests?.fortyPaces;
    const walking = this.walks.isOn(player.id);
    const people = PERSON_SPOTS.filter(({ name, spot }) => whereIs(name, s, player, walking) === spot);
    return [
      ...people.map(({ name, spot, place }) => ({ place, hint: TALK_HINT, act: () => this.talk(player, s, name, spot) })),
      ...lampActions(s),
      ...(s ? this.stepActions(player, s) : []),
      { place: ALDOUS_DOOR, hint: "Press {action} to knock", act: () => knock(s) },
    ];
  }

  /** What a player can do at this step, besides talking. */
  private stepActions(player: Ball, s: FortyPacesState): QuestAction[] {
    const maudInside = s.step === STEP.confession || (s.step === STEP.haul && s.attacked);
    const board = s.step >= STEP.confession ? [{ place: BOSS_BOARD_PLACES.warden, hint: bossBoardHint("warden"), act: () => this.world.tell(player.id, { type: "board", board: "warden" }) }] : [];
    return [...board, ...(maudInside ? [{ place: MAUD_DOOR, hint: "Press {action} to knock", act: () => this.atMaudsHouse(player, s) }] : []), ...this.placesOfStep(player, s)];
  }

  private placesOfStep(player: Ball, s: FortyPacesState): QuestAction[] {
    switch (s.step) {
      case STEP.search:
      case STEP.letter:
        return [
          { place: HOLD_PLACE, hint: "Press {action} to search the ship", act: searchShip },
          { place: BODY_PLACE, hint: "Press {action} to look", act: () => this.findLetter(player, s) },
        ];
      case STEP.wreck:
      case STEP.haul:
        return [
          ...(s.attacked ? [] : [{ place: CART_PLACE, hint: "Press {action} to look in the cart", act: lookInCart }]),
          ...(countItem(inventoryOf(player), "salvage") > 0 ? [] : [{ place: HOLD_PLACE, hint: "Press {action} to climb into the hold", act: () => this.enterHold(player, s) }]),
        ];
      case STEP.done:
        return [{ place: SUMMON_PLACE, hint: "Press {action} to summon the Warden", act: () => this.summon(player) }];
      default:
        return [];
    }
  }

  /** Who finished the quest can fight the sea again, as often as it wants. */
  private summon(player: Ball): Dialog {
    return {
      speaker: "The pier",
      text: "A lantern hangs on the last post, in front of an empty village. The water under the planks is very still, as if it waits for a name.",
      options: [{ text: "Summon the Warden.", choose: () => this.world.enterBattle(player.id) }, { text: "Leave it." }],
    };
  }

  defeated(): void {}

  tick(dtMs: number): void {
    this.walks.forgetGone();
    for (const player of this.world.playersNear(VILLAGE_PLACE, Infinity)) {
      const s = player.quests?.fortyPaces;
      if (!s) continue;
      this.walkOn(player, s, dtMs);
      const distance = Math.hypot(player.x - VILLAGE_PLACE.x, player.y - VILLAGE_PLACE.y);
      if (s.step === STEP.wreck && distance > SIGHT) s.left = true;
      // Home with a crate: the sea comes, for this player alone.
      if (s.step === STEP.haul && distance <= HOME_RANGE && removeItem(inventoryOf(player), "salvage")) this.world.enterBattle(player.id);
    }
  }

  /**
   * Aldous begins to walk when the player closes the last talk on the cape. If nobody can follow him, he is there already.
   * The village walks to the wreck with a player that said it comes along, and home with a player that took a crate out of the hold.
   */
  private walkOn(player: Ball, s: FortyPacesState, dtMs: number): void {
    if (s.step === STEP.maud && s.linne !== "home" && !this.walks.isOn(player.id)) {
      if (this.world.talking(player.id)) return;
      if (s.linne === "beach" && near(player, ALDOUS_CAPE_SPOT)) this.walks.startAldous(player.id);
      else s.linne = "home";
    }
    if (s.step === STEP.wreck && !s.left && !this.walks.isOn(player.id) && near(player, VILLAGE_PLACE) && !this.world.talking(player.id)) {
      this.walks.startToWreck(player.id);
    }
    if (s.step === STEP.haul && !s.attacked && !this.walks.isGoingHome(player.id) && near(player, HOLD_PLACE) && countItem(inventoryOf(player), "salvage") > 0) {
      this.walks.startHome(player.id);
    }
    this.walks.tick(player, s, dtMs);
  }

  private talk(player: Ball, s: FortyPacesState | undefined, name: string, spot: Spot): Dialog {
    if (name === ALDOUS) return spot === "cape" || !s ? aldousOnCape(player, s) : aldousInVillage(s);
    if (name === MAUD) return this.maudTalks(player, s, spot);
    if (name === JOREN) return jorenTalks(s, spot);
    return villagerTalks(name as Villager, spot === "wreck" ? "wreck" : s && s.step >= STEP.maud && s.linne === "home" ? "known" : "night");
  }

  private maudTalks(player: Ball, s: FortyPacesState | undefined, spot: Spot): Dialog {
    if (spot === "wreck") return say(MAUD, "(She wrings out a sheet and does not look up.)\nSalt comes out, if you are quick.", "Walk on");
    if (!s || s.step === STEP.search) return maudAtNight();
    if (s.step === STEP.letter && !hasLetter(player)) return maudAtNight();
    if (s.step === STEP.letter) return say(MAUD, "Where did you get that? ...Give it to me. I handle the letters here.", "I'd rather keep it");
    if (s.step === STEP.maud && (s.linne !== "home" || this.walks.isOn(player.id))) return say(MAUD, "They say that he left his lamps. He never leaves his lamps. ...What did you tell him?", "Wait for him");
    if (s.step === STEP.maud) return atMaudsDoor(s);
    return say(MAUD, "I have nothing to say to you.", "Walk on");
  }

  /** The young woman on the beach, and the letter in her coat. It needs a free slot. */
  private findLetter(player: Ball, s: FortyPacesState): Dialog {
    if (hasLetter(player)) return say("The beach", "You closed her coat again. There is nothing more you can do for her.", "Step back");
    return scene(
      [
        ["The beach", "A young woman lies on her back, as if she is looking at the sky. She has been dead for hours. Her shoes look fancy, made for city life, not for a ship.", "Look closer"],
        ["The beach", "In her coat is a letter, folded into waxed cloth. It is dry. At the top of the page somebody drew a row of little gulls.", "Read it"],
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
      if (!s.attacked) this.world.tell(player.id, { type: "questNews", text: "Far away on the cape somebody calls names over the water, one after the other." });
    };
    return {
      speaker: "The hold",
      text: s.attacked
        ? "There is enough left, and nobody else is going to fetch it. Whatever came for the village still waits for somebody to come home with a crate."
        : "Crates, row upon row. The nearest one is marked GREY GULL, with the name of a shop in the town below it. It is heavy.",
      options: [{ text: "Take a crate.", choose: take }, { text: "Leave it." }],
    };
  }

  /** Maud is in her house. Only who has beaten the sea gets her to open the door, and to talk. */
  private atMaudsHouse(player: Ball, s: FortyPacesState): Dialog {
    if (s.step !== STEP.confession) return say("The house of Maud", "The door is bolted. Behind it somebody breathes, and then holds her breath.", "Walk away");
    return s.confessed ? this.maudOffers(player, s) : this.maudConfesses(player, s);
  }

  private maudConfesses(player: Ball, s: FortyPacesState): Dialog {
    return scene(
      [
        ["The house of Maud", "The door is bolted. Nobody answers, but behind it a chair moves.", "Maud. Open the door"],
        [MAUD, "Go away. They're all dead. What more do you want?", "Open it, or I'll kick it in"],
        [MAUD, "(The bolt slides back. She has a bread knife in her hand, and doesn't know what to do with it.)\nThere. Now you've seen me. Go.", "Not before you talk"],
        [MAUD, "You read him that letter yourself. You know what we did.", "I want to hear it from you"],
        [
          MAUD,
          "Forty paces, that's all it is. Then a ship comes in exactly as it should, and runs onto the sand. We fetch the crew, we give them soup, and at night we take what won't be missed. In the morning the lamp is back, and the captain thinks it was his own mistake. Nobody ever died of it.",
          "Until the Grey Gull",
        ],
        [
          MAUD,
          "She wrote that she knew, and that she was coming home. Was I supposed to read him that? I told him there was no post. I wanted to talk to her first. She would have listened to me.",
          "And then you moved the lamp again",
        ],
        [
          MAUD,
          "The flour was finished. I knew she could be on any ship that came. All I had to do was say so. But then I would have had to say the rest too. So I said nothing, and Aldous carried the lamp.",
          "You told him that everybody knew",
        ],
        [
          MAUD,
          "You were there. You saw how he looked at me. I couldn't stand there alone. They didn't know she was coming, not one of them. It was one word. I thought he would go to Joren, and Joren would tell him that it wasn't true.",
          "He did go to Joren",
        ],
        [MAUD, "And? What did Joren say?\n...No. Don't tell me.", "Say nothing"],
      ],
      () => {
        s.confessed = true;
        return this.maudOffers(player, s);
      },
    );
  }

  /** The end: take the treasure and say nothing, or kill her. */
  private maudOffers(player: Ball, s: FortyPacesState): Dialog {
    return {
      speaker: MAUD,
      text: "Everything we kept, all those years, is under the floor. There's nobody left to share it with. Take it, and let me walk up that road. If they ask you in the town, it was a storm. It happens.",
      options: [
        { text: `Take the chest, and say it was a storm. (${TREASURE_COINS.toLocaleString("en-US")} coins)`, choose: () => this.finish(player, s, "treasure") },
        { text: `Kill her. (${DEATH_XP.toLocaleString("en-US")} XP)`, choose: () => this.killMaud(player, s) },
        { text: "I need to think about it." },
      ],
    };
  }

  private killMaud(player: Ball, s: FortyPacesState): Dialog {
    return {
      speaker: MAUD,
      text: "(She does not run. She sits down, and pulls her apron straight.)\nWill you keep the lamps burning, afterwards? There are ships.\n(Choose the element that gets the XP.)",
      options: ELEMENTS.map((element) => ({
        text: capitalize(element),
        choose: () => this.finish(player, s, "death", element),
      })),
    };
  }

  /** Ends the quest with its reward, and the Driftmoor Shell (one is enough). */
  private finish(player: Ball, s: FortyPacesState, ending: QuestEnding, element?: Element): Dialog | null {
    if (s.step !== STEP.confession) return null;
    const inventory = inventoryOf(player);
    const hasShell = ownsItem("driftmoorShell", player);
    if (!hasShell && !addItem(inventory, "driftmoorShell")) {
      return noHandFree();
    }
    s.step = STEP.done;
    s.ending = ending;
    const shell = () =>
      hasShell
        ? null
        : say("The Driftmoor Shell", "A shell lies on her window sill. Blow on it, wherever you are, and it brings you to the pier of the village. (Click it in your inventory.)", "Keep it");
    if (ending === "death" && element) {
      addXp(player, element, DEATH_XP);
      return say("The village", "It does not take long. Afterwards you hear the sea again, and nothing else.", "Look around", shell);
    }
    player.coins = (player.coins ?? 0) + TREASURE_COINS;
    count((player.counts ??= {}), COINS_EARNED, TREASURE_COINS);
    this.world.tell(player.id, { type: "coins", coins: TREASURE_COINS });
    return say("The village", "The chest is heavier than the crate was. Maud walks up the road without a coat, and does not look back.", "Look around", shell);
  }
}

const noHandFree = (): Dialog => say(MAUD, "Your hands are full. Make some room in your inventory, and come back. I'm not going anywhere.", "I'll be back");

/** Does the player have the letter with the thirteen gulls? Who saved before it was an item can take it on the beach again. */
function hasLetter(player: Ball): boolean {
  return countItem(inventoryOf(player), "gullLetter") > 0;
}

/* ---- Aldous, his lamps and his house ---- */

function aldousOnCape(player: Ball, s: FortyPacesState | undefined): Dialog {
  if (!s) return aldousAsks(player);
  if (s.step <= STEP.letter && !hasLetter(player)) return say(ALDOUS, "Nobody? ...Did you look on the beach too? The sea doesn't keep everything it takes.", "I'll look again");
  if (s.step > STEP.letter) return say(ALDOUS, "Are you coming?", "Go with him");
  return scene(
    [
      [ALDOUS, "And? Is there anybody?", "A young woman. She is dead"],
      [ALDOUS, "We have no young women here. They all left. ...What's that you've got there?", "A letter"],
      [
        ALDOUS,
        "I can't read. But show me anyway!\n(He holds it next to the lamp. He does not look at the words. His finger goes along the top of the page, from gull to gull. Then it does that again.)",
        "Thirteen",
      ],
      [ALDOUS, "I have eleven at home. ...What does the letter say? Can you read it to me?", "Read it to him"],
      ["The letter", THIRTEENTH_LETTER, "Fold it up"],
      [ALDOUS, "I never got that last letter. ...Only one person fetches my post.", "Give him the letter"],
    ],
    () => {
      if (!removeItem(inventoryOf(player), "gullLetter")) return null;
      s.step = STEP.maud;
      return say(ALDOUS, "(His face darkens.)\nMaud.\n...Screw these lamps. I'm bringing my girl home. And then I have somebody to pay a visit.", "Go with him");
    },
  );
}

/** The first talk, with the promise that begins the quest. */
function aldousAsks(player: Ball): Dialog {
  return scene(
    [
      [
        ALDOUS,
        "You're standing in the light. ...There. Every ship to the town steers by these two. First by the pair on the rocks in the west, and then by mine. As long as a ship keeps one lamp right above the other, it's in the channel, and safe from the cliffs.",
        "There's a ship on the beach",
      ],
      [
        ALDOUS,
        "The Grey Gull. I saw her come round the point, just before the wind turned. After that I saw nothing. In the village they say that nobody could have come through it.",
        "Did anybody go and look?",
      ],
    ],
    () => ({
      speaker: ALDOUS,
      text: "No. And I can't leave the lamps, not tonight. If anybody is still alive out there, I want to know. (This story is meant for an average level of 35 or more.)",
      options: [
        {
          text: "I'll look.",
          choose: () => {
            (player.quests ??= {}).fortyPaces ??= startFortyPaces();
            return say(ALDOUS, "The shipwreck lies on the beach, to the west of the cape. (Press {questLog} to open your quest log.)", "Go");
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
      "Every cart. They took every cart there is. ...What are you looking at? Go. Bring it home, all of it.",
      "Leave him",
    );
  }
  return say(ALDOUS, "Go with them. Carry something heavy.", "Leave him");
}

function knock(s: FortyPacesState | undefined): Dialog {
  if (!s || s.linne !== "home") {
    return say("A locked door", "Nobody is home. Through the window you see a table with one chair. On the shelf above it lies a small pile of letters, very straight.", "Walk away");
  }
  if (s.step < STEP.haul) return say("The house of Aldous", "The door is locked. A trail of wet sand goes in under it.", "Walk away");
  return say(
    "The house of Aldous",
    "The door is open. The bed is made with the good sheets, and in the middle they are wet. The shelf is empty. A trail of wet sand goes out of the door, towards the cape.",
    "Walk away",
  );
}

/** What E does at the lamps on the cape. */
function lampActions(s: FortyPacesState | undefined): QuestAction[] {
  const act = () => (s && s.step >= STEP.confession ? lettersAtLamps() : s?.step === STEP.haul ? lampsAlone() : lampsInOrder());
  return [{ place: LOW_LAMP, hint: "Press {action} to look at the lamps", act }];
}

function lampsInOrder(): Dialog {
  return say(
    "The lamps",
    "A high lamp, fixed on its post, and a low one with a handle. There are two worn spots in the stone, forty paces apart. The low lamp stands on one of them.",
    "Step back",
  );
}

/** Aldous gave Linne to the sea, and said the names. */
function lampsAlone(): Dialog {
  return say(
    "The lamps",
    "Both lamps burn, each on its own spot, and nobody is with them.\nA trail of wet sand goes over the stone, down to the water. The footprints are deep: whoever made them carried something heavy. At the edge lies a sheet, one of the good ones, folded very straight.",
    "Step back",
  );
}

/** What Aldous left behind. */
function lettersAtLamps(): Dialog {
  return say(
    "The lamps",
    "A coat hangs on the post of the high lamp. Below it thirteen letters lie in a row, each under a stone, in the order of their gulls. The wind turns up the corners, but none of them goes.\nThere is one trail of sand over the stone, down to the water.",
    "Step back",
  );
}

/* ---- The beach and the wreck ---- */

function searchShip(): Dialog {
  return say(
    "The Grey Gull",
    "She broke in two, and her hold stands open to the sea. Nobody answers. In the half that is left of the crew's quarters hang eleven hammocks, and behind a curtain there is one bunk with clean sheets. Somebody paid for that one.",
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
      [ALDOUS, "Thirteen, Maud. And I have eleven! Where is the twelfth?", "Say nothing"],
      [MAUD, "Letters get lost, Aldous. You know how it goes with the post.", "Say nothing"],
      [ALDOUS, "Nonsense! She must have written that she was coming home!", "Say nothing"],
      [MAUD, "Alright, she did write. But she didn't say when she would come! Or on which ship. I wanted to tell you. Then it was a week later, and then it was two.", "Say nothing"],
      [ALDOUS, "Give it to me.", "Say nothing"],
      [MAUD, "(She takes a letter out of her apron. It has been folded and unfolded many times.)\nI wanted to talk to her first. That's all I wanted.", "Say nothing"],
      [ALDOUS, "(He counts the gulls, and holds it out to you.)\nTwelve. ...Read it to me. Not too loud.", "Read it to him"],
      ["The letter", TWELFTH_LETTER, "Fold it up"],
      [ALDOUS, "(He puts it in his coat, with the other one.)\nWho else knew?", "Say nothing"],
      [MAUD, "Everybody.", "Look at Aldous"],
    ],
    () => {
      s.step = STEP.joren;
      return say(ALDOUS, "Joren has never lied to me. Not in sixty years.", "Go with him");
    },
  );
}

/** Aldous wants to hear it from Joren. They do not talk about the same thing, and neither of them notices. */
function aldousAndJoren(s: FortyPacesState): Dialog {
  return scene(
    [
      [ALDOUS, "You all knew.", "Say nothing"],
      [JOREN, "We all knew it could happen one day.", "Say nothing"],
      [ALDOUS, "And nobody said a word.", "Say nothing"],
      [JOREN, "What was there to say? We had to eat.", "Say nothing"],
      [ALDOUS, "Yes. You had to eat.", "Say nothing"],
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
    return say(JOREN, "Then come. We'll bring the carts.", "Go");
  };
  return {
    speaker: JOREN,
    text: "We'll leave him alone today. That's better. ...It's low tide at noon. The next storm will take the Gull, with everything in her, and the dead have no use for it. You have two good arms. There's a share in it for you.",
    options: [{ text: "I'll come.", choose: come }, { text: "Not now." }],
  };
}

function jorenTalks(s: FortyPacesState | undefined, spot: Spot): Dialog {
  if (!s || s.linne !== "home") return jorenAtNight();
  if (s.step === STEP.maud) return say(JOREN, "So it was Linne. ...I carried that girl on my shoulders.", "Walk on");
  if (s.step === STEP.joren) return aldousAndJoren(s);
  if (s.step === STEP.asked) return jorenAsks(s);
  if (spot === "wreck") return say(JOREN, "Down in the hold. The heavy ones are the good ones. Then up the road with it, before the water is back.", "Go");
  return say(JOREN, "Go ahead. We're right behind you with the carts.", "Go");
}
