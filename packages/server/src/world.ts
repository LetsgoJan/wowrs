import { ANCIENT_BRANCH, DEATHS, blocksWay, KILLABLE_NPCS, isBoss, clearShot, walledTiles, SPELL_LOCKED_NOTICE, type TutorialState, emptyExplored, explore, exploredFromText, exploredToText, KILLS, PROJECTILES, SHOOTING_SLOW_PERCENT, cloneStyleXp, count, elementDamageMultiplier, emptyStyleXp, killCounter, meleeOnly, npcStyle, shoots, styleDamageMultiplier, styleLevels, terrainAtPoint, type CombatStyle, type ProjectileShot } from "@wowrs/shared";
import { Projectiles, projectileRange, shotDamage, shotIntervalMs, type PlacedEnd, type ProjectileHit } from "./shooting";
import {
  SCREEN_FADE_MS,
  NEWCOMER_RECALL_NOTICE,
  mapForNewcomer,
  newcomerRegenPercent,
  spawnPointFor,
  keepInside,
  BANKER_PLACE,
  BANK_RANGE,
  SHOPKEEPER_PLACE,
  STORE_RANGE,
  sellAllArmour,
  sellSlot,
  deposit,
  depositAll,
  withdraw,
  unequip,
  type EquipmentSlot,
  type ItemType,
  COMBAT_CONTACT_TOLERANCE,
  WIZARD_NAME,
  JOBS,
  JOB_NPCS,
  mapJobNpcs,
  WIZARD_RANGE,
  touchesAltar,
  DEBUG_FAST_FACTOR,
  DEBUG_STRONG_FACTOR,
  RECALL_MS,
  ALTAR_UNLOCK_MS,
  MAX_LATE_STEPS,
  MOVE_SPEED,
  MOVE_STEP_MS,
  TICK_MS,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  NPC_TYPES,
  isBabyNpc,
  MAX_LEVEL,
  NPC_RESPAWN_MS,
  TILE_SIZE,
  SHELL_PLACE,
  FRELYORD_MAP,
  STARTER_MAP,
  POTION_COOLDOWN_MS,
  isBlockedAt,
  blockedForPlayers,
  moveBy,
  mapAltars,
  mapObstacles,
  stepPlayer,
  worldSize,
  elementLevels,
  petUnlocked,
  ARENA_STAY_NOTICE,
  DOORS,
  inArena,
  ARENA_NOTICES,
  ARENA_POTION_NOTICE,
  ARENA_SWING_FACTOR,
  swingFactor,
  DOOR_RADIUS,
  type Door,
  levelForXp,
  playerSpawnPoint,
  tileCenter,
  totalLevel,
  validateName,
  xpForLevel,
  emptyInventory,
  type PlayerPossessions,
  type JobView,
  type WorkState,
  type BallState,
  type Bounty,
  type BulletHit,
  type DamageDone,
  type BulletShot,
  type Circle,
  type Element,
  type GameMap,
  type MapId,
  type MeleeSwing,
  type MoveInput,
  type NameResult,
  type NpcType,
  STARTER_ELEMENT,
  type CalledNpcType,
  type PlayerBaseStats,
  type DialogView,
  type QuestView,
  moveItem,
} from "@wowrs/shared";
import { addXp, createBall, levelsOf, ownHealth, setStyleXp, totalLevelOf, updatePlayerStats, type Ball, type WardedHit } from "./ball";
import { swingAt, swingHits, swingIntervalMs } from "./melee";
import { buy, coolDownPotions, dropItem, useItem } from "./shop";
import { armourMultiplier, bloodlustMultiplier, burnDamage, debugMultiplier, foughtBy, hitEffects, hurtByRival, poisonDamage, talismanMultiplier, thaw, typeMultiplier } from "./combat";
import { FireSpitters } from "./fireSpitters";
import { arriveInArena, endProtection, mustStay, rivals, tickArena } from "./arena";
import { callHerd } from "./herd";
import { DamageLog } from "./damageLog";
import { addDamage, floorDamage, floorSpeedFactor } from "./hazards";

import { createNpcBrain, gaveUp, moveNpc, playerSpeedFactor, spares, standsStill, switchElement, teleportHome, updateNpcTarget, watchCheese, type NpcBrain } from "./npcBehaviour";
import { regenerate } from "./regeneration";
import { REPEAT_XP_FACTOR, RepeatXp, repeatXpNotice, type RepeatReason } from "./repeatXp";
import type { SavedProgress } from "./progress";
import { distanceToSpot, type JobEvent, type Jobs } from "./jobs";
import { JobSystems, type KeyAction } from "./jobGames";
import { Quests, questViews, type Quest, type QuestWorld, type Viewer } from "./quests";

export interface AddPlayerOptions {
  /** Base stats of a new character (tests use this for other XP or regen). */
  stats?: PlayerBaseStats;
  /** Saved progress of an existing character; without it the player is a new character. */
  progress?: SavedProgress;
  /** A new character that begins in the starting zone (see Start of the game in docs/DESIGN.md). */
  newcomer?: boolean;
}

/** What a player does with its bank (see World.bank). */
export type BankAction =
  | { type: "deposit"; slot: number; to?: number }
  | { type: "depositAll" }
  | { type: "withdraw"; slot: number; to?: number; all?: boolean }
  | { type: "move"; from: number; to: number };

/** A player that died, where, with the progress to save and to respawn with. */
export interface PlayerDeath {
  id: string;
  mapId: MapId;
  x: number;
  y: number;
  name: string;
  progress: SavedProgress;
}

/** A player is walking while holding any movement key, even when it does not move (e.g. against a wall). */
function isWalking(ball: Ball): boolean {
  const { up, down, left, right } = ball.input;
  return up || down || left || right;
}

/** Balls further away than this, beyond what a ball can move now, cannot be in its way, also not after sliding along others. */
const NEAR_MARGIN = 100;

/** The obstacles that can be in the way of a ball that moves at most `reach`: checking collisions with all of them is slow. */
function obstaclesNear(ball: Circle, reach: number, obstacles: readonly Circle[]): Circle[] {
  // A square instead of a circle: Math.hypot is slow, and this runs for hundreds of balls per moving ball.
  const range = ball.radius + reach + NEAR_MARGIN;
  return obstacles.filter((o) => Math.abs(o.x - ball.x) <= range + o.radius && Math.abs(o.y - ball.y) <= range + o.radius);
}

/** What only the player itself is told. */
export interface OwnState {
  possessions: PlayerPossessions;
  job: JobView | null;
  bounty?: Bounty;
  hint: string | null;
  quests: QuestView[];
  tutorial: TutorialState;
  dialog: DialogView | null;
  events: JobEvent[];
}

/** Returns a number in [0, 1). Injectable so tests are deterministic. */
export type Random = () => number;

/** Where an NPC was spawned, and as what. */
interface NpcSpawn {
  type: NpcType;
  x: number;
  y: number;
}

/**
 * All balls in the game. Owns adding, removing and spawning; the rules per
 * tick live in movement.ts, combat.ts and regeneration.ts.
 */
export class World {
  private balls = new Map<string, Ball>();
  private deaths: string[] = [];
  private playerDeaths: PlayerDeath[] = [];
  private nextNpcId = 1;
  private random: Random;
  readonly map: GameMap;
  private fireSpitters: FireSpitters;
  private projectiles = new Projectiles();
  /** The swings of melee since the last takeSwings. */
  private swings: MeleeSwing[] = [];
  private damageLog = new DamageLog();
  /** The altars: round stones nothing can move through. */
  private altars: { x: number; y: number; radius: number; element: Element }[];
  /** Everything round nothing can move through: the altars and the blocking work objects of the jobs. */
  private obstacles: { x: number; y: number; radius: number }[];
  /** The town within its wall and its gates, per tile (null: this map has no town). */
  private walled: Uint8Array | null;
  /** The Wizards, once spawned (they never die). */
  private wizards: Ball[] = [];
  /** Server time: the sum of all ticks (ms). */
  private timeMs = 0;
  /** Type and spawn position of every living NPC (not the Wizards), so it can respawn after dying. */
  private npcSpawns = new Map<string, NpcSpawn>();
  /** Dead NPCs waiting to respawn, with the server time at which they come back. */
  private respawns: (NpcSpawn & { atMs: number })[] = [];

