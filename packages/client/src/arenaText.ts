import { ARENA_BOARD_PLACE, ARENA_BOARD_RANGE, ARENA_MAX_STAKE, PLACEMENT_MATCHES, leagueOf, rankedMatches, type ArenaFighter, type ArenaMatch, type ArenaMode, type ArenaRecord, type MapId } from "@prymoris/shared";

/** The texts of the window of the arena board (see Arena in docs/DESIGN.md). */

export const MODE_TEXTS: Record<ArenaMode, { name: string; about: string }> = {
  freeForAll: { name: "Free for all", about: "Everybody can walk in and fight everybody." },
  duel: { name: "Duel", about: "One against one: the first two players can come in. The winner gets both stakes." },
  ranked: { name: "Ranked", about: "One against one, with balanced levels, for arena rating. Not for guests." },
};

/** How long a fight took: "0:42", "12:05", "1:02:03". */
export function durationText(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours > 0 ? `${hours}:${two(minutes)}` : minutes}:${two(seconds % 60)}`;
}

/** "Gold, 1100", and what is under it. */
export function recordText(record: ArenaRecord | null): { title: string; line: string } {
  if (!record) return { title: "No arena rating", line: "Guests cannot play ranked. Save your progress to get a rating." };
  const { rating, wins, losses, draws } = record;
  const line = `${wins} won, ${losses} lost${draws > 0 ? `, ${draws} drawn` : ""}`;
  const league = leagueOf(record);
  if (league) return { title: `${league.name}, ${rating}`, line };
  return { title: `Rating ${rating}`, line: `${line}. Placement match ${rankedMatches(record) + 1} of ${PLACEMENT_MATCHES}: after those you get a league.` };
}

/** Why the settings cannot change now, or that they can. */
export function insideText(inside: readonly string[]): string {
  if (inside.length === 0) return "The arena is empty: anybody can change the settings.";
  return `In the arena now: ${inside.join(", ")}. The settings can only change while it is empty.`;
}

/** "Alice", or in a ranked match "Alice 1030 (+30)". */
export function fighterText({ name, rating, change }: ArenaFighter): string {
  return rating === undefined || change === undefined ? name : `${name} ${rating} (${change >= 0 ? "+" : ""}${change})`;
}

/** "Ranked", "Duel, 100 coins", "Duel, balanced". */
export function matchKindText({ mode, levels, stake }: ArenaMatch): string {
  if (mode === "ranked") return "Ranked";
  return ["Duel", ...(levels === "balanced" ? ["balanced"] : []), ...(stake > 0 ? [`${stake.toLocaleString("en-US")} coins`] : [])].join(", ");
}

/** What was typed as a stake: a whole number of coins, or null. */
export function readStake(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const stake = Number(text.trim());
  return stake <= ARENA_MAX_STAKE ? stake : null;
}

/** Is the player close enough to the board? Its window closes when it is not. */
export function nearArenaBoard(mapId: MapId | null, me: { x: number; y: number }): boolean {
  return mapId === "barracks" && Math.hypot(me.x - ARENA_BOARD_PLACE.x, me.y - ARENA_BOARD_PLACE.y) <= ARENA_BOARD_RANGE;
}
