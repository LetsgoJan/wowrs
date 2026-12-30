/** What a player that does an old job well earns in an hour (see Jobs in docs/DESIGN.md: 80,000 to 110,000). */
const JOB_XP_PER_HOUR = 100_000;
/** Crew jobs give a player at most this much XP in any hour: four times an old job. */
export const CREW_XP_PER_HOUR = 4 * JOB_XP_PER_HOUR;

const HOUR_MS = 60 * 60_000;
const PART_MS = 60_000;

/**
 * The most XP that crew jobs give (see Crew jobs in docs/DESIGN.md): per character (by name) what it got in the last hour, by
 * the minute, over all crew jobs together. Kept in memory only.
 */
export class XpLimit {
  private got = new Map<string, { at: number; xp: number }[]>();

  constructor(private readonly now: () => number = Date.now) {}

  /** The part of this XP that the player still gets; it counts from now on. */
  take(name: string, xp: number): number {
    const now = this.now();
    // A minute counts until an hour after its end, so no hour has more than the limit.
    const parts = (this.got.get(name) ?? []).filter((p) => p.at + PART_MS + HOUR_MS > now);
    const given = Math.max(0, Math.min(xp, CREW_XP_PER_HOUR - parts.reduce((sum, p) => sum + p.xp, 0)));
    const last = parts.at(-1);
    if (last && now < last.at + PART_MS) last.xp += given;
    else if (given > 0) parts.push({ at: now, xp: given });
    this.got.set(name, parts);
    return given;
  }

  /** Another name for a character does not give it another hour. */
  rename(name: string, newName: string): void {
    const parts = this.got.get(name);
    this.got.delete(name);
    if (parts) this.got.set(newName, parts);
  }
}
