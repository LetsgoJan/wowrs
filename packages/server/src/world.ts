import {
  ALTAR_RADIUS,
  DEBUG_FAST_FACTOR,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  NPC_TYPES,
  MAX_LEVEL,
  WORLD_MAP,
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
import { movePlayer } from "./movement";
import { createNpcBrain, moveNpc, playerSpeedFactor, updateNpcTarget } from "./npcBehaviour";
import { regenerate } from "./regeneration";

/** A player is walking while holding any movement key, even when it does not move (e.g. against a wall). */
export function isWalking(ball: Ball): boolean {
  const { up, down, left, right } = ball.input;
  return up || down || left || right;
}

/** Returns a number in [0, 1). Injectable so tests are deterministic. */
export type Random = () => number;

/**
 * All balls in the game. Owns adding, removing and spawning; the rules per
 * tick live in movement.ts, combat.ts and regeneration.ts.
 */
export class World {
  private balls = new Map<string, Ball>();
  private deaths: string[] = [];
  private nextNpcId = 1;
  private random: Random;
  private map: GameMap;
  /** Centers of the crow nests. */
  private nests: { x: number; y: number }[];
  private fireSpitters: FireSpitters;
  /** The altars: round stones nothing can move through. */
  private altars: { x: number; y: number; radius: number }[];
  /** Server time: the sum of all ticks (ms). */
  private timeMs = 0;

  constructor(random: Random = Math.random, map: GameMap = WORLD_MAP) {
    this.random = random;
    this.map = map;
    this.nests = map.markers
      .filter((m) => m.type === "crowNest")
      .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY) }));
    const spitters = map.markers
      .filter((m) => m.type === "fireSpitter")
      .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY) }));
    this.fireSpitters = new FireSpitters(spitters, random);
    this.altars = map.markers
      .filter((m) => m.type.endsWith("Altar"))
      .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY), radius: ALTAR_RADIUS }));
  }

  /**
   * Adds a player with a random element, on the player spawn of the map, with full health.
   * Max health and attack follow from the levels (see updatePlayerStats).
   */
  addPlayer(id: string, rawName: string, stats: PlayerBaseStats = DEFAULT_PLAYER_STATS): NameResult {
    const playerNames = [...this.balls.values()].filter((p) => !p.isNpc).map((p) => p.name);
    const result = validateName(rawName, playerNames);
    if (!result.ok) return result;

    const element = ELEMENTS[Math.floor(this.random() * ELEMENTS.length)];
    const spawn = playerSpawnPoint(this.map);
    const ball = createBall(id, result.name, spawn.x, spawn.y, element, false, { ...DEFAULT_PLAYER_STATS, ...stats });
    updatePlayerStats(ball);
    ball.health = ball.maxHealth;
    this.balls.set(id, ball);
    return result;
  }

  /** Spawns one NPC of every type on each of its spawn tiles, in the center of the tile. */
  spawnNpcs(types: readonly NpcType[] = NPC_TYPES): void {
    for (const type of types) {
      for (const m of this.map.markers) {
        if (m.type === type.spawnMarker) this.spawnNpcAt(type, tileCenter(m.tileX), tileCenter(m.tileY));
      }
    }
  }

  /** Spawns one NPC at the given position and returns its id. */
  spawnNpcAt(type: NpcType, x: number, y: number): string {
    const id = `npc-${this.nextNpcId++}`;
    const npc = createBall(id, type.name, x, y, type.element, true, type.stats, type.radius);
    npc.brain = createNpcBrain(type, x, y, this.map);
    this.balls.set(id, npc);
    return id;
  }

  removePlayer(id: string): void {
    this.balls.delete(id);
  }

  hasBall(id: string): boolean {
    return this.balls.has(id);
  }

  setInput(id: string, input: MoveInput): void {
    const ball = this.balls.get(id);
    if (!ball) return;
    const { up, down, left, right } = input;
    ball.input = { up, down, left, right };
  }

  setElement(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (!ball) return;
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

  /** Deals damage. At 0 health the ball dies and is removed from the world. */
  damage(id: string, amount: number): void {
    const ball = this.balls.get(id);
    if (!ball || amount <= 0) return;
    ball.health = Math.max(0, ball.health - amount);
    ball.msSinceDamage = 0;
    if (ball.health === 0) {
      this.balls.delete(id);
      this.deaths.push(id);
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
      if (frozen.has(p.id)) continue;
      movePlayer(p, dtMs, [...npcs, ...this.altars], this.map, playerSpeedFactor(p.id, npcs) * floorSpeedFactor(p, this.map) * (p.debugFast ? DEBUG_FAST_FACTOR : 1));
    }
    // NPCs chase players in range and return home when they get too far away;
    // crow nests call their crows on players that come near.
    // A Mammoth that gets aggro by itself calls the Mammoths around it.
    const started = npcs.filter((npc) => npc.brain && updateNpcTarget(npc, npc.brain, players));
    callHerd(started, npcs);
    callCrows(this.nests, npcs, players);
    for (const npc of npcs) if (npc.brain) moveNpc(npc, npc.brain, dtMs, players, [...all, ...this.altars], this.map);
    // All damage of this tick (combat, the floor, burning, poison and fire bullets) is applied at the same time.
    const damage = addDamage(fight(all, dtMs, frozen), floorDamage(players, this.map, dtMs));
    addDamage(damage, burnDamage(all, dtMs));
    addDamage(damage, poisonDamage(all, dtMs));
    addDamage(damage, this.fireSpitters.tick(this.timeMs, this.timeMs + dtMs, players));
    this.timeMs += dtMs;
    for (const [id, amount] of damage) this.damage(id, amount);
    // XP from combat can raise levels, and so max health and attack.
    for (const b of this.balls.values()) updatePlayerStats(b);
    // Walking players (holding a movement key) do not heal, but the regeneration delay keeps counting.
    for (const b of this.balls.values()) regenerate(b, dtMs, !isWalking(b));
  }

  snapshot(): BallState[] {
    return [...this.balls.values()].map(({ input: _input, msSinceDamage: _ms, brain: _brain, burn: _burn, poison: _poison, frozenMs: _frozen, ...ball }) => {
      const levels = elementLevels(ball.elementXp);
      return {
        ...ball,
        elementXp: { ...ball.elementXp },
        elementLevels: levels,
        totalLevel: totalLevel(levels),
        frozen: _frozen !== undefined,
      };
    });
  }
}
