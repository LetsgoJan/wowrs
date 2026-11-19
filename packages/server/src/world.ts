import {
  BALL_RADIUS,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  NPC_SPAWN_MIN_DISTANCE_FROM_CENTER,
  NPC_TYPES,
  WORLD_SIZE,
  elementLevels,
  totalLevel,
  validateName,
  type BallState,
  type Element,
  type MoveInput,
  type NameResult,
  type NpcType,
  type Stats,
} from "@wowrs/shared";
import { createBall, type Ball } from "./ball";
import { fight } from "./combat";
import { move } from "./movement";
import { regenerate } from "./regeneration";

/** Returns a number in [0, 1). Injectable so tests are deterministic. */
export type Random = () => number;

const MIN_POS = BALL_RADIUS;
const MAX_POS = WORLD_SIZE - BALL_RADIUS;
const CENTER = WORLD_SIZE / 2;

/**
 * All balls in the game. Owns adding, removing and spawning; the rules per
 * tick live in movement.ts, combat.ts and regeneration.ts.
 */
export class World {
  private balls = new Map<string, Ball>();
  private deaths: string[] = [];
  private nextNpcId = 1;
  private random: Random;

  constructor(random: Random = Math.random) {
    this.random = random;
  }

  /** Adds a player with a random element, in the center of the world. */
  addPlayer(id: string, rawName: string, stats: Stats = DEFAULT_PLAYER_STATS): NameResult {
    const playerNames = [...this.balls.values()].filter((p) => !p.isNpc).map((p) => p.name);
    const result = validateName(rawName, playerNames);
    if (!result.ok) return result;

    const element = ELEMENTS[Math.floor(this.random() * ELEMENTS.length)];
    this.balls.set(id, createBall(id, result.name, CENTER, CENTER, element, false, stats));
    return result;
  }

  /** Spawns all NPCs from NPC_TYPES at random positions, not close to the center. */
  spawnNpcs(types: readonly NpcType[] = NPC_TYPES): void {
    for (const type of types) {
      for (let i = 0; i < type.spawnCount; i++) this.spawnNpc(type);
    }
  }

  private spawnNpc(type: NpcType): void {
    let x: number;
    let y: number;
    do {
      x = MIN_POS + this.random() * (MAX_POS - MIN_POS);
      y = MIN_POS + this.random() * (MAX_POS - MIN_POS);
    } while (Math.hypot(x - CENTER, y - CENTER) <= NPC_SPAWN_MIN_DISTANCE_FROM_CENTER);
    this.spawnNpcAt(type, x, y);
  }

  /** Spawns one NPC at the given position and returns its id. */
  spawnNpcAt(type: NpcType, x: number, y: number): string {
    const id = `npc-${this.nextNpcId++}`;
    this.balls.set(id, createBall(id, type.name, x, y, type.element, true, type.stats));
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
    if (ball) ball.element = element;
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

  /** Returns the ids of balls that died since the previous call. */
  takeDeaths(): string[] {
    const deaths = this.deaths;
    this.deaths = [];
    return deaths;
  }

  /** Advances the world by `dtMs` milliseconds: movement, combat and regeneration. */
  tick(dtMs: number): void {
    const all = [...this.balls.values()];
    // Only players move, and they cannot move through NPCs.
    const npcs = all.filter((b) => b.isNpc);
    for (const b of all) {
      if (!b.isNpc) move(b, dtMs, npcs);
    }
    // All damage of this tick is applied at the same time.
    for (const [id, amount] of fight(all, dtMs)) this.damage(id, amount);
    for (const b of this.balls.values()) regenerate(b, dtMs);
  }

  snapshot(): BallState[] {
    return [...this.balls.values()].map(({ input: _input, msSinceDamage: _ms, ...ball }) => ({
      ...ball,
      elementXp: { ...ball.elementXp },
      elementLevels: elementLevels(ball.elementXp),
      totalLevel: totalLevel(elementLevels(ball.elementXp)),
    }));
  }
}
