import { REPEAT_XP_MS, REPEAT_XP_STEP_PERCENT } from "@prymoris/shared";
import type { Ball } from "./ball";

/** Why a player gets less XP and loot from an NPC: it killed one on its spawn, or one reset after a fight with it. */
export type RepeatReason = "killed" | "reset";

/** A spawn a player gets less XP from: why (the last time), what percentage it still gets, and how long still (ms). */
export interface RepeatXpEntry {
  reason: RepeatReason;
  percent: number;
  msLeft: number;
}

/**
 * Repeat XP (see Experience and levels in docs/DESIGN.md): per character (by name), the NPC spawns it killed or that
 * reset after a fight with it, how often, and until when it gets less XP there. Shared by all maps; kept in
 * memory only, so it is lost when the server restarts. Small: a player has only the spawns of the last few minutes.
 */
export class RepeatXp {
  private byPlayer = new Map<string, Map<string, { reason: RepeatReason; times: number; untilMs: number }>>();
  private lastSweepMs: number;

  constructor(private readonly now: () => number = Date.now) {
    this.lastSweepMs = now();
  }

  /** The player killed the NPC of this spawn, or it reset after a fight with the player: REPEAT_XP_STEP_PERCENT less XP there than before, for a while. */
  mark(player: string, spawn: string, reason: RepeatReason): void {
    const now = this.now();
    this.sweep(now);
    let spawns = this.byPlayer.get(player);
    if (!spawns) this.byPlayer.set(player, (spawns = new Map()));
    const before = spawns.get(spawn);
    const times = before && before.untilMs > now ? before.times + 1 : 1;
    spawns.set(spawn, { reason, times, untilMs: now + REPEAT_XP_MS });
  }

  /** Does the player get less XP from the NPC of this spawn? Then why, what percentage, and for how long still. */
  check(player: string, spawn: string): RepeatXpEntry | null {
    const entry = this.byPlayer.get(player)?.get(spawn);
    const msLeft = entry ? entry.untilMs - this.now() : 0;
    return entry && msLeft > 0 ? { reason: entry.reason, percent: Math.max(0, 100 - entry.times * REPEAT_XP_STEP_PERCENT), msLeft } : null;
  }

  /** The player gets full XP everywhere again. */
  clear(player: string): void {
    this.byPlayer.delete(player);
  }

  /** How many players it remembers anything of (for the tests of forgetting). */
  get size(): number {
    return this.byPlayer.size;
  }

  /** Once per REPEAT_XP_MS, forgets what has run out, so memory does not keep growing. */
  private sweep(now: number): void {
    if (now - this.lastSweepMs < REPEAT_XP_MS) return;
    this.lastSweepMs = now;
    for (const [player, spawns] of this.byPlayer) {
      for (const [spawn, entry] of spawns) if (entry.untilMs <= now) spawns.delete(spawn);
      if (spawns.size === 0) this.byPlayer.delete(player);
    }
  }
}

/**
 * Does this player, who was chosen to get a piece of loot of a defeated NPC, really get it? Repeat XP makes the chance of
 * loot as much smaller as the XP. Per player: who still gets full XP keeps its whole chance, and does not get the lost loot of others.
 */
export function keepsLoot(random: () => number, npc: Ball, winner: Ball): boolean {
  const factor = npc.xpFighters?.get(winner.id)?.factor ?? 1;
  return factor >= 1 || random() < factor;
}

/** What a player is told when it starts fighting an NPC it gets less XP and loot from. */
export function repeatXpNotice(npcName: string, { reason, percent, msLeft }: RepeatXpEntry): string {
  const minutes = Math.ceil(msLeft / 60_000);
  const what = reason === "killed" ? `You killed this ${npcName} recently` : `This ${npcName} reset after a fight with you recently`;
  return `${what}: you get ${percent > 0 ? `only ${percent}% of the XP and the chance of loot` : "no XP and no loot"} from it for ${minutes} more minute${minutes === 1 ? "" : "s"}.`;
}
