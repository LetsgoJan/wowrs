import { holdKeys } from "./testKeys";
import { describe, it, expect } from "vitest";
import {
  ALTAR_RADIUS,
  BALL_RADIUS,
  WORK_OBJECTS,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  MOVE_SPEED,
  ACCELERATION_MS,
  MAX_LATE_STEPS,
  MOVE_STEP_MS,
  stepPlayer,
  NO_INPUT,
  NPC_RESPAWN_MS,
  NPC_TYPES,
  REGEN_DELAY_MS,
  TICK_MS,
  perElement,
  regenPerSecond,
  tileCenter,
  xpForLevel,
  type Element,
} from "@wowrs/shared";
import { mapFromRows, openMap } from "./testBalls";
import { World, type Random } from "./world";

/** Random that returns the given values in turn. */
function fixedRandom(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

/** Most tests use an open 200 x 200 tile map (2000 x 2000 units) with the player spawn in the middle. */
const TEST_MAP = openMap(200);
const WORLD_SIZE = 2000;
const CENTER = tileCenter(100);

/** Full health of a new player, and how much it regenerates per second. */
const FULL = DEFAULT_PLAYER_STATS.maxHealth;
const REGEN = regenPerSecond(DEFAULT_PLAYER_STATS);

function testWorld(random?: Random, map = TEST_MAP) {
  return new World(random, map);
}

/** World with one player "a" on the player spawn in the center. */
function worldWithPlayerInCenter() {
  const world = testWorld(fixedRandom(0));
  world.addPlayer("a", "Alice");
  return world;
}

/** The velocity of a ball (units per second). */
function vel(world: World, id = "a") {
  const p = world.snapshot().find((p) => p.id === id)!;
  return { vx: p.vx, vy: p.vy };
}

function pos(world: World, id = "a") {
  const p = world.snapshot().find((p) => p.id === id)!;
  return { x: p.x, y: p.y };
}

/** Unlocks an elemental spell and switches to it. */
function chooseSpell(world: World, id: string, element: Element) {
  world.unlockSpell(id, element);
  world.setElement(id, element);
}

function hp(world: World, id = "a") {
  return world.snapshot().find((p) => p.id === id)!.health;
}

describe("World: start", () => {
  it("adds a player with a random element, in the center", () => {
    const world = testWorld(fixedRandom(3 / 7));
    expect(world.addPlayer("a", " Alice ")).toEqual({ ok: true, name: "Alice" });
    const [p] = world.snapshot();
    expect(p).toMatchObject({ id: "a", name: "Alice", element: ELEMENTS[3], isNpc: false });
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("gives players a valid element", () => {
    const world = testWorld();
    for (let i = 0; i < 100; i++) world.addPlayer(`p${i}`, `player${i}`);
    for (const p of world.snapshot()) expect(ELEMENTS).toContain(p.element);
  });

  it("rejects NPC names as player names", () => {
    const world = testWorld();
    world.spawnNpcs();
    expect(world.addPlayer("a", "goblin")).toEqual({ ok: false, error: "forbidden" });
  });

  it("rejects invalid and duplicate names", () => {
    const world = testWorld();
    expect(world.addPlayer("a", "")).toEqual({ ok: false, error: "empty" });
    expect(world.addPlayer("a", "Alice").ok).toBe(true);
    expect(world.addPlayer("b", "Alice")).toEqual({ ok: false, error: "taken" });
    expect(world.hasBall("b")).toBe(false);
  });

  it("frees a name when the player leaves", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice");
    world.removePlayer("a");
    expect(world.snapshot()).toEqual([]);
    expect(world.addPlayer("b", "Alice").ok).toBe(true);
  });
});

describe("World: movement", () => {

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
    holdKeys(world, "a", { ...NO_INPUT, ...keys });
    world.tick(1000); // long enough to reach the top speed
    expect(vel(world).vx).toBeCloseTo(dx * MOVE_SPEED);
    expect(vel(world).vy).toBeCloseTo(dy * MOVE_SPEED);
    expect(Math.sign(pos(world).x - CENTER)).toBe(dx);
    expect(Math.sign(pos(world).y - CENTER)).toBe(dy);
  });

  it("moves diagonally as fast as straight", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { ...NO_INPUT, up: true, right: true });
    world.tick(1000);
    const { vx, vy } = vel(world);
    expect(Math.hypot(vx, vy)).toBeCloseTo(MOVE_SPEED);
    expect(vx).toBeCloseTo(-vy);
  });

  it("opposite keys cancel each other out", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { up: true, down: true, left: true, right: true });
    world.tick(1000);
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("stops at the edge of the world", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { ...NO_INPUT, up: true, left: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: BALL_RADIUS, y: BALL_RADIUS });

    holdKeys(world, "a", { ...NO_INPUT, down: true, right: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("speeds up while a key is held, and glides to a stop in ACCELERATION_MS after releasing it", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    world.tick(ACCELERATION_MS / 2);
    expect(vel(world).vx).toBeCloseTo(MOVE_SPEED / 2);
    world.tick(ACCELERATION_MS);
    expect(vel(world).vx).toBeCloseTo(MOVE_SPEED);
    holdKeys(world, "a", NO_INPUT);
    const x = pos(world).x;
    world.tick(ACCELERATION_MS / 2);
    expect(pos(world).x).toBeGreaterThan(x); // still gliding
    world.tick(ACCELERATION_MS / 2);
    expect(vel(world).vx).toBeCloseTo(0);
    const stopped = pos(world).x;
    world.tick(1000);
    expect(pos(world).x).toBe(stopped);
  });

  it("ignores input for an unknown player", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "x", { ...NO_INPUT, right: true });
    world.setElement("x", "ice");
    world.tick(50);
    expect(world.snapshot()).toHaveLength(1);
  });
});

