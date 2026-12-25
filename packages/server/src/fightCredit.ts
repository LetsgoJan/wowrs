import { ANCIENT_BRANCH, KILLABLE_NPCS, KILLS, count, isBabyNpc, isBoss, killCounter } from "@prymoris/shared";
import type { Ball } from "./ball";
import { REPEAT_XP_FACTOR, repeatXpNotice, type RepeatReason, type RepeatXp } from "./repeatXp";

/** What the credit for fights needs of the world. */
interface CreditWorld {
  /** Where this NPC respawns, or null (see NpcSpawns). */
  spawnKey(npcId: string): string | null;
  /** The spawns that give less XP; Game shares them over all maps. */
  repeatXp(): RepeatXp;
  tell(id: string, text: string): void;
}

/** Who gets what for fighting an NPC: the kill, and full or less XP (see Experience and levels in docs/DESIGN.md). */
export class FightCredit {
  constructor(
    private balls: ReadonlyMap<string, Ball>,
    private world: CreditWorld,
  ) {}

  /**
   * The factor of the XP a player gets for damage to an NPC (see Experience and levels in docs/DESIGN.md): less when it
   * killed one on its spawn, or one reset after a fight with it, recently (not from a boss or a baby NPC). Decided at its first damage since the NPC
   * last reset; then the player is told.
   */
  xpFactor(player: Ball, npc: Ball): number {
    if (!npc.isNpc || isBoss(npc.name) || isBabyNpc(npc.name)) return 1; // bosses and babies always give full XP
    const known = npc.xpFighters?.get(player.id);
    if (known) return known.factor;
    const spawn = this.world.spawnKey(npc.id);
    const repeat = spawn ? this.world.repeatXp().check(player.name, spawn) : null;
    const factor = repeat ? REPEAT_XP_FACTOR : 1;
    (npc.xpFighters ??= new Map()).set(player.id, { name: player.name, factor });
    if (repeat) this.world.tell(player.id, repeatXpNotice(npc.name, repeat));
    return factor;
  }

  /** These players (by name) get less XP from this NPC's spawn for a while. */
  private markRepeat(npc: Ball, players: readonly string[], reason: RepeatReason): void {
    const spawn = this.world.spawnKey(npc.id);
    if (spawn) for (const name of players) this.world.repeatXp().mark(name, spawn, reason);
  }

  /** A player gets full XP from every NPC again, on every map, also from those it is fighting now. */
  clearRepeatXp(player: Ball): void {
    this.world.repeatXp().clear(player.name);
    for (const { xpFighters } of this.balls.values()) {
      const fighter = xpFighters?.get(player.id);
      if (fighter) fighter.factor = 1;
    }
  }

  /** An NPC reset (home again, evading, or stuck): it forgets who fought it, and who damaged it since its last reset gets less XP from it for a while. */
  resetFight(npc: Ball): void {
    delete npc.foughtBy; // nobody gets a kill or a drop for that fight
    if (!npc.xpFighters) return;
    this.markRepeat(npc, [...npc.xpFighters.values()].map((f) => f.name), "reset");
    delete npc.xpFighters;
  }

  /** Every player that fought a dead NPC gets a kill (see Leaderboard in docs/DESIGN.md), and less XP from its spawn for a while. */
  countKill(npc: Ball): void {
    if (npc.friendly) return;
    this.markRepeat(npc, [...(npc.foughtBy ?? [])].flatMap((p) => this.balls.get(p)?.name ?? []), "killed");
    if (npc.name === ANCIENT_BRANCH) return; // a branch is part of the boss
    const kind = KILLABLE_NPCS.includes(npc.name) ? killCounter(npc.name) : null;
    for (const id of npc.foughtBy ?? []) {
      const player = this.balls.get(id);
      if (!player || player.isNpc) continue;
      const counts = (player.counts ??= {});
      count(counts, KILLS);
      if (kind) count(counts, kind);
    }
  }
}
