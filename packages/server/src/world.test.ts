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
  perElement,
  xpForLevel,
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
  it("gives players the default stats, every element at level 1 and total level 7", () => {
    const world = worldWithPlayerInCenter();
    expect(world.snapshot()[0]).toMatchObject({ ...DEFAULT_PLAYER_STATS, health: 100, totalLevel: 7 });
    expect(world.snapshot()[0].elementLevels).toEqual(perElement(1));
  });

  it("gives Goblins their own stats and total level 7", () => {
    const world = new World();
    world.spawnNpcs();
    const goblin = world.snapshot().find((p) => p.isNpc)!;
    expect(goblin).toMatchObject({ maxHealth: 50, regenPercent: 5, armour: 0, attack: 5, totalLevel: 7 });
    expect(goblin.elementLevels.earth).toBe(1);
  });

  it("shares no stats objects between balls or with the snapshot", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    world.addPlayer("b", "Bob");
    const [a] = world.snapshot();
    a.elementXp.fire = 5000;
    expect(world.snapshot()[0].elementXp.fire).toBe(0);
    expect(world.snapshot()[1].elementXp.fire).toBe(0);
    expect(DEFAULT_PLAYER_STATS.elementXp.fire).toBe(0);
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

/**
 * Combat and XP tests use an earth player against earth Goblins: the only pairing
 * without an elemental damage bonus in either direction.
 */
const EARTH_RANDOM = fixedRandom(2.5 / 7); // ELEMENTS[2] = earth

function worldWithEarthPlayer() {
  const world = new World(EARTH_RANDOM);
  world.addPlayer("a", "Alice");
  return world;
}

describe("World: combat", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;
  const TOUCH = 2 * BALL_RADIUS;

  function ball(world: World, id: string) {
    return world.snapshot().find((p) => p.id === id);
  }

  /** Player "a" in the center with a Goblin `gap` units to the right of touching distance. */
  function playerAndGoblin(gap: number) {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER + TOUCH + gap, CENTER);
    return { world, npc };
  }

  it("a player cannot move through an NPC and stops against it", () => {
    const { world, npc } = playerAndGoblin(30);
    world.setInput("a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 20; i++) world.tick(50);
    const goblin = ball(world, npc)!;
    expect(pos(world).x).toBeCloseTo(goblin.x - TOUCH);
    expect(pos(world).y).toBeCloseTo(CENTER);
  });

  it("NPCs are not pushed by players", () => {
    const { world, npc } = playerAndGoblin(0);
    world.setInput("a", { ...NO_INPUT, right: true });
    world.tick(500);
    expect(ball(world, npc)).toMatchObject({ x: CENTER + TOUCH, y: CENTER });
  });

  it("stops on contact and does not slide around an off-center NPC", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER - 70, CENTER + 3);
    world.setInput("a", { ...NO_INPUT, left: true });
    for (let i = 0; i < 40; i++) world.tick(50);
    const goblin = ball(world, npc)!;
    expect(Math.hypot(pos(world).x - goblin.x, pos(world).y - goblin.y)).toBeCloseTo(TOUCH);
    expect(pos(world).y).toBe(CENTER);
    expect(ball(world, "a")!.inCombat).toBe(true);
  });

  it("stays put when pushing diagonally into a touching NPC", () => {
    const { world } = playerAndGoblin(0);
    world.setInput("a", { ...NO_INPUT, right: true, down: true });
    world.tick(500);
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("can always move away from an NPC", () => {
    const { world } = playerAndGoblin(0);
    world.setInput("a", { ...NO_INPUT, up: true });
    world.tick(100);
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER - 20 });
  });

  it("touching balls are in combat, others are not", () => {
    const { world, npc } = playerAndGoblin(0);
    world.spawnNpcAt(GOBLIN, 100, 100);
    world.tick(50);
    const states = world.snapshot();
    expect(states.filter((p) => p.inCombat).map((p) => p.id).sort()).toEqual(["a", npc].sort());
  });

  it("both lose health at the speed of the other's attack (10 attack = 10 dps)", () => {
    const { world, npc } = playerAndGoblin(0);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(100 - GOBLIN.stats.attack); // Goblin attack 5
    expect(ball(world, npc)!.health).toBeCloseTo(50 - DEFAULT_PLAYER_STATS.attack); // player attack 10
  });

  it("damage is gradual over ticks", () => {
    const { world, npc } = playerAndGoblin(0);
    for (let i = 0; i < 10; i++) world.tick(50);
    expect(hp(world)).toBeCloseTo(97.5);
    expect(ball(world, npc)!.health).toBeCloseTo(45);
  });

  it("splits attack equally among several opponents", () => {
    const world = worldWithEarthPlayer();
    const right = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    const left = world.spawnNpcAt(GOBLIN, CENTER - TOUCH, CENTER);
    world.tick(1000);
    expect(ball(world, right)!.health).toBeCloseTo(45); // 10 attack / 2 = 5 each
    expect(ball(world, left)!.health).toBeCloseTo(45);
    expect(hp(world)).toBeCloseTo(90); // 5 from each Goblin
  });

  it("an NPC fighting two players splits its attack between them", () => {
    const world = new World(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    world.addPlayer("b", "Bob");
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER); // both players are in the center
    world.tick(1000);
    expect(hp(world, "a")).toBeCloseTo(97.5);
    expect(hp(world, "b")).toBeCloseTo(97.5);
  });

  it("the fight ends when the player moves away", () => {
    const { world, npc } = playerAndGoblin(0);
    world.tick(1000);
    world.setInput("a", { ...NO_INPUT, left: true });
    world.tick(50);
    const healthAfter = ball(world, npc)!.health;
    world.setInput("a", NO_INPUT);
    world.tick(1000);
    expect(ball(world, npc)!.health).toBeCloseTo(healthAfter);
    expect(world.snapshot().some((p) => p.inCombat)).toBe(false);
  });

  it("the fight continues while standing still against the NPC", () => {
    const { world, npc } = playerAndGoblin(30);
    world.setInput("a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 10; i++) world.tick(50);
    world.setInput("a", NO_INPUT);
    for (let i = 0; i < 20; i++) world.tick(50);
    expect(ball(world, npc)!.inCombat).toBe(true);
  });

  it("an NPC dies and is removed; the player is no longer in combat", () => {
    const { world, npc } = playerAndGoblin(0);
    for (let i = 0; i < 5 * 20; i++) world.tick(50); // 50 health / 10 dps = 5 s
    expect(world.hasPlayer(npc)).toBe(false);
    expect(world.takeDeaths()).toEqual([npc]);
    world.tick(50);
    expect(ball(world, "a")!.inCombat).toBe(false);
  });

  it("a player can die in combat", () => {
    const world = new World(EARTH_RANDOM);
    world.addPlayer("a", "Alice", { ...DEFAULT_PLAYER_STATS, maxHealth: 5, attack: 0 });
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    world.tick(1000); // Goblin deals 5 damage
    expect(world.takeDeaths()).toEqual(["a"]);
  });

  it("nobody regenerates while fighting", () => {
    const world = new World(EARTH_RANDOM);
    world.addPlayer("a", "Alice", { ...DEFAULT_PLAYER_STATS, attack: 0 });
    const npc = world.spawnNpcAt({ ...GOBLIN, stats: { ...GOBLIN.stats, attack: 0 } }, CENTER + TOUCH, CENTER);
    world.damage("a", 50);
    world.damage(npc, 20);
    for (let i = 0; i < 100; i++) world.tick(50); // 5 s, past the regen delay
    // 0 attack deals no damage, so regen is not blocked: this checks the baseline.
    expect(hp(world)).toBeGreaterThan(50);

    const fighting = playerAndGoblin(0);
    fighting.world.damage("a", 50);
    for (let i = 0; i < 100; i++) fighting.world.tick(50);
    expect(hp(fighting.world)).toBeCloseTo(50 - 5 * 5); // only combat damage, no regen
  });
});

