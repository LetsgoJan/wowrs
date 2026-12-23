import { ARMOUR_SELL_PRICE, SHOPKEEPER, SHOPKEEPER_PLACE } from "@wowrs/shared";
import type { Ball } from "./ball";
import type { Dialog, Quest, QuestAction, QuestWorld } from "./quests";

const TALK_HINT = "Press {action} to talk";

/**
 * The Shopkeeper of the General Store (see General Store in docs/DESIGN.md): a talk opens the store, where the player
 * sells armour. It is not a quest, but it talks like the people of the quests, like the Banker.
 */
export class Shopkeeper implements Quest {
  private world: QuestWorld;

  constructor(world: QuestWorld) {
    this.world = world;
  }

  spawnNpcs(): void {
    this.world.spawnFriendly(SHOPKEEPER, SHOPKEEPER_PLACE.x, SHOPKEEPER_PLACE.y);
  }

  actions(player: Ball): QuestAction[] {
    return [{ place: SHOPKEEPER_PLACE, hint: TALK_HINT, act: () => this.talk(player) }];
  }

  defeated(): void {}

  tick(): void {}

  private talk(player: Ball): Dialog {
    return {
      speaker: SHOPKEEPER,
      text: `Welcome to the General Store. I buy armour: ${ARMOUR_SELL_PRICE} coins a piece, whatever its element.`,
      options: [{ text: "Sell armour", choose: () => this.world.tell(player.id, { type: "store" }) }, { text: "Goodbye" }],
    };
  }
}