describe("World: switching element", () => {
  it("switches the element", () => {
    const world = worldWithPlayerInCenter();
    chooseSpell(world, "a", "steam");
    expect(world.snapshot()[0].element).toBe("steam");
  });
});

describe("World: health", () => {
  it("starts with full health by default: 65 + 5 x total level 7 = 100", () => {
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
    expect(hp(world)).toBe(FULL - 20);
  });

  it("dies at 0 health and is removed from the world", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", FULL - 10); // 10 health left
    expect(world.takeDeaths()).toEqual([]);
    world.damage("a", 20);
    expect(world.hasBall("a")).toBe(false);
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
    world.damage("a", FULL);
    expect(world.addPlayer("b", "Alice").ok).toBe(true);
  });

  it("only regenerates after 3 seconds without damage", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    for (let i = 0; i < REGEN_DELAY_MS / 50; i++) world.tick(50);
    expect(hp(world)).toBe(FULL - 50);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN); // 5% of max health per second
  });

  it("regenerates gradually, also across the end of the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    world.tick(2900);
    world.tick(200); // 100 ms of this is after the delay
    expect(hp(world)).toBeCloseTo(FULL - 50 + 0.1 * REGEN);
  });

  it("regeneration depends on max health", () => {
    const world = testWorld();
    // Fire level 14 + 6 other elements at level 1 = total level 20, so 65 + 100 = 165 max health.
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, elementXp: { ...perElement(0), fire: xpForLevel(14) } } });
    world.damage("a", 100);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(165 - 100 + 0.05 * 165);
  });

  it("regeneration depends on the regen percentage", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, regenPercent: 10 } });
    world.damage("a", 50);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + 0.1 * FULL); // 10% of max health
  });

  it("new damage restarts the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 20);
    world.tick(2500);
    world.damage("a", 20);
    world.tick(2500);
    expect(hp(world)).toBe(FULL - 40);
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
    expect(world.snapshot()[0]).toMatchObject({ ...DEFAULT_PLAYER_STATS, health: FULL, totalLevel: 7 });
    expect(world.snapshot()[0].elementLevels).toEqual(perElement(1));
  });

  const npcOfType = (name: string) => {
    const world = testWorld();
    world.spawnNpcAt(NPC_TYPES.find((t) => t.name === name)!, 100, 100);
    return world.snapshot().find((p) => p.isNpc)!;
  };

  it("gives NPCs the radius of their type and players BALL_RADIUS", () => {
    expect(npcOfType("Mosquito").radius).toBe(4);
    expect(npcOfType("Giant").radius).toBe(26);
    const world = testWorld();
    world.addPlayer("a", "Alice");
    expect(world.snapshot()[0].radius).toBe(BALL_RADIUS);
  });

  it("gives Goblins their own stats and total level 7", () => {
    const goblin = npcOfType("Goblin");
    expect(goblin).toMatchObject({ maxHealth: 50, regenPercent: 5, armour: 0, attack: 5, totalLevel: 7 });
    expect(goblin.elementLevels.earth).toBe(1);
  });

  it("gives Frogs water level 8 (total level 14) and Ents nature level 14 (total level 20)", () => {
    const frog = npcOfType("Frog");
    expect(frog).toMatchObject({ element: "water", maxHealth: 100, attack: 25, armour: 0, totalLevel: 14 });
    expect(frog.elementLevels.water).toBe(8);
    const ent = npcOfType("Ent");
    expect(ent).toMatchObject({ element: "nature", maxHealth: 600, attack: 10, armour: 0, totalLevel: 20 });
    expect(ent.elementLevels.nature).toBe(14);
  });

  it("shares no stats objects between balls or with the snapshot", () => {
    const world = testWorld();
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

  /** Two Goblin spawns, a Frog spawn and an Ent spawn on dark grass. */
  const NPC_MAP = mapFromRows(["dBddd", "dddFd", "BdEdP"]);

  it("spawns one NPC on every spawn tile, in the center of the tile", () => {
    const world = testWorld(undefined, NPC_MAP);
    world.spawnNpcs();
    const spawned = npcs(world).map((n) => ({ name: n.name, x: n.x, y: n.y }));
    expect(spawned).toHaveLength(4);
    expect(spawned).toEqual(
      expect.arrayContaining([
        { name: "Goblin", x: tileCenter(1), y: tileCenter(0) },
        { name: "Goblin", x: tileCenter(0), y: tileCenter(2) },
        { name: "Frog", x: tileCenter(3), y: tileCenter(1) },
        { name: "Ent", x: tileCenter(2), y: tileCenter(2) },
      ]),
    );
    expect(new Set(npcs(world).map((g) => g.id)).size).toBe(4);
  });

  it("gives every NPC the health and element of its type", () => {
    const world = testWorld(undefined, NPC_MAP);
    world.spawnNpcs();
    for (const n of npcs(world)) {
      const type = NPC_TYPES.find((t) => t.name === n.name)!;
      expect(n).toMatchObject({ isNpc: true, element: type.element, health: type.stats.maxHealth });
    }
  });

  it("spawns no NPCs on a map without spawn tiles", () => {
    const world = testWorld();
    world.spawnNpcs();
    expect(npcs(world)).toEqual([]);
  });

  it("spawns the NPCs of the real map", () => {
    const world = new World();
    world.spawnNpcs();
    const count = (name: string) => npcs(world).filter((n) => n.name === name).length;
    expect([count("Goblin"), count("Frog"), count("Ent")]).toEqual([21, 4, 11]);
    expect([count("Crow"), count("Wolf"), count("Gollum"), count("Lava Gollum"), count("Baby Giant"), count("Giant")]).toEqual([
      42, 5, 6, 8, 1, 1,
    ]);
    expect([count("Crab"), count("Turtle"), count("Sea Lion"), count("Water Spirit"), count("Shark")]).toEqual([13, 10, 7, 8, 20]);
    expect([count("Mosquito"), count("Leech"), count("Swamp Toad"), count("Bog Troll"), count("Hydra")]).toEqual([64, 20, 14, 4, 1]);
  });

  it("NPCs do not move on their own", () => {
    const world = testWorld(undefined, NPC_MAP);
    world.spawnNpcs();
    const before = npcs(world);
    world.tick(1000);
    expect(npcs(world)).toEqual(before);
  });
});

