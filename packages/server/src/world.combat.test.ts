import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  NO_INPUT,
  perElement,
  xpForLevel,
} from "@prymoris/shared";
import { holdKeys } from "./testKeys";
import { EARTH_RANDOM, worldWithEarthPlayer, fixedRandom, CENTER, FULL, attack, walking, testWorld, pos, chooseSpell, hp, withoutRepeatXp } from "./testWorld";
import { GOBLIN } from "./testBalls";
import { World } from "./world";

describe("World: combat", () => {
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

  it("both lose health by the other's swings (10 attack = 10 damage a second)", () => {
    const { world, npc } = playerAndGoblin(0);
    attack(world, CENTER + TOUCH);
    for (let i = 0; i < 40; i++) world.tick(50); // 2 swings each
    expect(hp(world)).toBeCloseTo(FULL - 2 * GOBLIN.stats.attack); // Goblin attack 5
    expect(ball(world, npc)!.health).toBeCloseTo(50 - 2 * DEFAULT_PLAYER_STATS.attack); // player attack 10
  });

  it("the fight ends when the player gets away (players are faster than Goblins)", () => {
    const { world } = playerAndGoblin(0);
    attack(world, CENTER + TOUCH);
    world.tick(50);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    // The Goblin keeps up while the player speeds up; at full speed the player gets away.
    for (let i = 0; i < 60; i++) world.tick(50);
    const healthAfter = hp(world);
    for (let i = 0; i < 20; i++) world.tick(50); // the Goblin follows, but cannot catch up
    expect(hp(world)).toBeGreaterThanOrEqual(healthAfter); // no damage (it may heal)
  });

  it("an NPC dies and is removed", () => {
    const { world, npc } = playerAndGoblin(0);
    attack(world, CENTER + TOUCH);
    for (let i = 0; i < 4 * 20 + 1; i++) world.tick(50); // 50 health / 10 per swing: the fifth swing, after 4 s
    expect(world.hasBall(npc)).toBe(false);
    expect(world.takeDeaths()).toEqual([npc]);
  });

  it("a player can die in combat", () => {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    world.damage("a", DEFAULT_PLAYER_STATS.maxHealth - 5);
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    attack(world, CENTER + TOUCH);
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
    walking(fighting.world);
    for (let i = 0; i < 100; i++) fighting.world.tick(50);
    expect(hp(fighting.world)).toBeCloseTo(FULL - 30 - 5 * 5); // only the damage of 5 swings, no regen
  });
});

