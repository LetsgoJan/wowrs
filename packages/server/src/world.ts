import {
  BALL_RADIUS,
  COMBAT_CONTACT_TOLERANCE,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  MOVE_SPEED,
  NO_INPUT,
  NPC_SPAWN_MIN_DISTANCE_FROM_CENTER,
  NPC_TYPES,
  REGEN_DELAY_MS,
  WORLD_SIZE,
  cloneStats,
  elementDamageMultiplier,
  elementLevels,
  regenPerSecond,
  totalLevel,
  validateName,
  type Element,
  type MoveInput,
  type NameResult,
  type NpcType,
  type PlayerState,
  type Stats,
} from "@wowrs/shared";

/** Returns a number in [0, 1). Injectable so tests are deterministic. */
export type Random = () => number;

/** Internal state of a ball; element levels and total level are computed in the snapshot. */
interface Player extends Omit<PlayerState, "elementLevels" | "totalLevel"> {
  input: MoveInput;
  /** Time since the last damage (ms). */
  msSinceDamage: number;
}

const MIN_POS = BALL_RADIUS;
const MAX_POS = WORLD_SIZE - BALL_RADIUS;
const CENTER = WORLD_SIZE / 2;

/** New ball with full health and its own copy of the stats. */
function createBall(
  id: string,
  name: string,
  x: number,
  y: number,
  element: Element,
  isNpc: boolean,
  stats: Stats,
): Player {
  return {
    id,
    name,
    x,
    y,
    element,
    isNpc,
    ...cloneStats(stats),
    health: stats.maxHealth,
    inCombat: false,
    input: { ...NO_INPUT },
    msSinceDamage: REGEN_DELAY_MS,
  };
}

/**
 * How far a ball at offset (ox, oy) from another ball can move along the unit
 * direction (dirX, dirY) before the two touch. Infinity if they never touch on
 * this path; 0 if they already touch and the move goes (partly) towards the other.
 */