describe("World: NPC respawn", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;
  const npcs = (world: World) => world.snapshot().filter((b) => b.isNpc);

  it("brings a dead NPC back after NPC_RESPAWN_MS, as a new NPC on its spawn position with full health", () => {
    const world = testWorld();
    const id = world.spawnNpcAt(GOBLIN, 500, 600);
    world.damage(id, GOBLIN.stats.maxHealth);
    expect(world.takeDeaths()).toEqual([id]);

    world.tick(NPC_RESPAWN_MS - TICK_MS);
    expect(npcs(world)).toEqual([]);

    world.tick(TICK_MS);
    const [back] = npcs(world);
    expect(back).toMatchObject({ name: "Goblin", x: 500, y: 600, health: GOBLIN.stats.maxHealth });
    expect(back.id).not.toBe(id);
  });

  it("respawns on the spawn position, not where the NPC died", () => {
    const world = worldWithPlayerInCenter();
    const spawnX = CENTER + 80; // within the Goblin's aggro range of the player
    const id = world.spawnNpcAt(GOBLIN, spawnX, CENTER);
    world.tick(200); // the Goblin runs towards the player
    expect(pos(world, id).x).toBeLessThan(spawnX);

    world.damage(id, GOBLIN.stats.maxHealth);
    world.removePlayer("a"); // so the new Goblin stays at home
    world.tick(NPC_RESPAWN_MS);
    expect(npcs(world).map((n) => ({ x: n.x, y: n.y }))).toEqual([{ x: spawnX, y: CENTER }]);
  });

  it("respawns NPCs that die again", () => {
    const world = testWorld();
    world.damage(world.spawnNpcAt(GOBLIN, 500, 500), GOBLIN.stats.maxHealth);
    world.tick(NPC_RESPAWN_MS);
    world.damage(npcs(world)[0].id, GOBLIN.stats.maxHealth);
    world.tick(NPC_RESPAWN_MS);
    expect(npcs(world)).toHaveLength(1);
  });

  it("does not bring back dead players", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", FULL);
    world.tick(NPC_RESPAWN_MS * 2);
    expect(world.snapshot()).toEqual([]);
  });
});

/**
 * Combat and XP tests use an earth player against earth Goblins: the only pairing
 * without an elemental damage bonus in either direction.
 */
const EARTH_RANDOM = fixedRandom(2.5 / 7); // ELEMENTS[2] = earth

function worldWithEarthPlayer() {
  const world = testWorld(EARTH_RANDOM);
  world.addPlayer("a", "Alice");
  return world;
}

