import { ITEMS, KNOWN_BOSS_DROPS, SOLO_BOSS_NAMES, addItem, addToBank, emptyInventory, type BossDrop, type PlainItem } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { Quest, QuestWorld } from "./quests";

/**
 * The special items that bosses leave (see Boss items in docs/DESIGN.md). What the skeletons of the Bone Pit leave is
 * a secret, like their bones: this is only in the server.
 */

/** What the bosses leave, by name; the skeletons have SKELETON_DROPS. */
export const BOSS_DROPS: Readonly<Record<string, BossDrop>> = {
  ...KNOWN_BOSS_DROPS,
  [SOLO_BOSS_NAMES.hour]: { item: "timeStopper", chance: 1 / 25 },
};

/** What the skeletons leave, in the order of SKELETONS. They cost four bones, so they leave it more often. */
export const SKELETON_DROPS: readonly BossDrop[] = (["ramheadMaul", "ragCoat", "hollowCrown", "crawlerBoots", "winterFeather"] as const).map((item) => ({ item, chance: 1 / 3 }));

type DropWorld = Pick<QuestWorld, "random" | "tell">;

/** A player gets an item that an NPC dropped: into the inventory, or into the bank when that is full; without room in either it is lost. `what`: the item in words. */
export function giveDrop(world: DropWorld, winner: Ball, npcName: string, item: PlainItem, what: string): void {
  const dropped = `${npcName.startsWith("The ") ? "" : "The "}${npcName} dropped ${what}`;
  if (addItem((winner.inventory ??= emptyInventory()), item)) world.tell(winner.id, { type: "questNews", text: `${dropped}.` });
  else if (winner.bank && addToBank(winner.bank, item)) world.tell(winner.id, { type: "questNews", text: `${dropped}. Your inventory is full: it is in your bank.` });
  else world.tell(winner.id, { type: "notice", text: `${dropped}, but you have no room for it.` });
}

/** A boss was defeated: with some luck one of these players gets its item. */
export function dropBossItem(world: DropWorld, npcName: string, drop: BossDrop | undefined, players: readonly Ball[]): void {
  if (!drop || players.length === 0 || world.random() >= drop.chance) return;
  const winner = players[Math.min(players.length - 1, Math.floor(world.random() * players.length))];
  const { name } = ITEMS[drop.item];
  giveDrop(world, winner, npcName, drop.item, drop.item === "crawlerBoots" ? name : `a ${name}`);
}

/** The bosses in the open world. The Tide Warden and the solo bosses are fought in private battles, that call dropBossItem themselves. */
export class BossDrops implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}
  actions(): [] {
    return [];
  }
  tick(): void {}

  defeated(npc: Ball, players: readonly Ball[]): void {
    if (npc.isNpc && Object.hasOwn(BOSS_DROPS, npc.name)) dropBossItem(this.world, npc.name, BOSS_DROPS[npc.name], players);
  }
}