describe("World: experience", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;
  const TOUCH = 2 * BALL_RADIUS;

  function ball(world: World, id: string) {
    return world.snapshot().find((p) => p.id === id)!;
  }

  /** Player "a" (element index 0 = fire) touching a Goblin. */
  function fight() {
    const world = new World(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    const npc = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    return { world, npc };
  }

  it("gives 1 XP per point of damage dealt to the active element", () => {
    const { world } = fight();
    world.tick(1000); // 10 damage
    const a = ball(world, "a");
    expect(a.element).toBe("earth");
    expect(a.elementXp.earth).toBeCloseTo(10);
    expect(a.elementXp.water).toBe(0);
  });

  it("gives XP to whichever element is active at the time", () => {
    const { world } = fight();
    world.tick(1000);
    world.setElement("a", "steam"); // steam has no bonus against earth either
    world.tick(1000);
    const a = ball(world, "a");
    expect(a.elementXp.earth).toBeCloseTo(10);
    expect(a.elementXp.steam).toBeCloseTo(10);
  });

  it("only counts damage actually dealt, not overkill", () => {
    const { world, npc } = fight();
    for (let i = 0; i < 98; i++) world.tick(50); // 4.9 s: Goblin at 1 health
    world.tick(1000); // 10 damage would be dealt, only 1 health left
    expect(world.takeDeaths()).toEqual([npc]);
    expect(ball(world, "a").elementXp.earth).toBeCloseTo(50); // Goblin had 50 health
  });

  it("splits overkill XP proportionally between attackers", () => {
    const world = new World(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    world.addPlayer("b", "Bob", { ...DEFAULT_PLAYER_STATS, attack: 30 });
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    world.tick(5000); // 200 damage incoming, Goblin has 50
    expect(ball(world, "a").elementXp.earth).toBeCloseTo(12.5);
    expect(ball(world, "b").elementXp.earth).toBeCloseTo(37.5);
  });

  it("NPCs do not gain XP", () => {
    const { world, npc } = fight();
    world.tick(1000); // Goblin deals 5
    expect(hp(world)).toBeCloseTo(95);
    expect(ball(world, npc).elementXp).toEqual(perElement(0));
  });

  it("levels up when enough XP is gained", () => {
    const world = new World(EARTH_RANDOM);
    world.addPlayer("a", "Alice", { ...DEFAULT_PLAYER_STATS, attack: 100 });
    const tough = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1000, attack: 0 } };
    world.spawnNpcAt(tough, CENTER + TOUCH, CENTER);
    world.tick(1000); // 100 XP
    const a = ball(world, "a");
    expect(a.elementXp.earth).toBeGreaterThanOrEqual(xpForLevel(2));
    expect(a.elementLevels.earth).toBe(2);
    expect(a.totalLevel).toBe(8);
  });

  it("gives no XP without combat", () => {
    const world = worldWithEarthPlayer();
    world.tick(5000);
    expect(ball(world, "a").elementXp).toEqual(perElement(0));
  });
});