describe("World: combat", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;
  const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin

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
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 20; i++) world.tick(50);
    const goblin = ball(world, npc)!;
    expect(pos(world).x).toBeCloseTo(goblin.x - TOUCH);
    expect(pos(world).y).toBeCloseTo(CENTER);
  });

  it("NPCs are not pushed by players", () => {
    const { world, npc } = playerAndGoblin(0);
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    world.tick(500);
    expect(ball(world, npc)).toMatchObject({ x: CENTER + TOUCH, y: CENTER });
  });

  it("slides around an off-center NPC", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER - 70, CENTER + 3);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    for (let i = 0; i < 40; i++) world.tick(50);
    const goblin = ball(world, npc)!;
    expect(pos(world).x).toBeLessThan(goblin.x - TOUCH); // got past it
    expect(pos(world).y).toBeLessThan(CENTER); // pushed up around it
  });

  it("slides along a touching NPC when moving diagonally into it", () => {
    const { world, npc } = playerAndGoblin(0);
    holdKeys(world, "a", { ...NO_INPUT, right: true, down: true });
    world.tick(100);
    const goblin = ball(world, npc)!;
    expect(pos(world).y).toBeGreaterThan(CENTER);
    expect(Math.hypot(pos(world).x - goblin.x, pos(world).y - goblin.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
  });

  it("can always move away from an NPC", () => {
    const { world } = playerAndGoblin(0);
    holdKeys(world, "a", { ...NO_INPUT, up: true });
    world.tick(500);
    expect(pos(world).x).toBe(CENTER);
    expect(pos(world).y).toBeLessThan(CENTER - 20);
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
    expect(hp(world)).toBeCloseTo(FULL - GOBLIN.stats.attack); // Goblin attack 5
    expect(ball(world, npc)!.health).toBeCloseTo(50 - DEFAULT_PLAYER_STATS.attack); // player attack 10
  });

  it("damage is gradual over ticks", () => {
    const { world, npc } = playerAndGoblin(0);
    for (let i = 0; i < 10; i++) world.tick(50);
    expect(hp(world)).toBeCloseTo(FULL - 2.5);
    expect(ball(world, npc)!.health).toBeCloseTo(45);
  });

  it("splits attack equally among several opponents", () => {
    const world = worldWithEarthPlayer();
    const right = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    const left = world.spawnNpcAt(GOBLIN, CENTER - TOUCH, CENTER);
    world.tick(1000);
    expect(ball(world, right)!.health).toBeCloseTo(45); // 10 attack / 2 = 5 each
    expect(ball(world, left)!.health).toBeCloseTo(45);
    expect(hp(world)).toBeCloseTo(FULL - 10); // 5 from each Goblin
  });

  it("an NPC fighting two players splits its attack between them", () => {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    world.addPlayer("b", "Bob");
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER); // both players are in the center
    world.tick(1000);
    expect(hp(world, "a")).toBeCloseTo(FULL - 2.5);
    expect(hp(world, "b")).toBeCloseTo(FULL - 2.5);
  });

  it("the fight ends when the player gets away (players are faster than Goblins)", () => {
    const { world, npc } = playerAndGoblin(0);
    world.tick(1000);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    // The Goblin keeps up while the player speeds up; at full speed the player gets away.
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(world.snapshot().some((p) => p.inCombat)).toBe(false);
    const healthAfter = ball(world, npc)!.health;
    for (let i = 0; i < 20; i++) world.tick(50); // the Goblin follows, but cannot catch up
    expect(ball(world, npc)!.health).toBeGreaterThanOrEqual(healthAfter); // no damage (it may heal)
    expect(world.snapshot().some((p) => p.inCombat)).toBe(false);
  });

  it("the fight continues while standing still against the NPC", () => {
    const { world, npc } = playerAndGoblin(30);
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 10; i++) world.tick(50);
    holdKeys(world, "a", NO_INPUT);
    for (let i = 0; i < 20; i++) world.tick(50);
    expect(ball(world, npc)!.inCombat).toBe(true);
  });

  it("an NPC dies and is removed; the player is no longer in combat", () => {
    const { world, npc } = playerAndGoblin(0);
    for (let i = 0; i < 5 * 20; i++) world.tick(50); // 50 health / 10 dps = 5 s
    expect(world.hasBall(npc)).toBe(false);
    expect(world.takeDeaths()).toEqual([npc]);
    world.tick(50);
    expect(ball(world, "a")!.inCombat).toBe(false);
  });

  it("a player can die in combat", () => {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    world.damage("a", DEFAULT_PLAYER_STATS.maxHealth - 5);
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    world.tick(1000); // Goblin deals 5 damage
    expect(world.takeDeaths()).toEqual(["a"]);
  });

  it("nobody regenerates while fighting", () => {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    world.spawnNpcAt({ ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1000, attack: 0 } }, CENTER + TOUCH, CENTER);
    world.damage("a", 30);
    for (let i = 0; i < 100; i++) world.tick(50); // 5 s, past the regen delay
    // A Goblin with 0 attack deals no damage, so regen is not blocked: this checks the baseline.
    expect(hp(world)).toBeGreaterThan(FULL - 30);

    const fighting = playerAndGoblin(0);
    fighting.world.damage("a", 30);
    for (let i = 0; i < 100; i++) fighting.world.tick(50);
    expect(hp(fighting.world)).toBeCloseTo(FULL - 30 - 5 * 5); // only combat damage, no regen
  });
});

describe("World: experience", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;
  const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin

  function ball(world: World, id: string) {
    return world.snapshot().find((p) => p.id === id)!;
  }

  /** Earth player "a" touching a Goblin. */
  function fight() {
    const world = testWorld(EARTH_RANDOM);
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
    chooseSpell(world, "a", "steam"); // steam has no bonus against earth either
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
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    // Earth level 21: attack 9 + 21 = 30.
    world.addPlayer("b", "Bob", { stats: { ...DEFAULT_PLAYER_STATS, elementXp: { ...perElement(0), earth: xpForLevel(21) } } });
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    world.tick(5000); // 200 damage incoming, Goblin has 50
    expect(ball(world, "a").elementXp.earth).toBeCloseTo(12.5);
    expect(ball(world, "b").elementXp.earth - xpForLevel(21)).toBeCloseTo(37.5);
  });

  it("NPCs do not gain XP", () => {
    const { world, npc } = fight();
    world.tick(1000); // Goblin deals 5
    expect(hp(world)).toBeCloseTo(FULL - 5);
    expect(ball(world, npc).elementXp).toEqual(perElement(0));
  });

  it("levels up when enough XP is gained", () => {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    const tough = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1000, attack: 0 } };
    world.spawnNpcAt(tough, CENTER + TOUCH, CENTER);
    for (let i = 0; i < 9; i++) world.tick(1000); // 90 XP, level 2 starts at 83
    const a = ball(world, "a");
    expect(a.elementXp.earth).toBeGreaterThanOrEqual(xpForLevel(2));
    expect(a.elementLevels.earth).toBe(2);
    expect(a.totalLevel).toBe(8);
  });

  /** Earth player "a" without regeneration, 30 health below max, touching a tough Goblin with 0 attack. */
  function levelingFight() {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, regenPercent: 0 } });
    world.damage("a", 30);
    const tough = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1000, attack: 0 } };
    world.spawnNpcAt(tough, CENTER + TOUCH, CENTER);
    return world;
  }

  it("a level up raises max health (5 per total level) and current health by the same amount", () => {
    const world = levelingFight();
    expect(ball(world, "a")).toMatchObject({ health: FULL - 30, maxHealth: FULL });
    for (let i = 0; i < 9; i++) world.tick(1000); // earth level 2, total level 8
    expect(ball(world, "a")).toMatchObject({ health: FULL - 25, maxHealth: FULL + 5 });
  });

  it("a level up of the active element raises attack (9 + its level)", () => {
    const world = levelingFight();
    expect(ball(world, "a").attack).toBe(10);
    for (let i = 0; i < 9; i++) world.tick(1000); // earth level 2
    expect(ball(world, "a").attack).toBe(11);
  });

  it("attack follows the level of the active element when switching", () => {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, elementXp: { ...perElement(0), ice: xpForLevel(14) } } });
    expect(ball(world, "a").attack).toBe(10); // earth level 1
    chooseSpell(world, "a", "ice");
    expect(ball(world, "a").attack).toBe(23);
    chooseSpell(world, "a", "earth");
    expect(ball(world, "a").attack).toBe(10);
  });

  it("starts players with full health at 65 + 5 per total level", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, elementXp: { ...perElement(0), ice: xpForLevel(14) } } });
    expect(ball(world, "a")).toMatchObject({ health: 165, maxHealth: 165 });
  });

  it("gives no XP without combat", () => {
    const world = worldWithEarthPlayer();
    world.tick(5000);
    expect(ball(world, "a").elementXp).toEqual(perElement(0));
  });
});

