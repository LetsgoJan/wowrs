import { type GameMap, type MapId, type PlayerPossessions, type PlayerBaseStats, type TutorialState, DEFAULT_PLAYER_STATS, ELEMENTS, FRELYORD_MAP, STARTER_ELEMENT, cloneStyleXp, emptyInventory, emptyStyleXp, exploredFromText, exploredToText, isBlockedAt, meleeOnly, spawnPointFor, worldSize } from "@prymoris/shared";
import { createBall, ownHealth, setStyleXp, updatePlayerStats, type Ball } from "./ball";
import type { SavedProgress } from "./progress";

export interface AddPlayerOptions {
  /** Base stats of a new character (tests use this for other XP or regen). */
  stats?: PlayerBaseStats;
  /** Saved progress of an existing character; without it the player is a new character. */
  progress?: SavedProgress;
  /** A new character that begins in the starting zone (see Start of the game in docs/DESIGN.md). */
  newcomer?: boolean;
}

/** Can a player be placed here: inside the map and not on blocking terrain? */
export function canStandAt(map: GameMap, x: number, y: number): boolean {
  const { width, height } = worldSize(map);
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  return !isBlockedAt(map, x, y);
}

/**
 * The ball of a player that comes into a map. A new character gets STARTER_ELEMENT, starts on the player spawn of the
 * map with full health. With saved progress it gets back its XP, unlocked spells, active element, position (the player
 * spawn when that is no longer valid), health (at most its max health), coins and inventory.
 * Max health and attack follow from the levels (see updatePlayerStats).
 */
export function playerBall(id: string, name: string, map: GameMap, options: AddPlayerOptions): Ball {
  const { progress } = options;
  const tutorial: TutorialState = progress ? structuredClone(progress.tutorial ?? {}) : options.newcomer ? { newcomer: "trial" } : {};
  const stats = { ...DEFAULT_PLAYER_STATS, ...options.stats };

  const spawn =
    progress?.position && canStandAt(map, progress.position.x, progress.position.y)
      ? progress.position
      : spawnPointFor(map, tutorial.newcomer);
  const element = progress?.element ?? STARTER_ELEMENT;
  const ball = createBall(id, name, spawn.x, spawn.y, element, false, stats);
  setStyleXp(ball, progress ? progress.styleXp : meleeOnly(stats.elementXp));
  ball.style = progress?.style ?? "melee";
  for (const spell of progress?.unlockedSpells ?? []) ball.unlockedSpells.add(spell);
  ball.coins = progress?.coins ?? 0;
  ball.inventory = progress ? [...progress.inventory] : emptyInventory();
  ball.equipment = { ...progress?.equipment };
  ball.teleportUnlocked = progress?.teleportUnlocked ?? false;
  ball.scrollBought = progress?.scrollBought ?? false;
  ball.quests = structuredClone(progress?.quests ?? {});
  if (progress?.bank) ball.bank = [...progress.bank];
  if (progress?.pet) ball.pet = progress.pet;
  if (progress?.explored) ball.explored = exploredFromText(progress.explored, FRELYORD_MAP.width, FRELYORD_MAP.height);
  ball.counts = { ...progress?.counts };
  ball.feats = { ...progress?.feats };
  ball.tutorial = tutorial;
  if (progress?.bounty) ball.bounty = structuredClone(progress.bounty);
  if (progress?.lastBounty) ball.lastBounty = progress.lastBounty;
  if (progress?.bones) ball.bones = structuredClone(progress.bones);
  if (progress?.itemCooldowns) ball.itemCooldowns = { ...progress.itemCooldowns };
  if (progress?.arena) ball.arena = { ...progress.arena };
  updatePlayerStats(ball); // also takes away a pet that is not unlocked
  ball.health = progress?.health != null ? Math.min(progress.health, ball.maxHealth) : ball.maxHealth;
  return ball;
}

/** What to save of a player on this map. */
export function progressOf(ball: Ball, mapId: MapId): SavedProgress {
  return {
    styleXp: cloneStyleXp(ball.styleXp ?? emptyStyleXp()),
    ...(ball.style !== "melee" ? { style: ball.style } : {}),
    unlockedSpells: ELEMENTS.filter((e) => ball.unlockedSpells.has(e)),
    element: ball.element,
    mapId,
    position: { x: ball.x, y: ball.y },
    health: ownHealth(ball),
    // A stake is only lost when the match is over: when the server stops before that, it is still there.
    coins: (ball.coins ?? 0) + (ball.stake ?? 0),
    inventory: [...(ball.inventory ?? emptyInventory())],
    teleportUnlocked: ball.teleportUnlocked ?? false,
    scrollBought: ball.scrollBought ?? false,
    ...(ball.quests && Object.keys(ball.quests).length > 0 ? { quests: structuredClone(ball.quests) } : {}),
    ...(ball.bank ? { bank: [...ball.bank] } : {}),
    ...(Object.keys(ball.equipment ?? {}).length > 0 ? { equipment: { ...ball.equipment } } : {}),
    ...(ball.pet ? { pet: ball.pet } : {}),
    ...(Object.keys(ball.counts ?? {}).length > 0 ? { counts: { ...ball.counts } } : {}),
    ...(Object.keys(ball.feats ?? {}).length > 0 ? { feats: { ...ball.feats } } : {}),
    ...(ball.explored ? { explored: exploredToText(ball.explored) } : {}),
    ...(Object.keys(ball.tutorial ?? {}).length > 0 ? { tutorial: structuredClone(ball.tutorial) } : {}),
    ...(ball.bounty ? { bounty: structuredClone(ball.bounty) } : {}),
    ...(ball.lastBounty ? { lastBounty: ball.lastBounty } : {}),
    ...(Object.keys(ball.bones ?? {}).length > 0 ? { bones: structuredClone(ball.bones) } : {}),
    ...(ball.itemCooldowns ? { itemCooldowns: { ...ball.itemCooldowns } } : {}),
    ...(ball.arena ? { arena: { ...ball.arena } } : {}),
  };
}

/** The coins and items of a player (only for that player itself). */
export function possessionsOf(ball: Ball): PlayerPossessions {
  return {
    coins: ball.coins ?? 0,
    inventory: [...(ball.inventory ?? emptyInventory())],
    equipment: { ...ball.equipment },
    teleportUnlocked: ball.teleportUnlocked ?? false,
    scrollBought: ball.scrollBought ?? false,
    bank: ball.bank ? [...ball.bank] : null,
  };
}
