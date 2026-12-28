import {
  ARENA_POTION_NOTICE,
  BANKER_PLACE,
  BANK_RANGE,
  FORGE_PLACE,
  FORGE_RANGE,
  POTION_COOLDOWN_MS,
  SHELL_PLACE,
  SHOPKEEPER_PLACE,
  STORE_RANGE,
  deposit,
  depositAll,
  emptyInventory,
  fuseSlots,
  inArena,
  moveItem,
  sellAllArmour,
  sellSlot,
  unequip,
  withdraw,
  type EquipmentSlot,
  type ItemType,
} from "@prymoris/shared";
import { buy, dropItem, useItem } from "./shop";
import type { World } from "./world";

/** What a player does with its bank (see PlayerItems.bank). */
export type BankAction =
  | { type: "deposit"; slot: number; to?: number }
  | { type: "depositAll" }
  | { type: "withdraw"; slot: number; to?: number; all?: boolean }
  | { type: "move"; from: number; to: number };

/** What a player sells to the Shopkeeper: the armour in an inventory slot, or all of it. */
export type SellAction = { type: "slot"; slot: number } | { type: "all" };

/**
 * What the players of a world do with their items: the inventory, the equipment, the Wizard's shop, the bank and the
 * General Store. The rules of the items themselves are in shop.ts and in shared.
 */
export class PlayerItems {
  constructor(private world: Pick<World, "mapId" | "player" | "isNearWizard" | "startRecall" | "tell" | "jobs">) {}

  /** Drops (throws away) the item in a slot of a player's inventory. */
  dropItem(id: string, slot: number): void {
    const ball = this.world.player(id);
    if (ball) dropItem(ball, slot);
  }

  /** Moves an item of a player's inventory to another slot; an item that is there comes in its place. */
  moveItem(id: string, from: number, to: number): void {
    const inventory = this.world.player(id)?.inventory;
    if (inventory) moveItem(inventory, from, to);
  }

  /** A player buys one of an article in the Wizard's shop (only near a Wizard). */
  buy(id: string, item: ItemType): void {
    const ball = this.world.player(id);
    if (!ball || !this.world.isNearWizard(id)) return;
    const notice = buy(ball, item);
    if (notice) this.world.tell(id, notice);
  }

  /**
   * A player with a bank account, near the Banker, puts the item of an inventory slot into its bank
   * (`deposit`) or all items (`depositAll`), takes items of a bank slot out (`withdraw`) or moves a stack in its bank (`move`).
   */
  bank(id: string, action: BankAction): void {
    const ball = this.world.player(id);
    if (!ball?.bank || this.world.mapId !== "bank" || Math.hypot(ball.x - BANKER_PLACE.x, ball.y - BANKER_PLACE.y) > BANK_RANGE) return;
    const inventory = (ball.inventory ??= emptyInventory());
    let notice: string | null = null;
    if (action.type === "depositAll") notice = depositAll(inventory, ball.bank);
    else if (action.type === "deposit") notice = deposit(inventory, ball.bank, action.slot, action.to);
    else if (action.type === "withdraw") notice = withdraw(inventory, ball.bank, action.slot, action);
    else moveItem(ball.bank, action.from, action.to);
    if (notice) this.world.tell(id, notice);
  }

  /** A player near the Shopkeeper sells the armour in an inventory slot (`slot`), or all armour in its inventory (`all`). */
  sell(id: string, action: SellAction): void {
    const ball = this.world.player(id);
    if (!ball?.inventory || this.world.mapId !== "store") return;
    if (Math.hypot(ball.x - SHOPKEEPER_PLACE.x, ball.y - SHOPKEEPER_PLACE.y) > STORE_RANGE) return;
    const result = action.type === "all" ? sellAllArmour(ball.inventory) : sellSlot(ball.inventory, action.slot);
    if (!result) return;
    if ("notice" in result) {
      this.world.tell(id, result.notice);
      return;
    }
    ball.coins = (ball.coins ?? 0) + result.coins;
    this.world.jobs.tell(id, { type: "coins", coins: result.coins });
  }

  /** A player at the forge fuses the armour in these inventory slots into `item`. */
  fuse(id: string, slots: readonly number[], item: string): void {
    const ball = this.world.player(id);
    if (!ball?.inventory || this.world.mapId !== "smithy" || Math.hypot(ball.x - FORGE_PLACE.x, ball.y - FORGE_PLACE.y) > FORGE_RANGE) return;
    fuseSlots(ball.inventory, slots, item);
  }

  /** A player uses (clicks) the item in a slot of its inventory. */
  useItem(id: string, slot: number): void {
    const ball = this.world.player(id);
    if (!ball) return;
    if (ball.inventory?.[slot] === "driftmoorShell") {
      this.world.startRecall(id, SHELL_PLACE);
      return;
    }
    const item = ball.inventory?.[slot];
    if (item === "healthPotion" && inArena(this.world.mapId, ball.x, ball.y)) {
      this.world.tell(id, ARENA_POTION_NOTICE);
      return;
    }
    const notice = useItem(ball, slot);
    if (notice) this.world.tell(id, notice);
    else if (item === "healthPotion") this.world.jobs.tell(id, { type: "potionCooldown", ms: POTION_COOLDOWN_MS });
  }

  /** Space: the player drinks the first health potion in its inventory, like clicking it; nothing without one. */
  drinkPotion(id: string): void {
    const slot = this.world.player(id)?.inventory?.indexOf("healthPotion") ?? -1;
    if (slot >= 0) this.useItem(id, slot);
  }

  /** A player takes off what it wears in a slot: it goes into the inventory. */
  unequip(id: string, slot: EquipmentSlot): void {
    const ball = this.world.player(id);
    if (!ball) return;
    const notice = unequip((ball.inventory ??= emptyInventory()), (ball.equipment ??= {}), slot);
    if (notice) this.world.tell(id, notice);
  }
}