describe("World: elemental damage bonus", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!; // element earth, attack 5
  const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin

  function fightAs(element: (typeof ELEMENTS)[number]) {
    const world = testWorld(fixedRandom(0));
    world.addPlayer("a", "Alice");
    chooseSpell(world, "a", element);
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
    expect(fightAs("steam").player.health).toBeCloseTo(FULL - 7.5);
    expect(fightAs("lava").player.health).toBeCloseTo(FULL - 6.25);
    expect(fightAs("fire").player.health).toBeCloseTo(FULL - 5);
  });

  it("applies the bonus per target when the attack is split", () => {
    const world = testWorld(fixedRandom(0));
    world.addPlayer("a", "Alice");
    chooseSpell(world, "a", "water");
    const earthGoblin = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    const fireGoblin = world.spawnNpcAt({ ...GOBLIN, element: "fire" }, CENTER - TOUCH, CENTER);
    world.tick(1000);
    const health = (id: string) => world.snapshot().find((p) => p.id === id)!.health;
    expect(health(earthGoblin)).toBeCloseTo(50 - 5 * 1.5); // water vs earth: +50%
    expect(health(fireGoblin)).toBeCloseTo(50 - 5); // water vs fire: no bonus
  });
});

describe("World: debug level change", () => {
  function ball(world: World) {
    return world.snapshot().find((p) => p.id === "a")!;
  }

  it("+1 sets the active element to the start of the next level", () => {
    const world = worldWithEarthPlayer();
    world.changeLevel("a", 1);
    expect(ball(world).elementXp.earth).toBe(xpForLevel(2));
    expect(ball(world)).toMatchObject({ totalLevel: 8, maxHealth: FULL + 5, health: FULL + 5, attack: 11 });
    expect(ball(world).elementXp.fire).toBe(0);
  });

  it("-1 sets the active element to the start of the previous level", () => {
    const world = worldWithEarthPlayer();
    for (let i = 0; i < 5; i++) world.changeLevel("a", 1); // earth level 6
    world.changeLevel("a", -1);
    expect(ball(world).elementXp.earth).toBe(xpForLevel(5));
    expect(ball(world)).toMatchObject({ totalLevel: 11, maxHealth: FULL + 20, attack: 14 });
  });

  it("stays within level 1 and 99", () => {
    const world = worldWithEarthPlayer();
    world.changeLevel("a", -1);
    expect(ball(world).elementXp.earth).toBe(0);
    for (let i = 0; i < 120; i++) world.changeLevel("a", 1);
    expect(ball(world).elementLevels.earth).toBe(99);
    expect(ball(world).elementXp.earth).toBe(xpForLevel(99));
  });

  it("a level down only lowers current health if it is above the new max", () => {
    const world = worldWithEarthPlayer();
    world.changeLevel("a", 1); // full health, max + 5
    world.changeLevel("a", -1);
    expect(ball(world)).toMatchObject({ health: FULL, maxHealth: FULL });

    world.changeLevel("a", 1); // full health, max + 5
    world.damage("a", 40); // 40 below the new max
    world.changeLevel("a", -1);
    expect(ball(world)).toMatchObject({ health: FULL + 5 - 40, maxHealth: FULL });
  });

  it("ignores unknown ids and NPCs", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(NPC_TYPES[0], 100, 100);
    world.changeLevel("x", 1);
    world.changeLevel(npc, 1);
    expect(world.snapshot().find((p) => p.id === npc)!.elementXp).toEqual(perElement(0));
  });
});