  /** Which map of the game this world is. */
  readonly mapId: MapId;
  /** Spawns a player killed or that reset after a fight with it: less XP there for a while. Game shares one over all maps. */
  repeatXp = new RepeatXp();
  /** The jobs on this map: work spots, minigames and what they change in the world. */
  private work: JobSystems;
  /** The quests with places on this map. */
  private quests: Quests;
  /** Players that went through a door with E, until Game takes them through (see takeDoorPass). */
  private doorPasses = new Map<string, Door>();

  /** What a door says to a player; Game changes it for the door to the arena. */
  doorHint: (door: Door) => string = (door) => door.hint;

  /** See stateOf. */
  private npcStates = new WeakMap<Ball, { version: string; state: BallState }>();

  /** `makeQuests`: other quests than those of the map (for a private battle). */
  constructor(random: Random = Math.random, map: GameMap = FRELYORD_MAP, mapId: MapId = "frelyord", makeQuests?: (world: QuestWorld) => Quest[]) {
    this.random = random;
    this.map = map;
    this.mapId = mapId;
    const spitters = map.markers
      .filter((m) => m.type === "fireSpitter")
      .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY) }));
    this.fireSpitters = new FireSpitters(spitters, random);
    this.altars = mapAltars(map);
    this.obstacles = mapObstacles(map);
    this.walled = walledTiles(map);
    this.work = new JobSystems(map, random);
    const questWorld: QuestWorld = {
      random,
      tell: (id, event) => this.jobs.tell(id, event),
      spawnFriendly: (name, x, y) => this.spawnFriendly(name, x, y),
      callNpc: (type, x, y) => this.callNpc(type, x, y),
      enterBattle: (id) => this.startCrossing(id),
      openDialog: (id, dialog, place) => {
        const player = this.player(id);
        if (player) this.quests.open(player, dialog, place);
      },
      talking: (id) => this.quests.dialogOf(id) !== null,
      ball: (id) => this.balls.get(id),
      damage: (id, amount) => this.damage(id, amount),
      walk: (id, to, distance) => this.walk(id, to, distance),
      time: () => this.timeMs,
      showSwing: (id, at) => {
        const ball = this.balls.get(id);
        if (ball) this.swings.push(swingAt(ball, at.x, at.y, this.timeMs));
      },
      showShot: (shot) => this.projectiles.show(shot),
      endShot: (end) => this.projectiles.showEnd(end),
      spawnOf: (id) => this.spawnKey(id),
      clearRepeatXp: (player) => this.clearRepeatXp(player),
      remove: (id) => void this.balls.delete(id),
      playersNear: (at, range) => [...this.balls.values()].filter((b) => !b.isNpc && !b.watching && Math.hypot(b.x - at.x, b.y - at.y) <= range),
    };
    this.quests = new Quests(map, questWorld, makeQuests?.(questWorld));
    this.work.extraActions = (player) => [...this.quests.actions(player), ...this.doorActions(player)];
  }

  /** E at a door of this map (see Inside the smithy in docs/DESIGN.md): Game takes the player through it (see takeDoorPass). */
  private doorActions(player: Ball): KeyAction[] {
    return DOORS.filter((door) => door.from === this.mapId).map((door) => ({
      distance: distanceToSpot(player, { x: door.x, y: door.y, radius: DOOR_RADIUS }),
      hint: this.doorHint(door),
      act: () => {
        if (this.mayLeave(player)) this.doorPasses.set(player.id, door);
      },
    }));
  }

  /** Can this player leave where it is? Not during a match or right after a hit in the arena: then it is told so. */
  private mayLeave(player: Ball): boolean {
    if (player.fighting) {
      this.tell(player.id, ARENA_NOTICES.fighting);
      return false;
    }
    if (!mustStay(player, this.mapId)) return true;
    this.jobs.tell(player.id, { type: "notice", text: ARENA_STAY_NOTICE });
    return false;
  }

  /** The door a player just went through with E, if it did; it is forgotten here. */
  takeDoorPass(id: string): Door | undefined {
    const door = this.doorPasses.get(id);
    this.doorPasses.delete(id);
    return door;
  }

  /** Checks a player name against the rules and the names of the players in the world now. `existing`: see validateName. */
  validatePlayerName(rawName: string, existing = false): NameResult {
    return validateName(rawName, this.playerNames(), existing);
  }

  /** The name and active element of a player, or undefined (e.g. for chat messages). */
  playerInfo(id: string): { name: string; element: Element } | undefined {
    const ball = this.balls.get(id);
    return ball && !ball.isNpc ? { name: ball.name, element: ball.element } : undefined;
  }

  /** Gives a player another name; the caller checks the name. */
  renamePlayer(id: string, name: string): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.name = name;
  }

  /** Names of the players in this world. */
  playerNames(): string[] {
    return [...this.balls.values()].filter((p) => !p.isNpc).map((p) => p.name);
  }

  /** Is this player within WIZARD_RANGE of a Wizard (where it can switch spells and teleport)? Not in its first steps: then he only talks. */
  isNearWizard(id: string): boolean {
    const ball = this.balls.get(id);
    return !!ball && !ball.isNpc && !ball.tutorial?.newcomer && this.wizards.some((w) => Math.hypot(ball.x - w.x, ball.y - w.y) <= WIZARD_RANGE);
  }

  /** The ball of a player in this world. */
  player(id: string): Ball | undefined {
    const ball = this.balls.get(id);
    return ball?.isNpc ? undefined : ball;
  }

  /** The players in the arena, when this is the map it is on. */
  playersInArena(): Ball[] {
    return [...this.balls.values()].filter((b) => !b.isNpc && inArena(this.mapId, b.x, b.y));
  }

  /** The death of a player that was not taken yet (see takePlayerDeaths): what is saved of it can still change. */
  deathOf(id: string): PlayerDeath | undefined {
    return this.playerDeaths.filter((d) => d.id === id).at(-1);
  }

  /** Takes a player out of this world as it is (to teleport it), or undefined. */
  takePlayer(id: string): Ball | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    this.balls.delete(id);
    return ball;
  }

  /** Puts a player taken out of another world into this one: at `place` if it can stand there, otherwise on the player spawn of this map. */
  putPlayerOnSpawn(ball: Ball, place?: { x: number; y: number }): void {
    const spawn = place && this.isValidPlayerPosition(place.x, place.y) ? place : playerSpawnPoint(this.map);
    ball.x = spawn.x;
    ball.y = spawn.y;
    ball.vx = 0; // stands still after a teleport
    ball.vy = 0;
    delete ball.recalling;
    arriveInArena(ball, this.mapId);
    this.balls.set(ball.id, ball);
  }

  /** Puts a player taken out of another copy of this map into this one, where it is. A player that was crossing arrives: its screen gets normal again. */
  putPlayer(ball: Ball): void {
    if (ball.crossing) ball.crossing = { phase: "in", ms: 0 };
    this.balls.set(ball.id, ball);
  }

  /** A player leaves for another copy of this map (into or out of a private battle): its screen gets black. */
  startCrossing(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.crossing) return;
    ball.crossing = { phase: "out", ms: 0 };
    ball.vx = 0;
    ball.vy = 0;
    delete ball.recalling;
    this.jobs.tell(id, { type: "fade" });
  }

  isCrossing(id: string): boolean {
    return this.balls.get(id)?.crossing !== undefined;
  }

  /** The players whose screen is black now: Game moves them. */
  crossed(): string[] {
    return [...this.balls.values()].filter((b) => b.crossing?.phase === "out" && b.crossing.ms >= SCREEN_FADE_MS).map((b) => b.id);
  }

  /** A player starts a recall, to a place in the starter town (otherwise its player spawn). Walking (in a movement step after this) or damage stops it. */
  startRecall(id: string, to?: { x: number; y: number }): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.recalling || ball.crossing || !this.mayLeave(ball)) return;
    if (ball.tutorial?.newcomer) {
      this.tell(id, NEWCOMER_RECALL_NOTICE);
      return;
    }
    ball.recalling = { ms: 0, fromSeq: ball.steps?.at(-1)?.seq ?? ball.inputSeq, ...(to ? { to } : {}) };
  }

  /** Takes the players whose recall is done out of this world. */
  takeRecalled(): Ball[] {
    const done = [...this.balls.values()].filter((b) => b.recalling && b.recalling.ms >= RECALL_MS);
    for (const b of done) this.balls.delete(b.id);
    return done;
  }

  /** Can a player be placed here: inside the map and not on blocking terrain? */
  isValidPlayerPosition(x: number, y: number): boolean {
    const { width, height } = worldSize(this.map);
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return !isBlockedAt(this.map, x, y);
  }

  /**
   * Adds a player. A new character gets STARTER_ELEMENT, starts on the player spawn of the map
   * with full health. With saved progress it gets back its XP, unlocked spells, active element,
   * position (the player spawn when that is no longer valid), health (at most its max health),
   * coins and inventory.
   * Max health and attack follow from the levels (see updatePlayerStats).
   */
  addPlayer(id: string, rawName: string, options: AddPlayerOptions = {}): NameResult {
    const { progress } = options;
    const result = this.validatePlayerName(rawName, progress !== undefined);
    if (!result.ok) return result;

    const tutorial: TutorialState = progress ? structuredClone(progress.tutorial ?? {}) : options.newcomer ? { newcomer: "trial" } : {};
    const stats = { ...DEFAULT_PLAYER_STATS, ...options.stats };

    const spawn =
      progress?.position && this.isValidPlayerPosition(progress.position.x, progress.position.y)
        ? progress.position
        : spawnPointFor(this.map, tutorial.newcomer);
    const element = progress?.element ?? STARTER_ELEMENT;
    const ball = createBall(id, result.name, spawn.x, spawn.y, element, false, stats);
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
    ball.tutorial = tutorial;
    if (progress?.bounty) ball.bounty = structuredClone(progress.bounty);
    if (progress?.arena) ball.arena = { ...progress.arena };
    updatePlayerStats(ball); // also takes away a pet that is not unlocked
    ball.health = progress?.health != null ? Math.min(progress.health, ball.maxHealth) : ball.maxHealth;
    this.balls.set(id, ball);
    return result;
  }

  /** A player that was just added goes on counting the movement steps of its ball from before. */
  continueSteps(id: string, before: Ball): void {
    const ball = this.balls.get(id);
    if (!ball) return;
    ball.inputSeq = before.inputSeq;
    ball.steps = before.steps;
    ball.stepBudget = before.stepBudget;
    ball.input = before.input;
  }

  /** What to save of a player in the world now; undefined if there is no such player. */
  progress(id: string): SavedProgress | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    return {
      styleXp: cloneStyleXp(ball.styleXp ?? emptyStyleXp()),
      ...(ball.style !== "melee" ? { style: ball.style } : {}),
      unlockedSpells: ELEMENTS.filter((e) => ball.unlockedSpells.has(e)),
      element: ball.element,
      mapId: this.mapId,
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
      ...(ball.explored ? { explored: exploredToText(ball.explored) } : {}),
      ...(Object.keys(ball.tutorial ?? {}).length > 0 ? { tutorial: structuredClone(ball.tutorial) } : {}),
      ...(ball.bounty ? { bounty: structuredClone(ball.bounty) } : {}),
      ...(ball.arena ? { arena: { ...ball.arena } } : {}),
    };
  }

  /** The coins and inventory of a player (only for that player itself); undefined if there is no such player. */
  possessions(id: string): PlayerPossessions | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    return {
      coins: ball.coins ?? 0,
      inventory: [...(ball.inventory ?? emptyInventory())],
      equipment: { ...ball.equipment },
      teleportUnlocked: ball.teleportUnlocked ?? false,
      scrollBought: ball.scrollBought ?? false,
      bank: ball.bank ? [...ball.bank] : null,
    };
  }

  /** The action key of jobs (E) pressed or released by a player. */
  jobKey(id: string, pressed: boolean): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.crossing) return;
    // In a dialog E does not act in the world (it would start the dialog again).
    if (pressed && this.quests.dialogOf(id)) return;
    this.work.key(ball, pressed);
  }

  /** A player chooses an answer in its dialog, or closes it (null). */
  answer(id: string, option: number | null): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) this.quests.answer(ball, option);
  }

  /** Drops (throws away) the item in a slot of a player's inventory. */
  dropItem(id: string, slot: number): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) dropItem(ball, slot);
  }

  /** Moves an item of a player's inventory to another slot; an item that is there comes in its place. */
  moveItem(id: string, from: number, to: number): void {
    const inventory = this.balls.get(id)?.inventory;
    if (inventory) moveItem(inventory, from, to);
  }

  /** A player buys one of an article in the Wizard's shop (only near a Wizard). */
  buy(id: string, item: ItemType): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || !this.isNearWizard(id)) return;
    const notice = buy(ball, item);
    if (notice) this.tell(id, notice);
  }

  /**
   * A player with a bank account, near the Banker, puts the item of an inventory slot into its bank
   * (`deposit`) or all items (`depositAll`), takes items of a bank slot out (`withdraw`) or moves a stack in its bank (`move`).
   */
  bank(id: string, action: BankAction): void {
    const ball = this.balls.get(id);
    if (!ball?.bank || ball.isNpc || this.mapId !== "bank" || Math.hypot(ball.x - BANKER_PLACE.x, ball.y - BANKER_PLACE.y) > BANK_RANGE) return;
    const inventory = (ball.inventory ??= emptyInventory());
    let notice: string | null = null;
    if (action.type === "depositAll") notice = depositAll(inventory, ball.bank);
    else if (action.type === "deposit") notice = deposit(inventory, ball.bank, action.slot, action.to);
    else if (action.type === "withdraw") notice = withdraw(inventory, ball.bank, action.slot, action);
    else moveItem(ball.bank, action.from, action.to);
    if (notice) this.tell(id, notice);
  }

  /** A player near the Shopkeeper sells the armour in an inventory slot (`slot`), or all armour in its inventory (`all`). */
  sell(id: string, action: { type: "slot"; slot: number } | { type: "all" }): void {
    const ball = this.balls.get(id);
    if (!ball?.inventory || ball.isNpc || this.mapId !== "store") return;
    if (Math.hypot(ball.x - SHOPKEEPER_PLACE.x, ball.y - SHOPKEEPER_PLACE.y) > STORE_RANGE) return;
    const result = action.type === "all" ? sellAllArmour(ball.inventory) : sellSlot(ball.inventory, action.slot);
    if (!result) return;
    if ("notice" in result) {
      this.tell(id, result.notice);
      return;
    }
    ball.coins = (ball.coins ?? 0) + result.coins;
    this.jobs.tell(id, { type: "coins", coins: result.coins });
  }

  /** A player uses (clicks) the item in a slot of its inventory. */
  useItem(id: string, slot: number): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (ball.inventory?.[slot] === "driftmoorShell") {
      this.startRecall(id, SHELL_PLACE);
      return;
    }
    const item = ball.inventory?.[slot];
    if (item === "healthPotion" && inArena(this.mapId, ball.x, ball.y)) {
      this.tell(id, ARENA_POTION_NOTICE);
      return;
    }
    const notice = useItem(ball, slot);
    if (notice) this.tell(id, notice);
    else if (item === "healthPotion") this.jobs.tell(id, { type: "potionCooldown", ms: POTION_COOLDOWN_MS });
  }

  /** Space: the player drinks the first health potion in its inventory, like clicking it; nothing without one. */
  drinkPotion(id: string): void {
    const slot = this.balls.get(id)?.inventory?.indexOf("healthPotion") ?? -1;
    if (slot >= 0) this.useItem(id, slot);
  }

  /** A player takes off what it wears in a slot: it goes into the inventory. */
  unequip(id: string, slot: EquipmentSlot): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    const notice = unequip((ball.inventory ??= emptyInventory()), (ball.equipment ??= {}), slot);
    if (notice) this.tell(id, notice);
  }

  /** Can this player teleport at a Wizard (it unlocked teleporting)? */
  teleportUnlocked(id: string): boolean {
    return this.balls.get(id)?.teleportUnlocked === true;
  }

  /** Shows a message to a player (like a job message). */
  tell(id: string, text: string): void {
    this.jobs.tell(id, { type: "notice", text });
  }

  /**
   * What only this player is told: its coins and inventory, the job it is doing, what E does here
   * (or null), its quests and the dialog it is in, and job events since the last call.
   */
  ownState(id: string): OwnState | undefined {
    const ball = this.balls.get(id);
    const possessions = this.possessions(id);
    if (!ball || !possessions) return undefined;
    const dialog = this.quests.dialogOf(id);
    return {
      possessions,
      job: this.jobs.view(id),
      ...(ball.bounty ? { bounty: structuredClone(ball.bounty) } : {}),
      hint: dialog || ball.crossing ? null : this.work.hint(ball),
      quests: questViews(ball),
      tutorial: structuredClone(ball.tutorial ?? {}),
      dialog,
      events: this.jobs.takeEvents(id),
    };
  }

  /** Name of a player in the world, or undefined. */
  playerName(id: string): string | undefined {
    const ball = this.balls.get(id);
    return ball && !ball.isNpc ? ball.name : undefined;
  }

  /** Spawns one NPC of every type on each of its spawn tiles, in the center of the tile. */
  spawnNpcs(types: readonly NpcType[] = NPC_TYPES): void {
    for (const type of types) {
      for (const m of this.map.markers) {
        if (m.type === type.spawnMarker) this.spawnNpcAt(type, tileCenter(m.tileX), tileCenter(m.tileY));
      }
    }
  }

  /**
   * Spawns a Wizard on every wizard spawn tile of the map, in the center of the tile, and returns
   * their ids. A Wizard is a friendly NPC: it does nothing and cannot be fought; near it every
   * elemental spell is unlocked.
   */
  spawnWizards(): string[] {
    const ids: string[] = [];
    for (const m of this.map.markers) {
      if (m.type !== "wizardSpawn") continue;
      const id = `npc-${this.nextNpcId++}`;
      // Its element and stats play no role: it never fights.
      const wizard = createBall(id, WIZARD_NAME, tileCenter(m.tileX), tileCenter(m.tileY), "nature", true, DEFAULT_PLAYER_STATS);
      wizard.friendly = true;
      this.balls.set(id, wizard);
      this.wizards.push(wizard);
      this.work.addWizard({ x: wizard.x, y: wizard.y, radius: wizard.radius });
      ids.push(id);
    }
    return ids;
  }

  /**
   * Spawns a job NPC on every job NPC tile of the map (see Jobs in docs/DESIGN.md), in the center of
   * the tile, and returns their ids. Like the Wizard it is friendly: it does nothing and cannot be
   * fought; E near it makes it explain its job.
   */
  spawnJobNpcs(): string[] {
    return mapJobNpcs(this.map).map(({ job, x, y }) => {
      const id = `npc-${this.nextNpcId++}`;
      // Its element and stats play no role: it never fights.
      const npc = createBall(id, JOB_NPCS[job].name, x, y, JOBS[job].element, true, DEFAULT_PLAYER_STATS);
      npc.friendly = true;
      this.balls.set(id, npc);
      this.work.addJobNpc({ id, job, x, y, radius: npc.radius });
      return id;
    });
  }

  /** The ids of the NPCs that are not there for a player: its quest is at another point of the story. */
  hiddenFrom(id: string): ReadonlySet<string> {
    const ball = this.balls.get(id);
    return ball && !ball.isNpc ? this.hiddenFor(ball) : new Set();
  }

  /** The same for who looks at this map without being there: a dead player. */
  hiddenFor(viewer: Viewer): ReadonlySet<string> {
    return new Set(this.quests.hidden(viewer));
  }

  /** Spawns the people of the quests on this map. Like the job NPCs they are friendly. */
  spawnQuestNpcs(): void {
    this.quests.spawnNpcs();
  }

  /** Spawns a friendly NPC: it does nothing and cannot be fought. Its element and stats play no role. */
  private spawnFriendly(name: string, x: number, y: number): string {
    const id = `npc-${this.nextNpcId++}`;
    const npc = createBall(id, name, x, y, "nature", true, DEFAULT_PLAYER_STATS);
    npc.friendly = true;
    this.balls.set(id, npc);
    return id;
  }

  /** Moves a ball at most this far towards a point, until it is there. Other balls and blocking terrain are in its way. */
  private walk(id: string, to: { x: number; y: number }, distance: number): void {
    const ball = this.balls.get(id);
    if (!ball) return;
    const away = Math.hypot(to.x - ball.x, to.y - ball.y);
    const step = Math.min(distance, away);
    if (step <= 0) return;
    const obstacles = obstaclesNear(ball, step, [...this.balls.values(), ...this.obstacles]);
    moveBy(ball, ((to.x - ball.x) / away) * step, ((to.y - ball.y) / away) * step, { map: this.map, obstacles, blocks: blockedForPlayers });
  }

  /** The elemental spells a player can switch to now. Empty for NPCs. */
  private availableSpells(ball: Ball): Element[] {
    if (ball.isNpc) return [];
    if (ball.balanced) return [...ELEMENTS];
    if (this.isNearWizard(ball.id)) return [...ELEMENTS];
    return ELEMENTS.filter((e) => ball.unlockedSpells.has(e));
  }

  /** Players touching an altar unlock its elemental spell. */
  /**
   * Players that stand still against the altar of a spell they have not unlocked start unlocking it; it stops when
   * they no longer touch it (walking or damage stop it elsewhere). See finishUnlocks.
   */
  private unlockAtAltars(players: readonly Ball[]): void {
    for (const p of players) {
      const altar = this.altars.find((a) => !p.unlockedSpells.has(a.element) && touchesAltar(p.x, p.y, p.radius, a.x, a.y, COMBAT_CONTACT_TOLERANCE));
      if (p.unlocking && p.unlocking.element !== altar?.element) this.stopUnlocking(p);
      if (altar && !p.unlocking && !isWalking(p)) p.unlocking = { element: altar.element, ms: 0, fromSeq: p.steps?.at(-1)?.seq ?? p.inputSeq };
    }
  }

  /** After the damage of a tick: the unlocks that were not stopped go on, and those that took long enough unlock their spell. */
  private finishUnlocks(players: readonly Ball[], dtMs: number): void {
    for (const p of players) {
      if (!p.unlocking || !this.balls.has(p.id)) continue;
      p.unlocking.ms += dtMs;
      if (p.unlocking.ms < ALTAR_UNLOCK_MS) continue;
      this.unlockSpell(p.id, p.unlocking.element);
      delete p.unlocking;
    }
  }

  /** Stops an unlock that was going on, and tells the player why it failed. */
  private stopUnlocking(p: Ball): void {
    if (!p.unlocking) return;
    delete p.unlocking;
    this.jobs.tell(p.id, { type: "notice", text: "Stand still at the altar, without taking damage, to unlock its spell." });
  }

  /** Unlocks an elemental spell of a player for good. */
  unlockSpell(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.unlockedSpells.add(element);
  }

  /** Spawns one NPC at the given position and returns its id. */
  spawnNpcAt(type: NpcType, x: number, y: number): string {
    const id = this.callNpc(type, x, y);
    this.npcSpawns.set(id, { type, x, y });
    return id;
  }

  /** Spawns an NPC that does not respawn after it died (for a quest), and returns its id. */
  private callNpc(type: CalledNpcType, x: number, y: number): string {
    const id = `npc-${this.nextNpcId++}`;
    const npc = createBall(id, type.name, x, y, type.element, true, type.stats, type.radius);
    if (this.map.bounds) keepInside(npc, this.map.bounds);
    npc.brain = createNpcBrain(type, npc.x, npc.y, this.map);
    npc.style = npcStyle(type);
    this.balls.set(id, npc);
    return id;
  }

  /**
   * Brings back the dead NPCs whose respawn time has come: as a new NPC of the same type on the
   * same spawn position, with full health, at home.
   */
  private respawnNpcs(): void {
    const due = this.respawns.filter((r) => r.atMs <= this.timeMs);
    if (due.length === 0) return;
    this.respawns = this.respawns.filter((r) => r.atMs > this.timeMs);
    for (const r of due) {
      this.spawnNpcAt(r.type, r.x, r.y);
    }
  }

  removePlayer(id: string): void {
    this.balls.delete(id);
    this.work.forget(id);
  }

  /** The id of the player with this name, or undefined. */
  playerId(name: string): string | undefined {
    for (const ball of this.balls.values()) if (!ball.isNpc && ball.name === name) return ball.id;
    return undefined;
  }

  hasBall(id: string): boolean {
    return this.balls.has(id);
  }

  /**
   * A movement step arrived for a player: the keys held in step `seq` at the client. Steps run in
   * order in tick (one per MOVE_STEP_MS that passes); a step with a number that already arrived is
   * ignored. At most MAX_LATE_STEPS + one tick of steps wait; older ones are dropped.
   */
  setInput(id: string, input: MoveInput, seq: number): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    const steps = (ball.steps ??= []);
    const last = steps.at(-1)?.seq ?? ball.inputSeq;
    if (seq <= last) return;
    const { up, down, left, right } = input;
    steps.push({ seq, input: { up, down, left, right } });
    const max = MAX_LATE_STEPS + TICK_MS / MOVE_STEP_MS;
    while (steps.length > max) ball.inputSeq = steps.shift()!.seq;
  }

  /**
   * Runs the movement steps that arrived for the players, but never more than the time that has
   * passed allows (plus MAX_LATE_STEPS that arrived late), so nobody can walk faster.
   */
  private runSteps(players: readonly Ball[], npcs: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    const perTick = dtMs / MOVE_STEP_MS;
    for (const p of players) {
      p.stepBudget = Math.min((p.stepBudget ?? 0) + perTick, MAX_LATE_STEPS + perTick);
      const steps = p.steps ?? [];
      // A tiny margin against rounding: 50 / (50 / 3) is not exactly 3.
      const count = Math.min(steps.length, Math.floor(p.stepBudget + 1e-6));
      if (count === 0) continue;
      p.stepBudget = Math.max(0, p.stepBudget - count);
      const factor = frozen.has(p.id) ? 0 : this.speedFactor(p, npcs);
      const hidden = this.hiddenFrom(p.id);
      const map = mapForNewcomer(this.map, p.tutorial?.newcomer);
      const reach = (count * MOVE_SPEED * Math.max(1, factor) * MOVE_STEP_MS) / 1000;
      const obstacles = obstaclesNear(p, reach, [...npcs.filter((npc) => blocksWay(npc) && !hidden.has(npc.id) && !spares(npc.brain, p)), ...this.obstacles]);
      for (const step of steps.splice(0, count)) {
        stepPlayer(p, step.input, obstacles, map, factor);
        this.work.moved(p, step.input);
        p.input = step.input;
        p.inputSeq = step.seq;
        if (p.recalling && step.seq > p.recalling.fromSeq && isWalking(p)) delete p.recalling;
        if (p.unlocking && step.seq > p.unlocking.fromSeq && isWalking(p)) this.stopUnlocking(p);
      }
    }
  }

  /** How fast a player moves now, as a factor of MOVE_SPEED: slows from NPCs, snow and shooting, debug fast; 0 while frozen. */
  private speedFactor(player: Ball, npcs: readonly Ball[]): number {
    if (player.frozenMs !== undefined || player.crossing || player.countdown) return 0;
    const shooting = this.isShooting(player) ? 1 - SHOOTING_SLOW_PERCENT / 100 : 1;
    return playerSpeedFactor(player.id, npcs) * floorSpeedFactor(player, this.map) * shooting * (player.debugFast && !player.fighting ? DEBUG_FAST_FACTOR : 1);
  }

  /** A player fights in another combat style. */
  setStyle(id: string, style: CombatStyle): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.style = style;
    updatePlayerStats(ball); // attack follows the active style
  }

  /** A player holds the mouse button down to shoot or swing at this point, or lets it go (null). */
  aim(id: string, at: { x: number; y: number } | null): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (!at) {
      delete ball.aim;
      return;
    }
    if (!ball.aim) ball.clicked = { x: at.x, y: at.y };
    ball.aim = { x: at.x, y: at.y };
  }

  /** Is this player shooting now: holding the mouse button with ranged or magic, and able to? */
  private isShooting(player: Ball): boolean {
    return player.aim !== undefined && shoots(player.style) && this.canAttack(player);
  }

  /** Can this player swing or shoot now? Not during the black screen of a private battle or the countdown of a match, with the free camera, or while frozen. */
  private canAttack(player: Ball): boolean {
    return !player.crossing && !player.countdown && !player.watching && player.frozenMs === undefined;
  }

  /**
   * Players that hold the mouse button shoot their projectiles of this tick, or swing with melee (`swings` gets those);
   * attacking stops a recall and unlocking a spell.
   */
  private attackPlayers(players: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>, swings: MeleeSwing[]): void {
    for (const p of players) {
      const { style, clicked } = p;
      delete p.clicked;
      if (!shoots(style)) {
        p.msUntilShot = Math.max(0, (p.msUntilShot ?? 0) - dtMs);
        const at = p.aim ?? clicked;
        if (!at || !this.canAttack(p) || frozen.has(p.id)) continue;
        if (p.msUntilShot === 0) {
          swings.push(swingAt(p, at.x, at.y, this.timeMs, inArena(this.mapId, p.x, p.y) ? ARENA_SWING_FACTOR : 1));
          p.msUntilShot = swingIntervalMs(p);
          endProtection(p);
        }
      } else {
        p.msUntilShot = (p.msUntilShot ?? 0) - dtMs;
        if (!this.isShooting(p)) {
          p.msUntilShot = Math.max(0, p.msUntilShot);
          continue;
        }
        const damage = shotDamage(p.attack, style) * talismanMultiplier(p);
        while (p.msUntilShot <= 0) {
          // The shots of one tick leave at the moments they are due, from where the player is now.
          const at = this.timeMs + dtMs + p.msUntilShot;
          this.projectiles.fire(p, style, p.aim!.x, p.aim!.y, Math.max(this.timeMs, at), damage, this.map, this.obstacles);
          p.msUntilShot += shotIntervalMs(style);
          endProtection(p);
        }
      }
      delete p.recalling;
      this.stopUnlocking(p);
    }
  }

  /** Melee NPCs swing at the player they chase as soon as they can hit it, every second or every hit interval. */
  private swingNpcs(npcs: readonly Ball[], targets: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>, swings: MeleeSwing[]): void {
    for (const npc of npcs) {
      const brain = npc.brain;
      if (!brain || shoots(brain.style)) continue;
      brain.msUntilShot = Math.max(0, brain.msUntilShot - dtMs);
      brain.msSincePoison += dtMs;
      if (brain.mode !== "chasing" || frozen.has(npc.id) || brain.msUntilShot > 0) continue;
      const target = targets.find((p) => p.id === brain.targetId);
      if (!target || !this.mayHurt(npc, true, target)) continue;
      const swing = swingAt(npc, target.x, target.y, this.timeMs);
      if (!this.reaches(swing, npc, target)) continue;
      swings.push(swing);
      brain.msUntilShot = swingIntervalMs(npc);
    }
  }

  /** Does this swing of this ball hit this target? */
  private reaches(swing: MeleeSwing, attacker: Ball, target: Ball): boolean {
    return swingHits(swing, target, this.map, obstaclesNear(attacker, swing.range, this.obstacles));
  }

  /**
   * The swings of this tick: everybody in the fan that the attacker can hurt takes its attack (into `damage`): in full
   * from an NPC, and less from a player the more targets the swing hits (see swingFactor). Who takes no damage does not count.
   */
  private resolveSwings(swings: readonly MeleeSwing[], all: readonly Ball[], damage: Map<string, number>): void {
    for (const swing of swings) {
      const attacker = this.balls.get(swing.id);
      if (!attacker) continue;
      const hit = { style: "melee", element: swing.element, from: swing, swing } as const;
      const targets = all.filter(
        (target) =>
          Math.abs(target.x - swing.x) <= swing.range + target.radius && // most balls are far away
          this.mayHurt(attacker, attacker.isNpc, target) &&
          !this.safeFromPlayer(attacker, target) &&
          this.reaches(swing, attacker, target) &&
          typeMultiplier(hit, target) > 0,
      );
      const base = attacker.attack * talismanMultiplier(attacker) * (attacker.isNpc ? 1 : swingFactor(targets.length));
      for (const target of targets) this.land(attacker, attacker.isNpc, target, hit, base, damage);
    }
    this.swings.push(...swings);
  }

  /**
   * Ranged and magic NPCs that chase someone within their shooting distance shoot at where it is: one projectile every
   * shot interval, or every hit interval with their full hit for NPCs that hit. Only with a clear shot: not when terrain
   * or an obstacle would stop the projectile before it reaches the target (they come closer instead, see moveNpc).
   */
  private shootNpcs(npcs: readonly Ball[], targets: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    for (const npc of npcs) {
      const brain = npc.brain;
      if (!brain || !shoots(brain.style)) continue;
      const style = brain.style;
      brain.msUntilShot = Math.max(0, brain.msUntilShot - dtMs);
      brain.msSincePoison += dtMs;
      if (brain.mode !== "chasing" || frozen.has(npc.id) || brain.msUntilShot > 0) continue;
      const inReach = (p: Ball) =>
        !p.crossing && Math.hypot(p.x - npc.x, p.y - npc.y) <= projectileRange(npc, style) + PROJECTILES[style].radius + p.radius && this.npcClearShot(npc, p);
      const target = targets.find((p) => p.id === brain.targetId);
      if (!target || !inReach(target)) continue;
      // An NPC that hits everybody who fights it (the Dragon's breath) shoots at each of them that it can reach.
      const victims = brain.fullAttackOnEach ? targets.filter((p) => (p === target || npc.foughtBy?.has(p.id)) && inReach(p)) : [target];
      const damage = shotDamage(npc.attack, style, brain.hitIntervalMs);
      for (const v of victims) this.projectiles.fire(npc, style, v.x, v.y, this.timeMs, damage, this.map, this.obstacles);
      // It only shoots with a clear shot: if the shot misses, the player dodged it, and that is no cheese.
      brain.dealt = true;
      brain.msUntilShot = shotIntervalMs(style, brain.hitIntervalMs);
    }
  }

  /** Is this ball in the town: inside its wall, or on one of its gates? Never on a map without a town. */
  private inTown(ball: Ball): boolean {
    if (!this.walled) return false;
    const tileX = Math.floor(ball.x / TILE_SIZE);
    const tileY = Math.floor(ball.y / TILE_SIZE);
    return tileX >= 0 && tileY >= 0 && tileX < this.map.width && tileY < this.map.height && this.walled[tileY * this.map.width + tileX] === 1;
  }

  /** A player in the town never hurts an NPC outside it (see Starter town in docs/DESIGN.md). */
  private safeFromPlayer(attacker: Ball, target: Ball): boolean {
    return !attacker.isNpc && target.isNpc && this.inTown(attacker) && !this.inTown(target);
  }

  /** Can this ranged or magic NPC hit this ball from where it stands, with nothing in the way? (Melee: always true.) */
  private npcClearShot(npc: Ball, target: Ball): boolean {
    const style = npc.brain?.style;
    if (!style || !shoots(style)) return true;
    const range = projectileRange(npc, style);
    return clearShot(this.map, obstaclesNear(npc, range, this.obstacles), npc, target, range, PROJECTILES[style].radius);
  }

  /**
   * May an attack of this ball hit this one? A player's an NPC that can be fought by it, or another player in the arena;
   * an NPC's a player that is there and is not its friend. The attacker can be gone already (its projectile still flies).
   * Nothing hits who is behind a shield (the Tide Warden): projectiles fly through him.
   */
  private mayHurt(attacker: Ball | undefined, byNpc: boolean, target: Ball): boolean {
    if (target.watching || target.crossing || target.shielded || target.evading || target.ward?.untouchable) return false;
    if (byNpc) return !target.isNpc && !spares(attacker?.brain, target);
    if (!target.isNpc) return attacker !== undefined && rivals(this.mapId, attacker, target);
    return !target.friendly && (!attacker || (!spares(target.brain, attacker) && !this.hiddenFrom(attacker.id).has(target.id)));
  }

  /** The projectiles that hit this tick (their damage goes into `damage`). */
  private resolveHits(hits: readonly ProjectileHit[], damage: Map<string, number>): void {
    for (const { projectile, target } of hits) {
      const { style, element, firedAt } = projectile.shot;
      this.land(this.balls.get(projectile.shooterId), projectile.byNpc, target, { style, element, from: projectile.from, firedAt }, projectile.damage, damage);
    }
  }

  /**
   * One hit, of a projectile or a swing: its damage (with the elemental bonus, the combat style bonus and armour) goes
   * into `damage`. A player gets XP for what it really deals, in the element and style of the hit, and the NPC
   * it hits fights it (and comes for it). A hit of an NPC can also burn, freeze, poison and heal it.
   */
  private land(attacker: Ball | undefined, byNpc: boolean, target: Ball, hit: WardedHit, base: number, damage: Map<string, number>): void {
    if (target.shielded || target.evading || target.ward?.untouchable || !this.balls.has(target.id)) return;
    if (attacker && this.safeFromPlayer(attacker, target)) return; // the attacker is in the town (now)
    const amount = base * typeMultiplier(hit, target) * armourMultiplier(target, hit.element) * (attacker ? bloodlustMultiplier(attacker, target) * debugMultiplier(attacker) : 1);
    if (amount === 0) return;
    const before = damage.get(target.id) ?? 0;
    const dealt = Math.max(0, Math.min(amount, target.health - before));
    damage.set(target.id, before + amount);
    if (!attacker) return;
    if (byNpc) return hitEffects(attacker, target, dealt);
    if (!target.isNpc) {
      if (dealt > 0) hurtByRival(target, attacker);
      return;
    }
    if (dealt === 0) return;
    addXp(attacker, hit.element, dealt * this.xpFactor(attacker, target) * (target.xpGiven ?? 1), hit.style);
    // A herd animal that is hurt calls its herd too.
    if (foughtBy(target, attacker) && target.brain?.herdRange) callHerd([target], [...this.balls.values()]);
  }

  /**
   * Switches the active element (elemental spell) of a player, but only to a spell that is
   * available: unlocked at its altar, or any while near the Wizard. Trying a locked one tells the
   * player SPELL_LOCKED_NOTICE. In its first steps a player has no elemental spells yet.
   */
  setElement(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.tutorial?.newcomer || element === ball.element) return;
    if (!this.availableSpells(ball).includes(element)) {
      this.tell(id, SPELL_LOCKED_NOTICE);
      return;
    }
    ball.element = element;
    updatePlayerStats(ball); // attack follows the active element
  }

  /** A player takes the pet of an element, if it is unlocked, or puts its pet away (null). */
  choosePet(id: string, pet: Element | null): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (pet === null) delete ball.pet;
    else if (petUnlocked(styleLevels(ball.styleXp ?? emptyStyleXp()), pet)) ball.pet = pet;
  }

  /**
   * Debug: moves the active element of a player in its active combat style one level up or down, by setting its XP
   * to the start of that level. Stays within level 1 to MAX_LEVEL.
   */
  changeLevel(id: string, change: 1 | -1): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || !ball.styleXp) return;
    const xp = cloneStyleXp(ball.styleXp);
    const level = levelForXp(xp[ball.style][ball.element]) + change;
    if (level < 1 || level > MAX_LEVEL) return;
    xp[ball.style][ball.element] = xpForLevel(level);
    setStyleXp(ball, xp);
    updatePlayerStats(ball);
  }

  /** Debug: heals a player to max health. */
  heal(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.fighting) return;
    ball.health = ball.maxHealth;
  }

  /** Where this NPC respawns, as a key for repeat XP and bounties; null for an NPC that does not respawn (of a quest). */
  private spawnKey(npcId: string): string | null {
    const spawn = this.npcSpawns.get(npcId);
    return spawn ? `${this.mapId}:${spawn.x},${spawn.y}` : null;
  }

  /**
   * The factor of the XP a player gets for damage to an NPC (see Experience and levels in docs/DESIGN.md): less when it
   * killed one on its spawn, or one reset after a fight with it, recently (not from a boss or a baby NPC). Decided at its first damage since the NPC
   * last reset; then the player is told.
   */
  private xpFactor(player: Ball, npc: Ball): number {
    if (!npc.isNpc || isBoss(npc.name) || isBabyNpc(npc.name)) return 1; // bosses and babies always give full XP
    const known = npc.xpFighters?.get(player.id);
    if (known) return known.factor;
    const spawn = this.spawnKey(npc.id);
    const repeat = spawn ? this.repeatXp.check(player.name, spawn) : null;
    const factor = repeat ? REPEAT_XP_FACTOR : 1;
    (npc.xpFighters ??= new Map()).set(player.id, { name: player.name, factor });
    if (repeat) this.tell(player.id, repeatXpNotice(npc.name, repeat));
    return factor;
  }

  /** These players (by name) get less XP from this NPC's spawn for a while. */
  private markRepeat(npc: Ball, players: readonly string[], reason: RepeatReason): void {
    const spawn = this.spawnKey(npc.id);
    if (spawn) for (const name of players) this.repeatXp.mark(name, spawn, reason);
  }

  /** A player gets full XP from every NPC again, on every map, also from those it is fighting now. */
  private clearRepeatXp(player: Ball): void {
    this.repeatXp.clear(player.name);
    for (const { xpFighters } of this.balls.values()) {
      const fighter = xpFighters?.get(player.id);
      if (fighter) fighter.factor = 1;
    }
  }

  /** An NPC reset (home again, evading, or stuck): it forgets who fought it, and who damaged it since its last reset gets less XP from it for a while. */
  private resetFight(npc: Ball): void {
    delete npc.foughtBy; // nobody gets a kill or a drop for that fight
    if (!npc.xpFighters) return;
    this.markRepeat(npc, [...npc.xpFighters.values()].map((f) => f.name), "reset");
    delete npc.xpFighters;
  }

  /** Every player that fought a dead NPC gets a kill (see Leaderboard in docs/DESIGN.md). */
  private countKill(npc: Ball): void {
    if (npc.friendly || npc.name === ANCIENT_BRANCH) return; // a branch is part of the boss
    const kind = KILLABLE_NPCS.includes(npc.name) ? killCounter(npc.name) : null;
    for (const id of npc.foughtBy ?? []) {
      const player = this.balls.get(id);
      if (!player || player.isNpc) continue;
      const counts = (player.counts ??= {});
      count(counts, KILLS);
      if (kind) count(counts, kind);
    }
  }

  /** Debug: gives a player coins. */
  giveCoins(id: string, coins: number): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.coins = (ball.coins ?? 0) + coins;
  }

  /** A developer's free camera (see Free camera in docs/DESIGN.md): its ball stands still, cannot be hurt and is left alone. */
  setWatching(id: string, on: boolean): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (!on) {
      delete ball.watching;
      return;
    }
    ball.watching = true;
    delete ball.burn;
    delete ball.poison;
    delete ball.recalling;
    this.stopUnlocking(ball);
  }

  /** Debug: switches walking DEBUG_FAST_FACTOR times faster on or off for a player. */
  toggleFast(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.debugFast = !ball.debugFast;
  }

  /** Debug: switches dealing DEBUG_STRONG_FACTOR times more damage on or off for a player, and tells it. */
  toggleStrong(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.debugStrong = !ball.debugStrong;
    this.jobs.tell(id, { type: "questNews", text: `${DEBUG_STRONG_FACTOR}x damage: ${ball.debugStrong ? "on" : "off"}` });
  }

  /**
   * Deals damage. At 0 health the ball dies and is removed from the world;
   * a dead NPC respawns after NPC_RESPAWN_MS. An NPC with phases left goes on to the next one
   * instead, with full health and behind its shield. Nothing hurts who is behind a shield.
   * `overTime`: all of it is damage over time (burning, ...), not a hit.
   */
  damage(id: string, amount: number, overTime = false): void {
    const ball = this.balls.get(id);
    if (!ball || amount <= 0 || ball.crossing || ball.shielded || ball.evading || ball.ward?.untouchable || ball.watching) return;
    const lost = Math.min(ball.health, amount);
    ball.health -= lost;
    this.damageLog.add(ball, lost, overTime, this.timeMs);
    if (ball.brain) ball.brain.hurt = true;
    ball.msSinceDamage = 0;
    delete ball.recalling;
    this.stopUnlocking(ball);
    if (ball.health === 0 && ball.phase !== undefined && ball.phase < (ball.lastPhase ?? 0)) {
      ball.phase++;
      ball.health = ball.maxHealth;
      // The Eldergrove Ancient has no shield: its quest begins the next phase.
      if (ball.ward) ball.ward.untouchable = true;
      else ball.shielded = true;
      return;
    }
    if (ball.health === 0) {
      if (ball.isNpc) {
        this.countKill(ball);
        if (!ball.friendly) this.markRepeat(ball, [...(ball.foughtBy ?? [])].flatMap((p) => this.balls.get(p)?.name ?? []), "killed");
      }
      // A death in the arena costs nothing, and gives who did it nothing but the news.
      const arena = !ball.isNpc && inArena(this.mapId, ball.x, ball.y);
      if (arena && ball.rival) this.jobs.tell(ball.rival.id, { type: "questNews", text: `You defeated ${ball.name}!` });
      if (!ball.isNpc && !arena) count((ball.counts ??= {}), DEATHS);
      // A dead character keeps its progress, but starts on the player spawn (from the arena: in the barracks) with full health.
      const progress = this.progress(id);
      if (progress) this.playerDeaths.push({ id, mapId: this.mapId, x: ball.x, y: ball.y, name: ball.name, progress: { ...progress, mapId: arena ? "barracks" : STARTER_MAP, position: null, health: null } });
      this.balls.delete(id);
      this.deaths.push(id);
      if (ball.isNpc) this.quests.defeated(ball, [...(ball.foughtBy ?? [])].flatMap((p) => this.balls.get(p) ?? []));
      const spawn = this.npcSpawns.get(id);
      if (spawn) {
        this.npcSpawns.delete(id);
        this.respawns.push({ ...spawn, atMs: this.timeMs + NPC_RESPAWN_MS });
      }
    }
  }

  /** Takes an NPC away without a fight or a kill; it is back at its spawn, as a new NPC, at the next respawn. */
  private despawnNpc(id: string): void {
    const spawn = this.npcSpawns.get(id);
    if (!spawn || !this.balls.delete(id)) return;
    this.npcSpawns.delete(id);
    this.respawns.push({ ...spawn, atMs: this.timeMs });
  }

  /** Server time: the sum of all ticks so far (ms). */
  get time(): number {
    return this.timeMs;
  }

  /** Fire bullets fired and bullets that hit since the previous call. */
  takeBulletEvents(): { shots: BulletShot[]; hits: BulletHit[] } {
    return this.fireSpitters.takeEvents();
  }

  /** Projectiles of ranged and magic shot, and those that hit a ball, since the previous call. */
  takeProjectileEvents(): { projectiles: ProjectileShot[]; projectileEnds: PlacedEnd[] } {
    return this.projectiles.takeEvents();
  }

  /** Returns the players that died since the previous call, with their progress to save. */
  takePlayerDeaths(): PlayerDeath[] {
    const deaths = this.playerDeaths;
    this.playerDeaths = [];
    return deaths;
  }

  /** Swings of melee since the previous call. */
  takeSwings(): MeleeSwing[] {
    const swings = this.swings;
    this.swings = [];
    return swings;
  }

  /** The damage to show to the players, since the previous call. */
  takeDamage(): DamageDone[] {
    return this.damageLog.take();
  }

  /** Players in Frelyord explore what is around them (see World map in docs/DESIGN.md); not in a copy of it. */
  private explore(players: readonly Ball[]): void {
    if (this.map !== FRELYORD_MAP) return;
    for (const p of players) {
      if (p.watching) continue; // a free camera explores nothing
      explore((p.explored ??= emptyExplored(this.map.width, this.map.height)), p.x, p.y);
    }
  }

  /** What a player explored of Frelyord, as text (null: no such player). */
  exploredOf(id: string): string | null {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return null;
    return exploredToText(ball.explored ?? emptyExplored(FRELYORD_MAP.width, FRELYORD_MAP.height));
  }

  /** Returns the ids of balls that died since the previous call. */
  takeDeaths(): string[] {
    const deaths = this.deaths;
    this.deaths = [];
    return deaths;
  }

  /** Advances the world by `dtMs` milliseconds: movement, combat, hazards and regeneration. */
  tick(dtMs: number): void {
    const all = [...this.balls.values()];
    const npcs = all.filter((b) => b.isNpc);
    const players = all.filter((b) => !b.isNpc);
    // A developer with its free camera on is not there for NPCs, fights and hazards.
    const targets = players.filter((p) => !p.watching);
    // Frozen balls (hit by a Yeti) cannot move or attack this tick.
    const frozen = thaw(all, dtMs);
    this.explore(players);
    // Players cannot move through NPCs, altars or blocking terrain.
    // NPCs with a slow (e.g. Ents) slow down the player they have aggro on; snow slows too.
    // Frozen players run their steps with speed 0: they stand still.
    this.runSteps(players, npcs, dtMs, frozen);
    // Jobs: minigames go on; a player who walked away, switched element or is gone stops.
    this.work.tick(this.balls, dtMs);
    this.quests.tick(this.balls, dtMs);
    coolDownPotions(players, dtMs);
    for (const npc of npcs) if (npc.brain) switchElement(npc, npc.brain, dtMs);
    // NPCs chase players in range and return home when they get too far away.
    // A Mammoth that gets aggro by itself calls the Mammoths around it.
    const started = npcs.filter((npc) => npc.brain && updateNpcTarget(npc, npc.brain, targets));
    callHerd(started, npcs);
    const solid = all.filter(blocksWay);
    const obstacles = [...solid, ...this.obstacles];
    const stuck: Ball[] = [];
    for (const npc of npcs) {
      const brain = npc.brain;
      if (!brain || brain.mode === "home") continue; // most NPCs stand still
      // A friend of the Giant cannot hold him back either: they walk through each other.
      const inTheWay = brain.spares ? [...solid.filter((b) => b.isNpc || !spares(brain, b)), ...this.obstacles] : obstacles;
      const returning = brain.mode === "returning";
      moveNpc(npc, brain, dtMs, targets, obstaclesNear(npc, (brain.speed * dtMs) / 1000, inTheWay), this.map, (target) => this.npcClearShot(npc, target));
      // Home again after a fight: it reset (an evading NPC already did when it started to evade).
      if (returning && (brain.mode as NpcBrain["mode"]) === "home") this.resetFight(npc); // moveNpc changed the mode
      // An evading NPC that is stuck is put at home; another one is gone and back at home as a new NPC.
      if (gaveUp(brain) && npc.evading) teleportHome(npc, brain);
      else if (gaveUp(brain) && this.npcSpawns.has(npc.id)) stuck.push(npc);
    }
    // Players touching an altar unlock its elemental spell.
    this.unlockAtAltars(players);
    // Ranged and magic shoot, melee swings.
    const swings: MeleeSwing[] = [];
    this.attackPlayers(players, dtMs, frozen, swings);
    tickArena(players, dtMs);
    this.swingNpcs(npcs, targets, dtMs, frozen, swings);
    this.shootNpcs(npcs, targets, dtMs, frozen);
    // All damage of this tick (swings, projectiles, the floor, burning, poison and fire bullets) is applied at the same time.
    const damage = new Map<string, number>();
    this.resolveSwings(swings, all, damage);
    this.resolveHits(this.projectiles.tick(this.timeMs, this.timeMs + dtMs, all, (p, b) => this.mayHurt(this.balls.get(p.shooterId), p.byNpc, b)), damage);
    addDamage(damage, this.fireSpitters.tick(this.timeMs, this.timeMs + dtMs, targets));
    const overTime = floorDamage(targets, this.map, dtMs);
    addDamage(overTime, burnDamage(all, dtMs));
    addDamage(overTime, poisonDamage(all, dtMs));
    addDamage(damage, overTime);
    this.timeMs += dtMs;
    for (const [id, amount] of damage) this.damage(id, amount, overTime.get(id) === amount);
    this.damageLog.tick(this.timeMs, dtMs, (id) => this.balls.has(id));
    // An NPC that is cheesed (it takes damage, but deals none and hardly moves) goes home and cannot be hurt.
    for (const npc of npcs) {
      if (!npc.brain || !this.balls.has(npc.id) || !watchCheese(npc, npc.brain, dtMs)) continue;
      this.resetFight(npc);
      delete npc.burn;
      delete npc.poison;
    }
    for (const p of players) {
      if (p.recalling) p.recalling.ms += dtMs;
      if (!p.crossing) continue;
      p.crossing.ms += dtMs;
      if (p.crossing.phase === "in" && p.crossing.ms >= SCREEN_FADE_MS) delete p.crossing;
    }
    this.finishUnlocks(players, dtMs);
    // An NPC that is stuck on its way home is gone, and back at home right away (when it did not die this tick).
    for (const npc of stuck) {
      if (!this.balls.has(npc.id)) continue;
      this.resetFight(npc);
      this.despawnNpc(npc.id);
    }
    // Dead NPCs whose time has come are back from the end of this tick.
    this.respawnNpcs();
    // XP from combat can raise levels, and so max health and attack.
    for (const b of this.balls.values()) updatePlayerStats(b);
    for (const p of players) if (p.tutorial?.newcomer) p.regenPercent = newcomerRegenPercent(this.map, p.tutorial.newcomer);
    for (const b of this.balls.values()) regenerate(b, dtMs, b.isNpc || !inArena(this.mapId, b.x, b.y));
  }

  /** Who is doing which job on this map, and their work spots. */
  get jobs(): Jobs {
    return this.work.jobs;
  }

  /** What everybody on this map sees of the jobs (bubble spots, ...). */
  workState(): WorkState {
    return this.work.state();
  }

  /** All balls as clients see them. Slow: the state messages describe only the balls that a player sees. */
  snapshot(): BallState[] {
    return [...this.balls.values()].map((b) => this.describe(b));
  }

  /** Where all balls are. */
  places(): readonly { id: string; x: number; y: number }[] {
    return [...this.balls.values()];
  }

  /**
   * The ball with this id as clients see it. Most NPCs stand still and do not change: they get the same
   * object again until something that can change on an NPC did.
   */
  stateOf(id: string): BallState {
    const ball = this.balls.get(id)!;
    if (!ball.isNpc) return this.describe(ball);
    const version = `${ball.x} ${ball.y} ${ball.health} ${ball.frozenMs !== undefined} ${ball.shielded} ${ball.evading} ${ball.phase} ${ball.element} ${ball.style} ${ball.maxHealth} ${ball.weakSpot} ${ball.shakes}`;
    let made = this.npcStates.get(ball);
    if (made?.version !== version) this.npcStates.set(ball, (made = { version, state: this.describe(ball) }));
    return made.state;
  }

  private describe(full: Ball): BallState {
    const { input: _input, msSinceDamage: _ms, brain: _brain, ward: _ward, lastPhase: _lastPhase, foughtBy: _foughtBy, arenaSafeMs: _safeMs, rival: _rival, fighting: _fighting, countdown: _countdown, stake: _stake, arena: _arena, burn: _burn, poison: _poison, frozenMs: _frozen, unlockedSpells: _unlocked, explored: _explored, debugFast: _fast, debugStrong: _strong, watching: _watching, crossing: _crossing, steps: _steps, stepBudget: _budget, coins: _coins, inventory: _inventory, equipment: _equipment, teleportUnlocked: _teleport, scrollBought: _scroll, quests: _quests, tutorial: _tutorial, bounty: _bounty, bank: _bank, potionCooldownMs: _potion, counts: _counts, aim: _aim, clicked: _clicked, msUntilShot: _msUntilShot, recalling, unlocking, ...ball } = full;
    return {
      ...ball,
      availableSpells: this.availableSpells(full),
      elementXp: { ...ball.elementXp },
      ...(ball.styleXp ? { styleXp: cloneStyleXp(ball.styleXp) } : {}),
      elementLevels: levelsOf(full),
      totalLevel: totalLevelOf(full),
      frozen: _frozen !== undefined,
      ...(recalling ? { recall: Math.min(1, recalling.ms / RECALL_MS) } : {}),
      ...(unlocking ? { unlocking: { element: unlocking.element, progress: Math.min(1, unlocking.ms / ALTAR_UNLOCK_MS) } } : {}),
      speedFactor: full.isNpc ? 1 : this.speedFactor(full, [...this.balls.values()]),
    };
  }
}