describe("World: experience", () => {
  const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin

  function ball(world: World, id: string) {
    return world.snapshot().find((p) => p.id === id)!;
  }

  /** Earth player "a" swinging at a Goblin. */
  function fight() {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice");
    const npc = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    attack(world, CENTER + TOUCH);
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
    chooseSpell(world, "a", "air"); // air has no bonus against earth either
    world.tick(1000);
    const a = ball(world, "a");
    expect(a.elementXp.earth).toBeCloseTo(10);
    expect(a.elementXp.air).toBeCloseTo(10);
  });

  it("only counts damage actually dealt, not overkill", () => {
    const { world, npc } = fight();
    world.damage(npc, 45);
    world.tick(1000); // 10 damage would be dealt, only 5 health left
    expect(world.takeDeaths()).toEqual([npc]);
    expect(ball(world, "a").elementXp.earth).toBeCloseTo(5);
  });

  it("attackers together never get XP for more than the health there was", () => {
    const world = testWorld(EARTH_RANDOM);
    for (const [id, name] of [["a", "Alice"], ["b", "Bob"]]) world.addPlayer(id, name);
    const npc = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    world.damage(npc, 35);
    for (const id of ["a", "b"]) attack(world, CENTER + TOUCH, CENTER, id);
    world.tick(50); // 20 damage incoming, Goblin has 15
    expect(ball(world, "a").elementXp.earth + ball(world, "b").elementXp.earth).toBeCloseTo(15);
  });

  it("NPCs do not gain XP", () => {
    const { world, npc } = fight();
    world.tick(1000); // Goblin deals 5
    expect(hp(world)).toBeCloseTo(FULL - 5);
    expect(ball(world, npc).elementXp).toEqual(perElement(0));
  });

  it("levels up when enough XP is gained", () => {
    const world = withoutRepeatXp(testWorld(EARTH_RANDOM));
    world.addPlayer("a", "Alice");
    const tough = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1000, attack: 0 } };
    world.spawnNpcAt(tough, CENTER + TOUCH, CENTER);
    attack(world, CENTER + TOUCH);
    for (let i = 0; i < 9; i++) world.tick(1000); // 90 XP, level 2 starts at 83
    const a = ball(world, "a");
    expect(a.elementXp.earth).toBeGreaterThanOrEqual(xpForLevel(2));
    expect(a.elementLevels.earth).toBe(2);
    expect(a.totalLevel).toBe(22); // 21 levels, earth melee at 2
  });

  /** Earth player "a" without regeneration, 30 health below max, touching a tough Goblin with 0 attack. */
  function levelingFight() {
    const world = withoutRepeatXp(testWorld(EARTH_RANDOM));
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, regenPercent: 0 } });
    world.damage("a", 30);
    const tough = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1000, attack: 0 } };
    world.spawnNpcAt(tough, CENTER + TOUCH, CENTER);
    attack(world, CENTER + TOUCH);
    return world;
  }

  it("a level up raises max health (5 per total level / 3) and current health by the same amount", () => {
    const world = levelingFight();
    expect(ball(world, "a")).toMatchObject({ health: FULL - 30, maxHealth: FULL });
    for (let i = 0; i < 9; i++) world.tick(1000); // earth melee level 2, total level 22: 65 + 110 / 3 = 101
    expect(ball(world, "a")).toMatchObject({ health: FULL - 29, maxHealth: FULL + 1 });
  });

  it("a level up of the active element raises attack (9 + 60% of its active style + 20% of each other style)", () => {
    const world = levelingFight();
    expect(ball(world, "a").attack).toBeCloseTo(10);
    for (let i = 0; i < 9; i++) world.tick(1000); // earth melee level 2
    expect(ball(world, "a").attack).toBeCloseTo(10.6);
  });

  it("attack follows the level of the active element when switching", () => {
    const world = testWorld(EARTH_RANDOM);
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, elementXp: { ...perElement(0), ice: xpForLevel(14) } } });
    expect(ball(world, "a").attack).toBeCloseTo(10); // earth level 1
    chooseSpell(world, "a", "ice");
    expect(ball(world, "a").attack).toBeCloseTo(17.8); // 9 + 0.6 x 14 + 0.2 + 0.2
    chooseSpell(world, "a", "earth");
    expect(ball(world, "a").attack).toBeCloseTo(10);
  });

  it("starts players with full health at 65 + 5 per total level / 3", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, elementXp: { ...perElement(0), ice: xpForLevel(14) } } });
    expect(ball(world, "a")).toMatchObject({ health: 121, maxHealth: 121 }); // total level 34: 65 + 170 / 3
  });

  it("gives no XP without combat", () => {
    const world = worldWithEarthPlayer();
    world.tick(5000);
    expect(ball(world, "a").elementXp).toEqual(perElement(0));
  });
});