describe("World: NPC behaviour", () => {
  const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;
  const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin
  const npcPos = (world: World, id: string) => {
    const n = world.snapshot().find((p) => p.id === id)!;
    return { x: n.x, y: n.y };
  };

  it("an NPC stays home while no player is within 100 units", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER + 101, CENTER);
    world.tick(1000);
    expect(npcPos(world, npc)).toEqual({ x: CENTER + 101, y: CENTER });
  });

  it("an NPC runs to a player within 100 units and starts fighting", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER + 100, CENTER);
    world.tick(100); // 15 units at 150 per second
    expect(npcPos(world, npc).x).toBeCloseTo(CENTER + 85);
    world.tick(1000);
    expect(npcPos(world, npc).x).toBeCloseTo(CENTER + TOUCH);
    world.tick(50);
    expect(world.snapshot().every((p) => p.inCombat)).toBe(true);
  });

  it("an NPC returns home when the player gets more than 300 units away", () => {
    const world = worldWithEarthPlayer();
    // The player is already at full speed when it passes the Goblin (within its aggro range).
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(ACCELERATION_MS);
    const home = { x: world.snapshot().find((b) => b.id === "a")!.x + 90, y: CENTER };
    const npc = world.spawnNpcAt(GOBLIN, home.x, home.y);
    // The player (200/s) outruns the Goblin (150/s): the gap grows 50 per second.
    for (let i = 0; i < 20 * 5; i++) world.tick(50);
    holdKeys(world, "a", NO_INPUT);
    for (let i = 0; i < 20 * 10; i++) world.tick(50);
    expect(npcPos(world, npc)).toEqual(home);
  });

  it("NPCs block each other", () => {
    const world = worldWithEarthPlayer();
    const a = world.spawnNpcAt(GOBLIN, CENTER + 60, CENTER);
    const b = world.spawnNpcAt(GOBLIN, CENTER + 90, CENTER);
    for (let i = 0; i < 40; i++) world.tick(50);
    const pa = npcPos(world, a);
    const pb = npcPos(world, b);
    expect(Math.hypot(pa.x - pb.x, pa.y - pb.y)).toBeGreaterThanOrEqual(2 * GOBLIN.radius - 1e-9);
  });

  it("NPC types can have their own speed", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt({ ...GOBLIN, speed: 50 }, CENTER + 100, CENTER);
    world.tick(1000);
    expect(npcPos(world, npc).x).toBeCloseTo(CENTER + 50);
  });

  it("a dead player is no longer chased", () => {
    const world = worldWithEarthPlayer();
    const home = { x: CENTER + 60, y: CENTER };
    const npc = world.spawnNpcAt(GOBLIN, home.x, home.y);
    world.tick(1000);
    world.damage("a", 1000);
    world.tick(2000);
    expect(npcPos(world, npc)).toEqual(home);
  });
});

describe("World: no regeneration while walking", () => {
  it("a walking player does not regenerate", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50); // 50 below max
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 80; i++) world.tick(50); // 4 s (800 units, not yet at the edge)
    expect(hp(world)).toBe(FULL - 50);
  });

  it("walking does not restart the delay: standing still heals right away", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 80; i++) world.tick(50); // 4 s, past the 3 s delay
    holdKeys(world, "a", NO_INPUT);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN);
  });

  it("standing still still waits for the rest of the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 40; i++) world.tick(50); // 2 s walking
    holdKeys(world, "a", NO_INPUT);
    world.tick(1000); // 3 s since damage: nothing yet
    expect(hp(world)).toBe(FULL - 50);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN);
  });

  it("holding a movement key counts as walking, also against a wall or with opposite keys", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    holdKeys(world, "a", { ...NO_INPUT, up: true, left: true });
    for (let i = 0; i < 20 * 20; i++) world.tick(50); // reaches the corner of the world after ~7 s
    expect(hp(world)).toBe(FULL - 50);
    holdKeys(world, "a", { ...NO_INPUT, left: true, right: true });
    world.tick(1000);
    expect(hp(world)).toBe(FULL - 50);
    holdKeys(world, "a", NO_INPUT);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN);
  });
});

describe("World: Ent slow", () => {
  const ENT = NPC_TYPES.find((t) => t.name === "Ent")!;

  it("Ents get aggro from 200 units, Goblins only from 100", () => {
    const world = worldWithPlayerInCenter();
    const ent = world.spawnNpcAt(ENT, CENTER + 200, CENTER);
    const goblin = world.spawnNpcAt(NPC_TYPES[0], CENTER - 150, CENTER);
    world.tick(100);
    const x = (id: string) => world.snapshot().find((p) => p.id === id)!.x;
    expect(x(ent)).toBeLessThan(CENTER + 200); // running to the player
    expect(x(goblin)).toBe(CENTER - 150); // still at home
  });

  it("a player an Ent has aggro on moves 25% slower", () => {
    const world = worldWithPlayerInCenter();
    world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.tick(50); // the Ent gets aggro
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(1000);
    expect(vel(world).vx).toBeCloseTo(-MOVE_SPEED * 0.75);
  });

  it("two Ents multiply their slows", () => {
    const world = worldWithPlayerInCenter();
    world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.spawnNpcAt(ENT, CENTER, CENTER + 60);
    world.tick(50);
    holdKeys(world, "a", { ...NO_INPUT, up: true });
    world.tick(1000);
    expect(vel(world).vy).toBeCloseTo(-MOVE_SPEED * 0.75 * 0.75);
  });

  it("the slow ends when the Ent no longer has aggro (here: it died)", () => {
    const world = worldWithPlayerInCenter();
    const ent = world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.tick(50);
    world.damage(ent, 10_000);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(1000);
    expect(vel(world).vx).toBeCloseTo(-MOVE_SPEED);
  });
});

describe("World: Frost Wraith slow", () => {
  const WRAITH = NPC_TYPES.find((t) => t.name === "Frost Wraith")!;

  it("a player a Frost Wraith has aggro on (from 200 units) moves 40% slower", () => {
    const world = worldWithPlayerInCenter();
    world.spawnNpcAt(WRAITH, CENTER + 190, CENTER);
    world.tick(50); // the Frost Wraith gets aggro
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(400); // long enough to reach the lower top speed
    expect(vel(world).vx).toBeCloseTo(-MOVE_SPEED * 0.6);
  });
});