describe("World: elemental damage bonus", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!; // element earth, attack 5
  const TOUCH = 2 * BALL_RADIUS;

  function fightAs(element: (typeof ELEMENTS)[number]) {
    const world = new World(fixedRandom(0));
    world.addPlayer("a", "Alice");
    world.setElement("a", element);
    const npc = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    world.tick(1000);
    const states = world.snapshot();
    return {
      player: states.find((p) => p.id === "a")!,
      goblin: states.find((p) => p.id === npc)!,
    };
  }

  it("+50% damage: water vs earth", () => {
    const { goblin, player } = fightAs("water");
    expect(goblin.health).toBeCloseTo(50 - 15);
    expect(player.elementXp.water).toBeCloseTo(15); // XP follows the damage actually dealt
  });

  it("+25% damage: fire vs earth", () => {
    expect(fightAs("fire").goblin.health).toBeCloseTo(50 - 12.5);
  });

  it("no bonus: steam vs earth", () => {
    expect(fightAs("steam").goblin.health).toBeCloseTo(50 - 10);
  });

  it("applies to NPCs too: earth vs steam is +50%, earth vs lava is +25%", () => {
    expect(fightAs("steam").player.health).toBeCloseTo(100 - 7.5);
    expect(fightAs("lava").player.health).toBeCloseTo(100 - 6.25);
    expect(fightAs("fire").player.health).toBeCloseTo(100 - 5);
  });

  it("applies the bonus per target when the attack is split", () => {
    const world = new World(fixedRandom(0));
    world.addPlayer("a", "Alice");
    world.setElement("a", "water");
    const earthGoblin = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    const fireGoblin = world.spawnNpcAt({ ...GOBLIN, element: "fire" }, CENTER - TOUCH, CENTER);
    world.tick(1000);
    const health = (id: string) => world.snapshot().find((p) => p.id === id)!.health;
    expect(health(earthGoblin)).toBeCloseTo(50 - 5 * 1.5); // water vs earth: +50%
    expect(health(fireGoblin)).toBeCloseTo(50 - 5); // water vs fire: no bonus
  });
});
