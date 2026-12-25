import {
  BANKER,
  BANKER_PLACE,
  BANK_MAX_SLOTS,
  BANK_OPEN_COST,
  BANK_SLOTS_STEP,
  TALK_HINT,
  bankUpgradeCost,
  emptyBank,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";


/**
 * The Banker in the starter town (see Bank in docs/DESIGN.md): a talk opens an account, the bank
 * window, or more slots. It is not a quest, but it talks like the people of the quests.
 */
export class Banker implements Quest {
  private world: QuestWorld;

  constructor(world: QuestWorld) {
    this.world = world;
  }

  spawnNpcs(): void {
    this.world.spawnFriendly(BANKER, BANKER_PLACE.x, BANKER_PLACE.y);
  }

  actions(player: Ball): QuestAction[] {
    return [{ place: BANKER_PLACE, hint: TALK_HINT, act: () => this.talk(player) }];
  }

  defeated(): void {}

  tick(): void {}

  private talk(player: Ball): Dialog {
    if (!player.bank) {
      return {
        speaker: BANKER,
        text: `Welcome to the bank. An account keeps ${BANK_SLOTS_STEP} kinds of items safe for you, as many of each as you like, whatever happens out there. Opening one costs ${BANK_OPEN_COST} coins.`,
        options: [{ text: `Open an account (${BANK_OPEN_COST} coins)`, choose: () => this.open(player) }, { text: "Goodbye" }],
      };
    }
    const full = player.bank.length >= BANK_MAX_SLOTS;
    return {
      speaker: BANKER,
      text: `Welcome back. Your account has ${player.bank.length} slots${full ? ", as many as we have" : ""}.`,
      options: [
        { text: "Open my bank", choose: () => this.world.tell(player.id, { type: "bank" }) },
        ...(full ? [] : [{ text: `Buy ${BANK_SLOTS_STEP} more slots (${bankUpgradeCost(player.bank.length).toLocaleString("en-US")} coins)`, choose: () => this.upgrade(player) }]),
        { text: "Goodbye" },
      ],
    };
  }

  private open(player: Ball): Dialog {
    if (player.bank) return this.talk(player);
    if ((player.coins ?? 0) < BANK_OPEN_COST) return say(BANKER, `An account costs ${BANK_OPEN_COST} coins. Come back when you have them.`);
    player.coins = (player.coins ?? 0) - BANK_OPEN_COST;
    player.bank = emptyBank();
    return {
      speaker: BANKER,
      text: `Your account is open: ${BANK_SLOTS_STEP} slots, all yours.`,
      options: [{ text: "Open my bank", choose: () => this.world.tell(player.id, { type: "bank" }) }, { text: "Goodbye" }],
    };
  }

  private upgrade(player: Ball): Dialog {
    if (!player.bank) return this.talk(player);
    if (player.bank.length >= BANK_MAX_SLOTS) return say(BANKER, "Your account is as big as it gets.");
    const cost = bankUpgradeCost(player.bank.length);
    if ((player.coins ?? 0) < cost) return say(BANKER, `More slots cost ${cost.toLocaleString("en-US")} coins. Come back when you have them.`);
    player.coins = (player.coins ?? 0) - cost;
    player.bank = [...player.bank, ...emptyBank()];
    return this.talk(player);
  }
}