describe("World: Yeti freeze", () => {
  const YETI = NPC_TYPES.find((t) => t.name === "Yeti")!;

  it("a player hit by a Yeti cannot move or attack for 1 second", () => {
    const world = worldWithPlayerInCenter();
    chooseSpell(world, "a", "ice"); // ice vs ice: no bonus, so the player survives the 80 damage
    const yeti = world.spawnNpcAt(YETI, CENTER + 2 * BALL_RADIUS, CENTER); // touching: hit right away
    world.tick(50);
    const yetiHealth = hp(world, yeti);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    const frozen = () => world.snapshot().find((b) => b.id === "a")!.frozen;
    expect(frozen()).toBe(true);
    // Frozen for the next second: no movement and no damage to the Yeti.
    for (let i = 0; i < 20; i++) world.tick(50);
    expect(frozen()).toBe(false);
    expect(pos(world).x).toBe(CENTER);
    expect(hp(world, yeti)).toBe(yetiHealth);
    expect(vel(world).vx).toBe(0);
    // Then it can walk again, speeding up from standing still.
    world.tick(50);
    expect(pos(world).x).toBeLessThan(CENTER);
    expect(vel(world).vx).toBeLessThan(0);
    expect(vel(world).vx).toBeGreaterThan(-MOVE_SPEED / 4);
  });
});

describe("World: the Giant", () => {
  it("never chases a player, however close", () => {
    const giant = NPC_TYPES.find((t) => t.name === "Giant")!;
    const world = worldWithPlayerInCenter();
    const id = world.spawnNpcAt(giant, CENTER + 40, CENTER);
    world.tick(1000);
    expect(pos(world, id)).toEqual({ x: CENTER + 40, y: CENTER });
  });
});

describe("World: altars", () => {
  // 60 x 21 tiles of ground: the player spawn at tile (10, 10), a nature altar at (30, 10).
  const rows = Array.from({ length: 21 }, (_, y) =>
    Array.from({ length: 60 }, (_, x) => (y === 10 && x === 10 ? "P" : y === 10 && x === 30 ? "A" : "g")).join(""),
  );
  const map = mapFromRows(rows);
  const altarX = tileCenter(30);

  it("blocks players: they stop against the round stone", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 40; i++) world.tick(50);
    expect(pos(world).x).toBeCloseTo(altarX - ALTAR_RADIUS - BALL_RADIUS);
    expect(pos(world).y).toBeCloseTo(tileCenter(10));
  });

  it("lets players slide around it", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true, down: true });
    for (let i = 0; i < 4; i++) world.tick(50); // a little below the middle line
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(pos(world).x).toBeGreaterThan(altarX + ALTAR_RADIUS);
  });

  it("blocks NPCs", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    // A Goblin on the other side of the altar, chasing the player through it.
    const goblin = NPC_TYPES.find((t) => t.name === "Goblin")!;
    const npc = world.spawnNpcAt({ ...goblin, aggroRange: 1000, leashRange: 2000 }, altarX + 40, tileCenter(10));
    for (let i = 0; i < 20; i++) {
      world.tick(50);
      const n = world.snapshot().find((b) => b.id === npc);
      if (!n) break;
      expect(Math.hypot(n.x - altarX, n.y - tileCenter(10))).toBeGreaterThanOrEqual(ALTAR_RADIUS + goblin.radius - 1e-6);
    }
  });
});

describe("World: elemental spells", () => {
  // 60 x 21 tiles of ground: the player spawn at tile (10, 10), a nature altar at (30, 10) and
  // the wizard spawn at (10, 6), 40 units above the player spawn.
  const rows = Array.from({ length: 21 }, (_, y) =>
    Array.from({ length: 60 }, (_, x) =>
      y === 10 && x === 10 ? "P" : y === 10 && x === 30 ? "A" : y === 6 && x === 10 ? "x" : "g",
    ).join(""),
  );
  const map = mapFromRows(rows);
  const spells = (world: World, id = "a") => world.snapshot().find((b) => b.id === id)!.availableSpells;
  const element = (world: World, id = "a") => world.snapshot().find((b) => b.id === id)!.element;
  const other = (world: World) => ELEMENTS.find((e) => e !== element(world))!;

  it("are all locked for a new player, who cannot switch to them, but keeps a random element", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    expect(spells(world)).toEqual([]);
    const start = element(world);
    world.setElement("a", other(world));
    expect(element(world)).toBe(start);
  });

  it("are unlocked one by one by touching their altar, for good", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 40; i++) world.tick(50); // against the altar
    expect(spells(world)).toEqual(["nature"]);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    for (let i = 0; i < 20; i++) world.tick(50); // away from it again
    expect(spells(world)).toEqual(["nature"]);
    world.setElement("a", "nature");
    expect(element(world)).toBe("nature");
  });

  it("are all available near the Wizard, and only then", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    const wizardId = world.spawnWizards()[0];
    const wizard = world.snapshot().find((b) => b.id === wizardId)!;
    expect(wizard).toMatchObject({ name: "Wizard", isNpc: true, friendly: true, availableSpells: [] });
    expect(wizard.x).toBe(tileCenter(10));
    expect(wizard.y).toBe(tileCenter(6));
    // The player spawns within WIZARD_RANGE of the Wizard.
    expect(spells(world)).toEqual([...ELEMENTS]);
    const target = other(world);
    world.setElement("a", target);
    expect(element(world)).toBe(target);
    // Walking away locks them again; the active element stays.
    holdKeys(world, "a", { ...NO_INPUT, down: true });
    for (let i = 0; i < 10; i++) world.tick(50);
    expect(spells(world)).toEqual([]);
    expect(element(world)).toBe(target);
    world.setElement("a", ELEMENTS.find((e) => e !== target)!);
    expect(element(world)).toBe(target);
  });

  it("the Wizard cannot be fought and does not move", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    const wizardId = world.spawnWizards()[0];
    holdKeys(world, "a", { ...NO_INPUT, up: true }); // walk into the Wizard
    for (let i = 0; i < 20; i++) world.tick(50);
    const [player, wizard] = [world.snapshot().find((b) => b.id === "a")!, world.snapshot().find((b) => b.id === wizardId)!];
    expect(player.inCombat).toBe(false);
    expect(wizard.inCombat).toBe(false);
    expect(player.health).toBe(player.maxHealth);
    expect(wizard.y).toBe(tileCenter(6));
    expect(player.y).toBeCloseTo(wizard.y + 2 * BALL_RADIUS); // blocked by it
  });
});

