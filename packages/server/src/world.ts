import {
  COMBAT_CONTACT_TOLERANCE,
  WIZARD_NAME,
  WIZARD_RANGE,
  touchesAltar,
  DEBUG_FAST_FACTOR,
  MAX_INPUT_TIME_DIFFERENCE_MS,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  NPC_TYPES,
  MAX_LEVEL,
  NPC_RESPAWN_MS,
  TILE_SIZE,
  WORLD_MAP,
  STARTER_MAP,
  isBlocked,
  mapAltars,
  movePlayer,
  worldSize,
  elementLevels,
  levelForXp,
  playerSpawnPoint,
  tileCenter,
  totalLevel,
  validateName,
  xpForLevel,
  type BallState,
  type BulletHit,
  type BulletShot,
  type Element,
  type GameMap,
  type MapId,
  type MoveInput,
  type NameResult,
  type NpcType,
  type PlayerBaseStats,
} from "@wowrs/shared";
import { createBall, updatePlayerStats, type Ball } from "./ball";
import { burnDamage, fight, poisonDamage, thaw } from "./combat";
import { callCrows } from "./crowNest";
import { FireSpitters } from "./fireSpitters";
import { callHerd } from "./herd";
import { addDamage, floorDamage, floorSpeedFactor } from "./hazards";

import { createNpcBrain, moveNpc, playerSpeedFactor, updateNpcTarget } from "./npcBehaviour";
import { regenerate } from "./regeneration";
import type { SavedProgress } from "./progress";

export interface AddPlayerOptions {
  /** Base stats of a new character (tests use this for other XP or regen). */
  stats?: PlayerBaseStats;
  /** Saved progress of an existing character; without it the player is a new character. */
  progress?: SavedProgress;
}

/** A player that died, with the progress to save for its next join. */
export interface PlayerDeath {
  name: string;
  progress: SavedProgress;
}