describe("World: elemental damage bonus", () => {
  const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin

  function fightAs(element: (typeof ELEMENTS)[number]) {
    const world = testWorld(fixedRandom(0));
    world.addPlayer("a", "Alice");
    chooseSpell(world, "a", element);
    const npc = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    attack(world, CENTER + TOUCH);
    world.tick(1000);
    const states = world.snapshot();
    return {
      player: states.find((p) => p.id === "a")!,
      goblin: states.find((p) => p.id === npc)!,
    };
  }

  it("+50% damage: ice vs earth", () => {
    const { goblin, player } = fightAs("ice");
    expect(goblin.health).toBeCloseTo(50 - 15);
    expect(player.elementXp.ice).toBeCloseTo(15); // XP follows the damage actually dealt
  });

  it("+25% damage: fire vs earth", () => {
    expect(fightAs("fire").goblin.health).toBeCloseTo(50 - 12.5);
  });

  it("no bonus: air vs earth", () => {
    expect(fightAs("air").goblin.health).toBeCloseTo(50 - 10);
  });

  it("applies to NPCs too: earth vs air is +50%, earth vs lava is +25%", () => {
    expect(fightAs("air").player.health).toBeCloseTo(FULL - 7.5);
    expect(fightAs("lava").player.health).toBeCloseTo(FULL - 6.25);
    expect(fightAs("fire").player.health).toBeCloseTo(FULL - 5);
  });

  it("applies the bonus per target of one swing", () => {
    const world = testWorld(fixedRandom(0));
    world.addPlayer("a", "Alice");
    chooseSpell(world, "a", "ice");
    const earthGoblin = world.spawnNpcAt(GOBLIN, CENTER + 35, CENTER - 9);
    const fireGoblin = world.spawnNpcAt({ ...GOBLIN, element: "fire" }, CENTER + 35, CENTER + 9);
    attack(world, CENTER + 35);
    world.tick(50);
    const health = (id: string) => world.snapshot().find((p) => p.id === id)!.health;
    expect(health(earthGoblin)).toBeCloseTo(50 - 15 * 0.85); // ice vs earth: +50%; 85% each for two targets
    expect(health(fireGoblin)).toBeCloseTo(50 - 10 * 0.85); // ice vs fire: no bonus
  });
});

describe("World: debug level change", () => {
  function ball(world: World) {
    return world.snapshot().find((p) => p.id === "a")!;
  }

  it("+1 sets the active element to the start of the next level", () => {
    const world = worldWithEarthPlayer();
    world.debug.changeLevel("a", 1);
    expect(ball(world).elementXp.earth).toBe(xpForLevel(2));
    expect(ball(world)).toMatchObject({ totalLevel: 22, maxHealth: FULL + 1, health: FULL + 1 });
    expect(ball(world).attack).toBeCloseTo(10.6);
    expect(ball(world).elementXp.fire).toBe(0);
  });

  it("-1 sets the active element to the start of the previous level", () => {
    const world = worldWithEarthPlayer();
    for (let i = 0; i < 5; i++) world.debug.changeLevel("a", 1); // earth level 6
    world.debug.changeLevel("a", -1);
    expect(ball(world).elementXp.earth).toBe(xpForLevel(5));
    expect(ball(world)).toMatchObject({ totalLevel: 25, maxHealth: FULL + 6 });
    expect(ball(world).attack).toBeCloseTo(12.4);
  });

  it("stays within level 1 and 99", () => {
    const world = worldWithEarthPlayer();
    world.debug.changeLevel("a", -1);
    expect(ball(world).elementXp.earth).toBe(0);
    for (let i = 0; i < 120; i++) world.debug.changeLevel("a", 1);
    expect(ball(world).elementLevels.earth).toBe(99);
    expect(ball(world).elementXp.earth).toBe(xpForLevel(99));
  });

  it("a level down only lowers current health if it is above the new max", () => {
    const world = worldWithEarthPlayer();
    world.debug.changeLevel("a", 1); // full health, max + 1
    world.debug.changeLevel("a", -1);
    expect(ball(world)).toMatchObject({ health: FULL, maxHealth: FULL });

    world.debug.changeLevel("a", 1); // full health, max + 1
    world.damage("a", 40); // 40 below the new max
    world.debug.changeLevel("a", -1);
    expect(ball(world)).toMatchObject({ health: FULL + 1 - 40, maxHealth: FULL });
  });

  it("ignores unknown ids and NPCs", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, 100, 100);
    world.debug.changeLevel("x", 1);
    world.debug.changeLevel(npc, 1);
    expect(world.snapshot().find((p) => p.id === npc)!.elementXp).toEqual(perElement(0));
  });
});
