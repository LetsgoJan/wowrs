import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  MOVE_SPEED,
  NO_INPUT,
  NPC_SPAWN_MIN_DISTANCE_FROM_CENTER,
  NPC_TYPES,
  REGEN_DELAY_MS,
  WORLD_SIZE,
} from "@wowrs/shared";
import { World } from "./world";

/** Random that returns the given values in turn. */
function fixedRandom(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

const CENTER = WORLD_SIZE / 2;

/** World with one player "a" in the center (where players always spawn). */
function worldWithPlayerInCenter() {
  const world = new World(fixedRandom(0));
  world.addPlayer("a", "Alice");
  return world;
}

function pos(world: World, id = "a") {
  const p = world.snapshot().find((p) => p.id === id)!;
  return { x: p.x, y: p.y };
}

function hp(world: World, id = "a") {
  return world.snapshot().find((p) => p.id === id)!.health;
}

describe("World: start", () => {
  it("adds a player with a random element, in the center", () => {
    const world = new World(fixedRandom(3 / 7));
    expect(world.addPlayer("a", " Alice ")).toEqual({ ok: true, name: "Alice" });
    const [p] = world.snapshot();
    expect(p).toMatchObject({ id: "a", name: "Alice", element: ELEMENTS[3], isNpc: false });
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("gives players a valid element", () => {
    const world = new World();
    for (let i = 0; i < 100; i++) world.addPlayer(`p${i}`, `player${i}`);
    for (const p of world.snapshot()) expect(ELEMENTS).toContain(p.element);
  });

  it("rejects NPC names as player names", () => {
    const world = new World();
    world.spawnNpcs();
    expect(world.addPlayer("a", "goblin")).toEqual({ ok: false, error: "forbidden" });
  });

  it("rejects invalid and duplicate names", () => {
    const world = new World();
    expect(world.addPlayer("a", "")).toEqual({ ok: false, error: "empty" });
    expect(world.addPlayer("a", "Alice").ok).toBe(true);
    expect(world.addPlayer("b", "Alice")).toEqual({ ok: false, error: "taken" });
    expect(world.hasPlayer("b")).toBe(false);
  });

  it("frees a name when the player leaves", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    world.removePlayer("a");
    expect(world.snapshot()).toEqual([]);
    expect(world.addPlayer("b", "Alice").ok).toBe(true);
  });
});

describe("World: movement", () => {
  const perMs = MOVE_SPEED / 1000;

  it("stands still without input", () => {
    const world = worldWithPlayerInCenter();
    world.tick(1000);
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it.each([
    ["up (W)", { up: true }, 0, -1],
    ["down (S)", { down: true }, 0, 1],
    ["left (A)", { left: true }, -1, 0],
    ["right (D)", { right: true }, 1, 0],
  ])("moves %s", (_label, keys, dx, dy) => {
    const world = worldWithPlayerInCenter();
    world.setInput("a", { ...NO_INPUT, ...keys });
    world.tick(100);
    expect(pos(world).x).toBeCloseTo(CENTER + dx * perMs * 100);
    expect(pos(world).y).toBeCloseTo(CENTER + dy * perMs * 100);
  });

  it("moves diagonally as fast as straight", () => {
    const world = worldWithPlayerInCenter();
    world.setInput("a", { ...NO_INPUT, up: true, right: true });
    world.tick(1000);
    const { x, y } = pos(world);
    expect(Math.hypot(x - CENTER, y - CENTER)).toBeCloseTo(MOVE_SPEED);
    expect(x - CENTER).toBeCloseTo(CENTER - y);
  });

  it("opposite keys cancel each other out", () => {
    const world = worldWithPlayerInCenter();
    world.setInput("a", { up: true, down: true, left: true, right: true });
    world.tick(1000);
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("stops at the edge of the world", () => {
    const world = worldWithPlayerInCenter();
    world.setInput("a", { ...NO_INPUT, up: true, left: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: BALL_RADIUS, y: BALL_RADIUS });

    world.setInput("a", { ...NO_INPUT, down: true, right: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("keeps moving with the same input until it changes", () => {
    const world = worldWithPlayerInCenter();
    world.setInput("a", { ...NO_INPUT, right: true });
    world.tick(50);
    world.tick(50);
    world.setInput("a", NO_INPUT);
    world.tick(50);
    expect(pos(world).x).toBeCloseTo(CENTER + perMs * 100);
  });

  it("ignores input for an unknown player", () => {
    const world = worldWithPlayerInCenter();
    world.setInput("x", { ...NO_INPUT, right: true });
    world.setElement("x", "ice");
    world.tick(50);
    expect(world.snapshot()).toHaveLength(1);
  });
});

describe("World: switching element", () => {
  it("switches the element", () => {
    const world = worldWithPlayerInCenter();
    world.setElement("a", "steam");
    expect(world.snapshot()[0].element).toBe("steam");
  });
});

describe("World: health", () => {
  it("starts with full health of 100 by default", () => {
    const world = worldWithPlayerInCenter();
    expect(world.snapshot()[0]).toMatchObject({
      health: DEFAULT_PLAYER_STATS.maxHealth,
      maxHealth: DEFAULT_PLAYER_STATS.maxHealth,
    });
    expect(DEFAULT_PLAYER_STATS.maxHealth).toBe(100);
  });

  it("loses health from damage", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 20);
    expect(hp(world)).toBe(80);
  });

  it("dies at 0 health and is removed from the world", () => {
    const world = worldWithPlayerInCenter();
    for (let i = 0; i < 4; i++) world.damage("a", 20);
    expect(world.takeDeaths()).toEqual([]);
    world.damage("a", 20);
    expect(world.hasPlayer("a")).toBe(false);
    expect(world.takeDeaths()).toEqual(["a"]);
    expect(world.takeDeaths()).toEqual([]);
  });

  it("does not go below 0 when damage exceeds health", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 1000);
    expect(world.takeDeaths()).toEqual(["a"]);
  });

  it("frees the name after dying", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 100);
    expect(world.addPlayer("b", "Alice").ok).toBe(true);
  });

  it("only regenerates after 3 seconds without damage", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    for (let i = 0; i < REGEN_DELAY_MS / 50; i++) world.tick(50);
    expect(hp(world)).toBe(50);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(55); // 5% of 100 per second
  });

  it("regenerates gradually, also across the end of the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    world.tick(2900);
    world.tick(200); // 100 ms of this is after the delay
    expect(hp(world)).toBeCloseTo(50.5);
  });

  it("regeneration depends on max health", () => {
    const world = new World();
    world.addPlayer("a", "Alice", { ...DEFAULT_PLAYER_STATS, maxHealth: 200 });
    world.damage("a", 100);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(110); // 5% of 200
  });

  it("regeneration depends on the regen percentage", () => {
    const world = new World();
    world.addPlayer("a", "Alice", { ...DEFAULT_PLAYER_STATS, regenPercent: 10 });
    world.damage("a", 50);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(60); // 10% of 100
  });

  it("new damage restarts the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 20);
    world.tick(2500);
    world.damage("a", 20);
    world.tick(2500);
    expect(hp(world)).toBe(60);
  });

  it("does not regenerate above max health", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 10);
    world.tick(REGEN_DELAY_MS + 60_000);
    expect(hp(world)).toBe(DEFAULT_PLAYER_STATS.maxHealth);
  });

  it("ignores damage to an unknown player and negative damage", () => {
    const world = worldWithPlayerInCenter();
    world.damage("x", 20);
    world.damage("a", -20);
    expect(hp(world)).toBe(DEFAULT_PLAYER_STATS.maxHealth);
    expect(world.takeDeaths()).toEqual([]);
  });
});

