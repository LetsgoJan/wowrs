import { ARMOUR_PIECES, ITEMS, NPC_TYPES, addItem, addToBank, armourDropCount, armourItem, emptyInventory, levelForXp } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { Quest, QuestAction, QuestWorld } from "./quests";

/** The NPCs that drop armour: those that respawn, not those of quests. */
const DROPPING_NPCS: ReadonlySet<string> = new Set(NPC_TYPES.map((t) => t.name));

/**
 * Elemental armour (see Equipment in docs/DESIGN.md): a defeated NPC drops pieces of the armour of its own element,
 * more often the higher the level of its element (see armourDropCount). Every piece is a random one of the five, for
 * a random one of the players who fought it.
 */
export class ArmourDrops implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}

  actions(): QuestAction[] {
    return [];
  }

  defeated(npc: Ball, players: readonly Ball[]): void {
    if (!DROPPING_NPCS.has(npc.name) || players.length === 0) return;
    const pieces = armourDropCount(levelForXp(npc.elementXp[npc.element]), this.world.random());
    for (let i = 0; i < pieces; i++) {
      const { piece } = ARMOUR_PIECES[this.pick(ARMOUR_PIECES.length)];
      const item = armourItem(npc.element, piece);
      const winner = players[this.pick(players.length)];
      const name = piece === "Helmet" ? `${/^[AEIOU]/.test(ITEMS[item].name) ? "an" : "a"} ${ITEMS[item].name}` : ITEMS[item].name;
      if (addItem((winner.inventory ??= emptyInventory()), item)) {
        this.world.tell(winner.id, { type: "questNews", text: `The ${npc.name} dropped ${name}.` });
      } else if (winner.bank && addToBank(winner.bank, item)) {
        this.world.tell(winner.id, { type: "questNews", text: `The ${npc.name} dropped ${name}. Your inventory is full: it is in your bank.` });
      } else {
        this.world.tell(winner.id, { type: "notice", text: `The ${npc.name} dropped ${name}, but you have no room for it.` });
      }
    }
  }

  tick(): void {}

  /** A random whole number from 0 to n - 1. */
  private pick(n: number): number {
    return Math.min(n - 1, Math.floor(this.world.random() * n));
  }
}
