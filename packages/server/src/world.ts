import {
  BALL_RADIUS,
  DEFAULT_MAX_HEALTH,
  ELEMENTS,
  MOVE_SPEED,
  NO_INPUT,
  NPC_SPAWN_MIN_DISTANCE_FROM_CENTER,
  NPC_TYPES,
  REGEN_DELAY_MS,
  REGEN_FRACTION_PER_SECOND,
  WORLD_SIZE,
  validateName,
  type Element,
  type MoveInput,
  type NameResult,
  type NpcType,
  type PlayerState,
} from "@wowrs/shared";

/** Geeft een getal in [0, 1). Injecteerbaar zodat tests voorspelbaar zijn. */
export type Random = () => number;

interface Player extends PlayerState {
  input: MoveInput;
  /** Tijd sinds de laatste schade (ms). */
  msSinceDamage: number;
}

const MIN_POS = BALL_RADIUS;
const MAX_POS = WORLD_SIZE - BALL_RADIUS;
const CENTER = WORLD_SIZE / 2;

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

  /** Voegt een speler toe met een willekeurig element, in het midden van de wereld. */
  addPlayer(id: string, rawName: string): NameResult {
    const playerNames = [...this.players.values()].filter((p) => !p.isNpc).map((p) => p.name);
    const result = validateName(rawName, playerNames);
    if (!result.ok) return result;

    const element = ELEMENTS[Math.floor(this.random() * ELEMENTS.length)];
    this.players.set(id, {
      id,
      name: result.name,
      x: CENTER,
      y: CENTER,
      element,
      isNpc: false,
      health: DEFAULT_MAX_HEALTH,
      maxHealth: DEFAULT_MAX_HEALTH,
      input: { ...NO_INPUT },
      msSinceDamage: REGEN_DELAY_MS,
    });
    return result;
  }

  /** Spawnt alle NPC's uit NPC_TYPES op willekeurige plekken, niet vlak bij het midden. */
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

    const id = `npc-${this.nextNpcId++}`;
    this.players.set(id, {
      id,
      name: type.name,
      x,
      y,
      element: type.element,
      isNpc: true,
      health: type.maxHealth,
      maxHealth: type.maxHealth,
      input: { ...NO_INPUT },
      msSinceDamage: REGEN_DELAY_MS,
    });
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

  /** Doet schade. Bij health 0 gaat de speler dood en verdwijnt hij uit de wereld. */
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

  /** Geeft de ids van spelers die sinds de vorige aanroep zijn doodgegaan. */
  takeDeaths(): string[] {
    const deaths = this.deaths;
    this.deaths = [];
    return deaths;
  }

  /** Zet de wereld `dtMs` milliseconden vooruit: beweging en regeneratie. */
  tick(dtMs: number): void {
    for (const p of this.players.values()) {
      this.move(p, dtMs);
      this.regenerate(p, dtMs);
    }
  }

  private move(p: Player, dtMs: number): void {
    const dx = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
    const dy = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
    if (dx === 0 && dy === 0) return;
    const step = (MOVE_SPEED * dtMs) / 1000;
    const length = Math.hypot(dx, dy); // diagonaal even snel als recht
    p.x = clamp(p.x + (dx / length) * step, MIN_POS, MAX_POS);
    p.y = clamp(p.y + (dy / length) * step, MIN_POS, MAX_POS);
  }

  private regenerate(p: Player, dtMs: number): void {
    const before = p.msSinceDamage;
    p.msSinceDamage += dtMs;
    // Alleen het deel van deze tick ná de wachttijd telt mee.
    const regenMs = Math.min(dtMs, p.msSinceDamage - Math.max(before, REGEN_DELAY_MS));
    if (regenMs <= 0 || p.health >= p.maxHealth) return;
    const amount = (p.maxHealth * REGEN_FRACTION_PER_SECOND * regenMs) / 1000;
    p.health = Math.min(p.maxHealth, p.health + amount);
  }

  snapshot(): PlayerState[] {
    return [...this.players.values()].map(({ id, name, x, y, element, isNpc, health, maxHealth }) => ({
      id,
      name,
      x,
      y,
      element,
      isNpc,
      health,
      maxHealth,
    }));
  }

  /** Alleen voor tests: zet de maximale health van een speler. */
  setMaxHealthForTest(id: string, maxHealth: number): void {
    const player = this.players.get(id);
    if (player) player.maxHealth = player.health = maxHealth;
  }
}