describe("World: stats", () => {
  it("gives players the default stats and total level 7", () => {
    const world = worldWithPlayerInCenter();
    expect(world.snapshot()[0]).toMatchObject({ ...DEFAULT_PLAYER_STATS, health: 100, totalLevel: 7 });
  });

  it("gives Goblins their own stats and total level 1", () => {
    const world = new World();
    world.spawnNpcs();
    const goblin = world.snapshot().find((p) => p.isNpc)!;
    expect(goblin).toMatchObject({ maxHealth: 50, regenPercent: 5, armour: 0, attack: 5, totalLevel: 1 });
    expect(goblin.elementLevels.earth).toBe(1);
  });

  it("shares no stats objects between balls or with the snapshot", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    world.addPlayer("b", "Bob");
    const [a] = world.snapshot();
    a.elementLevels.fire = 99;
    expect(world.snapshot()[0].elementLevels.fire).toBe(1);
    expect(DEFAULT_PLAYER_STATS.elementLevels.fire).toBe(1);
  });

  it("does not include internal fields in the snapshot", () => {
    const world = worldWithPlayerInCenter();
    expect(world.snapshot()[0]).not.toHaveProperty("input");
    expect(world.snapshot()[0]).not.toHaveProperty("msSinceDamage");
  });
});

describe("World: NPCs", () => {
  const npcs = (world: World) => world.snapshot().filter((p) => p.isNpc);

  it("spawns 10 Goblins with 50 health and element earth", () => {
    const world = new World();
    world.spawnNpcs();
    const goblins = npcs(world);
    expect(goblins).toHaveLength(10);
    for (const g of goblins) {
      expect(g).toMatchObject({ name: "Goblin", isNpc: true, health: 50, maxHealth: 50, element: "earth" });
    }
    expect(new Set(goblins.map((g) => g.id)).size).toBe(10);
  });

  it("spawns NPCs inside the world and never within 200 of the center", () => {
    const world = new World();
    world.spawnNpcs([{ ...NPC_TYPES[0], spawnCount: 500 }]);
    for (const g of npcs(world)) {
      expect(Math.hypot(g.x - CENTER, g.y - CENTER)).toBeGreaterThan(NPC_SPAWN_MIN_DISTANCE_FROM_CENTER);
      expect(g.x).toBeGreaterThanOrEqual(BALL_RADIUS);
      expect(g.x).toBeLessThanOrEqual(WORLD_SIZE - BALL_RADIUS);
      expect(g.y).toBeGreaterThanOrEqual(BALL_RADIUS);
      expect(g.y).toBeLessThanOrEqual(WORLD_SIZE - BALL_RADIUS);
    }
  });

  it("retries when the position is too close to the center", () => {
    // First the exact center (rejected), then the top-left corner.
    const world = new World(fixedRandom(0.5, 0.5, 0, 0));
    world.spawnNpcs([{ ...NPC_TYPES[0], spawnCount: 1 }]);
    expect(npcs(world)[0]).toMatchObject({ x: BALL_RADIUS, y: BALL_RADIUS });
  });

  it("NPCs do not move on their own", () => {
    const world = new World();
    world.spawnNpcs();
    const before = npcs(world);
    world.tick(1000);
    expect(npcs(world)).toEqual(before);
  });
});