/** A player is walking while holding any movement key, even when it does not move (e.g. against a wall). */
export function isWalking(ball: Ball): boolean {
  const { up, down, left, right } = ball.input;
  return up || down || left || right;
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
  private map: GameMap;
  /** Centers of the crow nests. */
  private nests: { x: number; y: number }[];
  private fireSpitters: FireSpitters;
  /** The altars: round stones nothing can move through. */
  private altars: { x: number; y: number; radius: number; element: Element }[];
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

  constructor(random: Random = Math.random, map: GameMap = WORLD_MAP, mapId: MapId = "world") {
    this.random = random;
    this.map = map;
    this.mapId = mapId;
    this.nests = map.markers
      .filter((m) => m.type === "crowNest")
      .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY) }));
    const spitters = map.markers
      .filter((m) => m.type === "fireSpitter")
      .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY) }));
    this.fireSpitters = new FireSpitters(spitters, random);
    this.altars = mapAltars(map);
  }

  /** Checks a player name against the rules and the names of the players in the world now. */
  validatePlayerName(rawName: string): NameResult {
    return validateName(rawName, this.playerNames());
  }

  /** Names of the players in this world. */
  playerNames(): string[] {
    return [...this.balls.values()].filter((p) => !p.isNpc).map((p) => p.name);
  }

  /** Is this player within WIZARD_RANGE of a Wizard (where it can switch spells and teleport)? */
  isNearWizard(id: string): boolean {
    const ball = this.balls.get(id);
    return !!ball && !ball.isNpc && this.wizards.some((w) => Math.hypot(ball.x - w.x, ball.y - w.y) <= WIZARD_RANGE);
  }

  /** Takes a player out of this world as it is (to teleport it), or undefined. */
  takePlayer(id: string): Ball | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    this.balls.delete(id);
    return ball;
  }

  /** Puts a player taken out of another world into this one, on the player spawn of this map. */
  putPlayerOnSpawn(ball: Ball): void {
    const spawn = playerSpawnPoint(this.map);
    ball.x = spawn.x;
    ball.y = spawn.y;
    ball.inputStart = null; // the input from before the teleport cannot be moved again
    this.balls.set(ball.id, ball);
  }

  /** A random element, for a new character. */
  randomElement(): Element {
    return ELEMENTS[Math.floor(this.random() * ELEMENTS.length)];
  }

  /** Can a player be placed here: inside the map and not on blocking terrain? */
  private isValidPlayerPosition(x: number, y: number): boolean {
    const { width, height } = worldSize(this.map);
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return !isBlocked(this.map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
  }

  /**
   * Adds a player. A new character gets a random element, starts on the player spawn of the map
   * with full health. With saved progress it gets back its XP, unlocked spells, active element,
   * position (the player spawn when that is no longer valid) and health (at most its max health).
   * Max health and attack follow from the levels (see updatePlayerStats).
   */
  addPlayer(id: string, rawName: string, options: AddPlayerOptions = {}): NameResult {
    const result = this.validatePlayerName(rawName);
    if (!result.ok) return result;

    const { progress } = options;
    const stats = { ...DEFAULT_PLAYER_STATS, ...options.stats };
    if (progress) stats.elementXp = { ...progress.elementXp };
    const spawn =
      progress?.position && this.isValidPlayerPosition(progress.position.x, progress.position.y)
        ? progress.position
        : playerSpawnPoint(this.map);
    const element = progress?.element ?? this.randomElement();
    const ball = createBall(id, result.name, spawn.x, spawn.y, element, false, stats);
    for (const spell of progress?.unlockedSpells ?? []) ball.unlockedSpells.add(spell);
    updatePlayerStats(ball);
    ball.health = progress?.health != null ? Math.min(progress.health, ball.maxHealth) : ball.maxHealth;
    ball.inputStart = { x: ball.x, y: ball.y };
    this.balls.set(id, ball);
    return result;
  }

  /** What to save of a player in the world now; undefined if there is no such player. */
  progress(id: string): SavedProgress | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    return {
      elementXp: { ...ball.elementXp },
      unlockedSpells: ELEMENTS.filter((e) => ball.unlockedSpells.has(e)),
      element: ball.element,
      mapId: this.mapId,
      position: { x: ball.x, y: ball.y },
      health: ball.health,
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
      ids.push(id);
    }
    return ids;
  }

  /** The elemental spells a player can switch to now. Empty for NPCs. */
  private availableSpells(ball: Ball): Element[] {
    if (ball.isNpc) return [];
    if (this.wizards.some((w) => Math.hypot(ball.x - w.x, ball.y - w.y) <= WIZARD_RANGE)) return [...ELEMENTS];
    return ELEMENTS.filter((e) => ball.unlockedSpells.has(e));
  }

  /** Players touching an altar unlock its elemental spell. */
  private unlockAtAltars(players: readonly Ball[]): void {
    for (const p of players) {
      for (const a of this.altars) {
        if (touchesAltar(p.x, p.y, p.radius, a.x, a.y, COMBAT_CONTACT_TOLERANCE)) this.unlockSpell(p.id, a.element);
      }
    }
  }

  /** Unlocks an elemental spell of a player for good. */
  unlockSpell(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.unlockedSpells.add(element);
  }

  /** Spawns one NPC at the given position and returns its id. */
  spawnNpcAt(type: NpcType, x: number, y: number): string {
    const id = `npc-${this.nextNpcId++}`;
    const npc = createBall(id, type.name, x, y, type.element, true, type.stats, type.radius);
    npc.brain = createNpcBrain(type, x, y, this.map);
    this.balls.set(id, npc);
    this.npcSpawns.set(id, { type, x, y });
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
    for (const r of due) this.spawnNpcAt(r.type, r.x, r.y);
  }

  removePlayer(id: string): void {
    this.balls.delete(id);
  }

  hasBall(id: string): boolean {
    return this.balls.has(id);
  }

  /**
   * Sets the movement keys a player holds. `seq` numbers the inputs of a connection; the server
   * reports it back with how long it moved with this input, for client-side prediction.
   *
   * `prevMs` is how long the previous input lasted at the client. The server moved the player
   * with it for the time between the two inputs arriving (in whole ticks), which differs a little.
   * So it moves the player again from where that input started, for exactly `prevMs`, and then
   * with the new input for the time that is left. Client and server then agree on where the
   * player is. `inputMs` carries the difference with the server's own time from input to input,
   * so the client's time can never run more than MAX_INPUT_TIME_DIFFERENCE_MS ahead of the
   * server's: nobody can walk faster.
   */
  setInput(id: string, input: MoveInput, seq = 0, prevMs?: number): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    const { up, down, left, right } = input;
    const newInput = { up, down, left, right };
    const serverMs = ball.inputMs;
    let carried = 0;
    if (prevMs !== undefined && ball.inputStart && ball.frozenMs === undefined) {
      const lowest = Math.max(0, serverMs - MAX_INPUT_TIME_DIFFERENCE_MS);
      const highest = Math.max(0, serverMs + MAX_INPUT_TIME_DIFFERENCE_MS);
      const clientMs = Math.min(highest, Math.max(lowest, prevMs));
      ball.x = ball.inputStart.x;
      ball.y = ball.inputStart.y;
      this.movePlayerFor(ball, clientMs);
      // The new input started at the client `clientMs` after the previous one; the rest of the time
      // that passed is for the new input (negative: the server still has to wait that long).
      carried = serverMs - clientMs;
    }
    ball.input = newInput;
    ball.inputSeq = seq;
    ball.inputMs = carried;
    ball.inputStart = { x: ball.x, y: ball.y };
    if (carried > 0) this.movePlayerFor(ball, carried);
  }

  /** Moves a player with its current input for `ms`, against the NPCs, altars and terrain of now. */
  private movePlayerFor(ball: Ball, ms: number): void {
    const npcs = [...this.balls.values()].filter((b) => b.isNpc);
    movePlayer(ball, ms, [...npcs, ...this.altars], this.map, this.speedFactor(ball, npcs));
  }

  /** How fast a player moves now, as a factor of MOVE_SPEED: slows from NPCs and snow, debug fast; 0 while frozen. */
  private speedFactor(player: Ball, npcs: readonly Ball[]): number {
    if (player.frozenMs !== undefined) return 0;
    return playerSpeedFactor(player.id, npcs) * floorSpeedFactor(player, this.map) * (player.debugFast ? DEBUG_FAST_FACTOR : 1);
  }

  /**
   * Switches the active element (elemental spell) of a player, but only to a spell that is
   * available: unlocked at its altar, or any while near the Wizard.
   */
  setElement(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (!ball || !this.availableSpells(ball).includes(element)) return;
    ball.element = element;
    updatePlayerStats(ball); // attack follows the active element
  }

  /**
   * Debug: moves the active element of a player one level up or down, by setting its XP
   * to the start of that level. Stays within level 1 to MAX_LEVEL.
   */
  changeLevel(id: string, change: 1 | -1): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    const level = levelForXp(ball.elementXp[ball.element]) + change;
    if (level < 1 || level > MAX_LEVEL) return;
    ball.elementXp[ball.element] = xpForLevel(level);
    updatePlayerStats(ball);
  }

  /** Debug: heals a player to max health. */
  heal(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.health = ball.maxHealth;
  }

  /** Debug: switches walking DEBUG_FAST_FACTOR times faster on or off for a player. */
  toggleFast(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.debugFast = !ball.debugFast;
  }

  /**
   * Deals damage. At 0 health the ball dies and is removed from the world;
   * a dead NPC respawns after NPC_RESPAWN_MS.
   */
  damage(id: string, amount: number): void {
    const ball = this.balls.get(id);
    if (!ball || amount <= 0) return;
    ball.health = Math.max(0, ball.health - amount);
    ball.msSinceDamage = 0;
    if (ball.health === 0) {
      // A dead character keeps its progress, but starts on the player spawn with full health.
      const progress = this.progress(id);
      if (progress) this.playerDeaths.push({ name: ball.name, progress: { ...progress, mapId: STARTER_MAP, position: null, health: null } });
      this.balls.delete(id);
      this.deaths.push(id);
      const spawn = this.npcSpawns.get(id);
      if (spawn) {
        this.npcSpawns.delete(id);
        this.respawns.push({ ...spawn, atMs: this.timeMs + NPC_RESPAWN_MS });
      }
    }
  }

  /** Server time: the sum of all ticks so far (ms). */
  get time(): number {
    return this.timeMs;
  }

  /** Fire bullets fired and bullets that hit since the previous call. */
  takeBulletEvents(): { shots: BulletShot[]; hits: BulletHit[] } {
    return this.fireSpitters.takeEvents();
  }

  /** Returns the players that died since the previous call, with their progress to save. */
  takePlayerDeaths(): PlayerDeath[] {
    const deaths = this.playerDeaths;
    this.playerDeaths = [];
    return deaths;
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
    // Frozen balls (hit by a Yeti) cannot move or attack this tick.
    const frozen = thaw(all, dtMs);
    // Players cannot move through NPCs, altars or blocking terrain.
    // NPCs with a slow (e.g. Ents) slow down the player they have aggro on; snow slows too.
    for (const p of players) {
      // The time counts for the current input even when the player cannot move. While it is
      // negative (see setInput), the player does not move with this input yet.
      const before = p.inputMs;
      p.inputMs += dtMs;
      const moveMs = Math.max(0, p.inputMs) - Math.max(0, before);
      if (frozen.has(p.id)) {
        p.inputStart = null; // the time frozen cannot be moved again
        continue;
      }
      movePlayer(p, moveMs, [...npcs, ...this.altars], this.map, playerSpeedFactor(p.id, npcs) * floorSpeedFactor(p, this.map) * (p.debugFast ? DEBUG_FAST_FACTOR : 1));
    }
    // NPCs chase players in range and return home when they get too far away;
    // crow nests call their crows on players that come near.
    // A Mammoth that gets aggro by itself calls the Mammoths around it.
    const started = npcs.filter((npc) => npc.brain && updateNpcTarget(npc, npc.brain, players));
    callHerd(started, npcs);
    callCrows(this.nests, npcs, players);
    for (const npc of npcs) if (npc.brain) moveNpc(npc, npc.brain, dtMs, players, [...all, ...this.altars], this.map);
    // Players touching an altar unlock its elemental spell.
    this.unlockAtAltars(players);
    // All damage of this tick (combat, the floor, burning, poison and fire bullets) is applied at the same time.
    const damage = addDamage(fight(all, dtMs, frozen), floorDamage(players, this.map, dtMs));
    addDamage(damage, burnDamage(all, dtMs));
    addDamage(damage, poisonDamage(all, dtMs));
    addDamage(damage, this.fireSpitters.tick(this.timeMs, this.timeMs + dtMs, players));
    this.timeMs += dtMs;
    for (const [id, amount] of damage) this.damage(id, amount);
    // Dead NPCs whose time has come are back from the end of this tick.
    this.respawnNpcs();
    // XP from combat can raise levels, and so max health and attack.
    for (const b of this.balls.values()) updatePlayerStats(b);
    // Walking players (holding a movement key) do not heal, but the regeneration delay keeps counting.
    for (const b of this.balls.values()) regenerate(b, dtMs, !isWalking(b));
  }

  snapshot(): BallState[] {
    const npcs = [...this.balls.values()].filter((b) => b.isNpc);
    return [...this.balls.values()].map((full) => {
      const { input: _input, msSinceDamage: _ms, brain: _brain, burn: _burn, poison: _poison, frozenMs: _frozen, unlockedSpells: _unlocked, debugFast: _fast, inputStart: _start, ...ball } = full;
      const levels = elementLevels(ball.elementXp);
      return {
        ...ball,
        availableSpells: this.availableSpells(full),
        elementXp: { ...ball.elementXp },
        elementLevels: levels,
        totalLevel: totalLevel(levels),
        frozen: _frozen !== undefined,
        speedFactor: full.isNpc ? 1 : this.speedFactor(full, npcs),
        inputMs: Math.max(0, full.inputMs),
      };
    });
  }
}
