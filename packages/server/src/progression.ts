import {
  BEAT_DEV,
  COLLECTED_ITEMS,
  DEV_NAME,
  FFA_STREAK,
  FFA_STREAK_NOW,
  FFA_WINS,
  KEPT_RANKINGS,
  PLACEMENT_MATCHES,
  RANK_KEPT,
  SECRET_FEATS,
  boardPlacesAt,
  count,
  itemFeat,
  placeFeat,
  rankFeat,
  type ArenaMatch,
  type Feats,
  type ItemType,
  type LeaderboardRow,
  type MapId,
  type MatchFeats,
  type ProgressionFacts,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import { STEP } from "./fortyPacesState";
import type { SavedProgress } from "./progress";

/** What a character did that only the progression board needs (see Progression in docs/DESIGN.md), and what the board gets of it. */

/** How often is looked at where the players are and what they have (ms). */
export const FEATS_INTERVAL_MS = 500;

const COLLECTED: ReadonlySet<ItemType> = new Set(COLLECTED_ITEMS);

const featsOf = (player: Ball): Feats => (player.feats ??= {});

/** Keeps where this player is and which of the items of the board it has: on it, in its inventory or in its bank. */
export function noteFeats(player: Ball, mapId: MapId): void {
  if (!player.watching) for (const place of boardPlacesAt(mapId, player.x, player.y)) featsOf(player)[placeFeat(place)] = 1;
  const items = [...(player.inventory ?? []), ...Object.values(player.equipment ?? {}), ...(player.bank ?? []).map((stack) => stack?.item)];
  for (const item of items) if (item && COLLECTED.has(item)) featsOf(player)[itemFeat(item)] = 1;
}

/** A player died in the arena while it is a free for all, by the hand of `winner` (undefined: nobody that is still there). */
export function noteFreeForAll(loser: Ball, winner: Ball | undefined): void {
  if (loser.feats) delete loser.feats[FFA_STREAK_NOW];
  if (!winner) return;
  const feats = featsOf(winner);
  count(feats, FFA_WINS);
  count(feats, FFA_STREAK_NOW);
  feats[FFA_STREAK] = Math.max(feats[FFA_STREAK] ?? 0, feats[FFA_STREAK_NOW]!);
  if (loser.name === DEV_NAME) feats[BEAT_DEV] = 1;
}

/** Keeps the best places ever of these characters on the leaderboard. */
export function noteRanks(players: readonly { name: string; feats: Feats }[], ranking: (id: string) => readonly LeaderboardRow[]): void {
  if (players.length === 0) return;
  const byName = new Map(players.map((p) => [p.name, p.feats]));
  for (const { id } of KEPT_RANKINGS) {
    for (const { name, rank } of ranking(id).slice(0, RANK_KEPT)) {
      const feats = byName.get(name);
      if (feats) feats[rankFeat(id)] = Math.min(feats[rankFeat(id)] ?? RANK_KEPT, rank);
    }
  }
}

/** What the matches of this character (the oldest first) tell for the board. */
export function matchFeats(name: string, matches: readonly ArenaMatch[]): MatchFeats {
  const feats: MatchFeats = { duels: 0, duelWins: 0, stake: 0, streak: 0, underdog: 0, beatDev: 0, bestRating: 0 };
  let streak = 0;
  let ranked = 0;
  for (const { mode, fighters, winner, stake } of matches) {
    const side = fighters[0].name === name ? 0 : 1;
    const [own, other] = [fighters[side], fighters[1 - side]];
    const won = winner === side;
    streak = won ? streak + 1 : 0;
    feats.streak = Math.max(feats.streak, streak);
    if (won && other.name === DEV_NAME) feats.beatDev++;
    if (mode === "duel") {
      feats.duels++;
      if (won) feats.duelWins++;
      if (won) feats.stake = Math.max(feats.stake, stake);
    } else if (own.rating !== undefined && other.rating !== undefined) {
      if (++ranked >= PLACEMENT_MATCHES) feats.bestRating = Math.max(feats.bestRating, own.rating);
      if (won && other.rating - (other.change ?? 0) > own.rating - (own.change ?? 0)) feats.underdog++;
    }
  }
  return feats;
}

/** The secrets of the board that a player with this progress did not find yet. */
export function unknownSecrets(progress: SavedProgress | undefined): string[] {
  return SECRET_FEATS.filter((id) => !progress?.feats?.[id]);
}

/** What the board of a character is made of. */
export function progressionFacts(progress: SavedProgress, matches: MatchFeats): ProgressionFacts {
  const quest = progress.quests?.fortyPaces;
  return {
    styleXp: progress.styleXp,
    counts: progress.counts ?? {},
    feats: progress.feats ?? {},
    tutorial: progress.tutorial ?? {},
    quest: !quest ? "none" : quest.step === STEP.done ? "done" : "started",
    spells: progress.unlockedSpells,
    teleport: progress.teleportUnlocked,
    bankSlots: progress.bank?.length ?? 0,
    arena: progress.arena ?? null,
    matches,
  };
}
