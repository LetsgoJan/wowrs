import {
  BALL_RADIUS,
  ELEMENTS,
  MOVE_SPEED,
  NO_INPUT,
  WORLD_SIZE,
  validateName,
  type Element,
  type MoveInput,
  type NameResult,
  type PlayerState,
} from "@wowrs/shared";

/** Geeft een getal in [0, 1). Injecteerbaar zodat tests voorspelbaar zijn. */
export type Random = () => number;

interface Player extends PlayerState {
  input: MoveInput;
}

const MIN_POS = BALL_RADIUS;
const MAX_POS = WORLD_SIZE - BALL_RADIUS;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class World {
  private players = new Map<string, Player>();
  private random: Random;

  constructor(random: Random = Math.random) {
    this.random = random;
  }

  /** Voegt een speler toe met een willekeurig element op een willekeurige plek. */
  addPlayer(id: string, rawName: string): NameResult {
    const result = validateName(rawName, [...this.players.values()].map((p) => p.name));
    if (!result.ok) return result;

    const element = ELEMENTS[Math.floor(this.random() * ELEMENTS.length)];
    this.players.set(id, {
      id,
      name: result.name,
      x: MIN_POS + this.random() * (MAX_POS - MIN_POS),
      y: MIN_POS + this.random() * (MAX_POS - MIN_POS),
      element,
      isNpc: false,
      input: { ...NO_INPUT },
    });
    return result;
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

  /** Beweegt alle spelers `dtMs` milliseconden vooruit. */
  tick(dtMs: number): void {
    const step = (MOVE_SPEED * dtMs) / 1000;
    for (const p of this.players.values()) {
      const dx = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
      const dy = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
      if (dx === 0 && dy === 0) continue;
      const length = Math.hypot(dx, dy); // diagonaal even snel als recht
      p.x = clamp(p.x + (dx / length) * step, MIN_POS, MAX_POS);
      p.y = clamp(p.y + (dy / length) * step, MIN_POS, MAX_POS);
    }
  }

  snapshot(): PlayerState[] {
    return [...this.players.values()].map(({ id, name, x, y, element, isNpc }) => ({
      id,
      name,
      x,
      y,
      element,
      isNpc,
    }));
  }
}