describe("World: movement steps", () => {
  const ENT = NPC_TYPES.find((t) => t.name === "Ent")!;
  const YETI = NPC_TYPES.find((t) => t.name === "Yeti")!;
  const RIGHT = { ...NO_INPUT, right: true };
  const me = (world: World) => world.snapshot().find((b) => b.id === "a")!;
  const perTick = Math.round(TICK_MS / MOVE_STEP_MS);

  /** Sends steps from..to (inclusive) with `keys`. */
  function send(world: World, from: number, to: number, keys = RIGHT): void {
    for (let seq = from; seq <= to; seq++) world.setInput("a", keys, seq);
  }

  it("runs the steps that arrived, one per MOVE_STEP_MS, and reports the last one with the velocity", () => {
    const world = worldWithPlayerInCenter();
    expect(me(world)).toMatchObject({ inputSeq: 0, vx: 0, vy: 0 });
    send(world, 1, perTick);
    world.tick(TICK_MS);
    const ball = { x: CENTER, y: CENTER, radius: BALL_RADIUS, vx: 0, vy: 0 };
    for (let i = 0; i < perTick; i++) stepPlayer(ball, RIGHT, [], world.map);
    expect(me(world)).toMatchObject({ inputSeq: perTick, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy });
  });

  it("does not move when no steps arrive", () => {
    const world = worldWithPlayerInCenter();
    send(world, 1, perTick);
    world.tick(TICK_MS);
    const x = me(world).x;
    world.tick(1000);
    expect(me(world).x).toBe(x);
  });

  it("runs late steps, but never more than MAX_LATE_STEPS beyond the time that passed", () => {
    const world = worldWithPlayerInCenter();
    world.tick(10_000); // a long time without steps
    send(world, 1, 100);
    world.tick(TICK_MS);
    expect(me(world).inputSeq).toBeLessThanOrEqual(100);
    // The rest that did not fit was dropped: only MAX_LATE_STEPS + one tick of steps ran.
    const ran = me(world).inputSeq - (100 - (MAX_LATE_STEPS + perTick));
    expect(ran).toBe(MAX_LATE_STEPS + perTick);
    // Sending faster than time passes does not make the player faster.
    const before = me(world).x;
    for (let t = 0; t < 20; t++) {
      send(world, 101 + t * 2 * perTick, 100 + (t + 1) * 2 * perTick); // twice as many steps as allowed
      world.tick(TICK_MS);
    }
    expect(me(world).x - before).toBeLessThanOrEqual((MOVE_SPEED * (20 * TICK_MS + MAX_LATE_STEPS * MOVE_STEP_MS)) / 1000 + 1e-6);
  });

  it("ignores steps that arrive twice or out of order", () => {
    const world = worldWithPlayerInCenter();
    send(world, 1, 2);
    world.setInput("a", RIGHT, 2);
    world.setInput("a", RIGHT, 1);
    world.tick(TICK_MS);
    expect(me(world).inputSeq).toBe(2);
  });

  /** A world where the player is frozen by a Yeti (and survives its hit). */
  function frozenWorld(): World {
    const world = worldWithPlayerInCenter();
    chooseSpell(world, "a", "ice");
    world.spawnNpcAt(YETI, CENTER + 2 * BALL_RADIUS, CENTER); // touching: hit right away
    world.tick(50);
    return world;
  }

  it("runs steps while frozen without moving, with the velocity 0", () => {
    const world = frozenWorld();
    send(world, 1, perTick, { ...NO_INPUT, left: true });
    world.tick(TICK_MS);
    expect(me(world)).toMatchObject({ x: CENTER, vx: 0, inputSeq: perTick, frozen: true });
  });

  it("stands still after a teleport", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", RIGHT);
    world.tick(500);
    const ball = world.takePlayer("a")!;
    expect(ball.vx).toBeGreaterThan(0);
    world.putPlayerOnSpawn(ball);
    expect(me(world)).toMatchObject({ vx: 0, vy: 0 });
  });

  it("reports the speed factor: 1 normally, lower with slows, 0 while frozen", () => {
    const world = worldWithPlayerInCenter();
    expect(me(world).speedFactor).toBe(1);
    world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.tick(50); // the Ent gets aggro
    expect(me(world).speedFactor).toBeCloseTo(0.75);
    expect(me(frozenWorld()).speedFactor).toBe(0);
  });
});

describe("World: work objects", () => {
  // The player spawn at tile (10, 10), a choppable tree at (30, 10) and an ice spot at (20, 10).
  const rows = Array.from({ length: 21 }, (_, y) =>
    Array.from({ length: 60 }, (_, x) => (y === 10 && x === 10 ? "P" : y === 10 && x === 30 ? "%" : y === 10 && x === 20 ? "@" : "g")).join(""),
  );
  const map = mapFromRows(rows);

  it("a choppable tree blocks players like an altar; an ice spot does not", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(pos(world).x).toBeCloseTo(tileCenter(30) - WORK_OBJECTS.choppableTree.radius - BALL_RADIUS);
  });

  it("every work object is a work spot of its job", () => {
    const world = testWorld(undefined, map);
    expect(world.jobs.spots().map((s) => s.job).sort()).toEqual(["iceSawing", "woodcutting"]);
  });
});