function distanceUntilContact(ox: number, oy: number, dirX: number, dirY: number): number {
  const touch = 2 * BALL_RADIUS;
  const towards = ox * dirX + oy * dirY; // < 0: moving towards the other ball
  const gap = ox * ox + oy * oy - touch * touch; // <= 0: touching or overlapping
  if (towards >= 0) return Infinity;
  if (gap <= 0) return 0;
  const discriminant = towards * towards - gap;
  if (discriminant < 0) return Infinity; // passes by without touching
  return Math.max(0, -towards - Math.sqrt(discriminant));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class World {
  private players = new Map<string, Player>();
  private deaths: string[] = [];
  private nextNpcId = 1;
  private random: Random;

  constructor(random: Random = Math.random) {
    this.random = random;
  }

  /** Adds a player with a random element, in the center of the world. */
  addPlayer(id: string, rawName: string, stats: Stats = DEFAULT_PLAYER_STATS): NameResult {
    const playerNames = [...this.players.values()].filter((p) => !p.isNpc).map((p) => p.name);
    const result = validateName(rawName, playerNames);
    if (!result.ok) return result;

    const element = ELEMENTS[Math.floor(this.random() * ELEMENTS.length)];
    this.players.set(id, createBall(id, result.name, CENTER, CENTER, element, false, stats));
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
    this.players.set(id, createBall(id, type.name, x, y, type.element, true, type.stats));
    return id;
  }

  removePlayer(id: string): void {
    this.players.delete(id);
  }

  hasPlayer(id: string): boolean {
    return this.players.has(id);
  }

  setInput(id: string, input: MoveInput): void {
    const player = this.players.get(id);
    if (!player) return;
    const { up, down, left, right } = input;
    player.input = { up, down, left, right };
  }

  setElement(id: string, element: Element): void {
    const player = this.players.get(id);
    if (player) player.element = element;
  }

  /** Deals damage. At 0 health the ball dies and is removed from the world. */
  damage(id: string, amount: number): void {
    const player = this.players.get(id);
    if (!player || amount <= 0) return;
    player.health = Math.max(0, player.health - amount);
    player.msSinceDamage = 0;
    if (player.health === 0) {
      this.players.delete(id);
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
    const npcs = [...this.players.values()].filter((p) => p.isNpc);
    for (const p of this.players.values()) {
      if (!p.isNpc) this.move(p, dtMs, npcs);
    }
    this.fight(dtMs, npcs);
    for (const p of this.players.values()) this.regenerate(p, dtMs);
  }

  private move(p: Player, dtMs: number, npcs: Player[]): void {
    const dx = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
    const dy = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
    if (dx === 0 && dy === 0) return;
    const length = Math.hypot(dx, dy); // diagonal is as fast as straight
    const dirX = dx / length;
    const dirY = dy / length;
    // Players cannot move through NPCs: stop exactly where the first NPC is touched.
    let step = (MOVE_SPEED * dtMs) / 1000;
    for (const npc of npcs) {
      step = Math.min(step, distanceUntilContact(p.x - npc.x, p.y - npc.y, dirX, dirY));
    }
    p.x = clamp(p.x + dirX * step, MIN_POS, MAX_POS);
    p.y = clamp(p.y + dirY * step, MIN_POS, MAX_POS);
  }

  /**
   * Every player and NPC that touch are fighting. Both take damage at the speed of
   * the other's attack; someone with several opponents splits their attack equally.
   * The attacker's element can add a damage bonus against the target's element.
   * All damage of this tick is applied at the same time.
   */
  private fight(dtMs: number, npcs: Player[]): void {
    const opponents = new Map<string, Player[]>();
    const addOpponent = (a: Player, b: Player) => {
      const list = opponents.get(a.id);
      if (list) list.push(b);
      else opponents.set(a.id, [b]);
    };
    for (const p of this.players.values()) {
      if (p.isNpc) continue;
      for (const npc of npcs) {
        if (Math.hypot(p.x - npc.x, p.y - npc.y) <= 2 * BALL_RADIUS + COMBAT_CONTACT_TOLERANCE) {
          addOpponent(p, npc);
          addOpponent(npc, p);
        }
      }
    }

    const hits: { attacker: Player; target: Player; amount: number }[] = [];
    const damageTaken = new Map<string, number>();
    for (const p of this.players.values()) {
      const list = opponents.get(p.id) ?? [];
      p.inCombat = list.length > 0;
      const perOpponent = (p.attack / list.length) * (dtMs / 1000);
      for (const target of list) {
        const amount = perOpponent * elementDamageMultiplier(p.element, target.element);
        hits.push({ attacker: p, target, amount });
        damageTaken.set(target.id, (damageTaken.get(target.id) ?? 0) + amount);
      }
    }

    // XP (players only): 1 per point of damage actually dealt, to the active element.
    // If more damage comes in than the target has health left, every attacker gets
    // a proportional share of the health that was really taken.
    for (const { attacker, target, amount } of hits) {
      if (attacker.isNpc) continue;
      const incoming = damageTaken.get(target.id)!;
      const dealt = amount * Math.min(1, target.health / incoming);
      attacker.elementXp[attacker.element] += dealt;
    }

    for (const [id, amount] of damageTaken) this.damage(id, amount);
  }

  private regenerate(p: Player, dtMs: number): void {
    const before = p.msSinceDamage;
    p.msSinceDamage += dtMs;
    // Only the part of this tick after the delay counts.
    const regenMs = Math.min(dtMs, p.msSinceDamage - Math.max(before, REGEN_DELAY_MS));
    if (regenMs <= 0 || p.health >= p.maxHealth) return;
    const amount = (regenPerSecond(p) * regenMs) / 1000;
    p.health = Math.min(p.maxHealth, p.health + amount);
  }

  snapshot(): PlayerState[] {
    return [...this.players.values()].map(({ input: _input, msSinceDamage: _ms, ...ball }) => ({
      ...ball,
      elementXp: { ...ball.elementXp },
      elementLevels: elementLevels(ball.elementXp),
      totalLevel: totalLevel(elementLevels(ball.elementXp)),
    }));
  }
}
