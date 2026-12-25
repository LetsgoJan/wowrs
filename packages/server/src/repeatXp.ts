import { REPEAT_XP_MS, REPEAT_XP_PERCENT } from "@prymoris/shared";

/** Why a player gets less XP from an NPC: it killed one on its spawn, or one reset after a fight with it. */
export type RepeatReason = "killed" | "reset";

/** A spawn a player gets less XP from: why, and how long still (ms). */
export interface RepeatXpEntry {
  reason: RepeatReason;
  msLeft: number;
}

/**
 * Repeat XP (see Experience and levels in docs/DESIGN.md): per character (by name), the NPC spawns it killed or that
 * reset after a fight with it, and until when it gets REPEAT_XP_PERCENT of the XP there. Shared by all maps; kept in
 * memory only, so it is lost when the server restarts. Small: a player has only the spawns of the last few minutes.
 */
export class RepeatXp {
  private byPlayer = new Map<string, Map<string, { reason: RepeatReason; untilMs: number }>>();
  private lastSweepMs: number;

  constructor(private readonly now: () => number = Date.now) {
    this.lastSweepMs = now();
  }

  /** The player killed the NPC of this spawn, or it reset after a fight with the player: less XP there for a while. */
  mark(player: string, spawn: string, reason: RepeatReason): void {
    const now = this.now();
    this.sweep(now);
    let spawns = this.byPlayer.get(player);
    if (!spawns) this.byPlayer.set(player, (spawns = new Map()));
    spawns.set(spawn, { reason, untilMs: now + REPEAT_XP_MS });
  }

  /** Does the player get less XP from the NPC of this spawn? Then why, and for how long still. */
  check(player: string, spawn: string): RepeatXpEntry | null {
    const entry = this.byPlayer.get(player)?.get(spawn);
    const msLeft = entry ? entry.untilMs - this.now() : 0;
    return entry && msLeft > 0 ? { reason: entry.reason, msLeft } : null;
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

/** The XP factor of a player that gets repeat XP. */
export const REPEAT_XP_FACTOR = REPEAT_XP_PERCENT / 100;

/** What a player is told when it starts fighting an NPC it gets less XP from. */
export function repeatXpNotice(npcName: string, { reason, msLeft }: RepeatXpEntry): string {
  const minutes = Math.ceil(msLeft / 60_000);
  const what = reason === "killed" ? `You killed this ${npcName} recently` : `This ${npcName} reset after a fight with you recently`;
  return `${what}: you get only ${REPEAT_XP_PERCENT}% XP from it for ${minutes} more minute${minutes === 1 ? "" : "s"}.`;
}
