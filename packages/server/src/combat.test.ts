import { describe, it, expect } from "vitest";
import type { Equipment, Inventory } from "@wowrs/shared";
import { BALL_RADIUS, COMBAT_CONTACT_TOLERANCE, DEFAULT_PLAYER_STATS, NPC_TYPES } from "@wowrs/shared";
import { createBall } from "./ball";
import { createNpcBrain } from "./npcBehaviour";
import { addPoisonStack, burnDamage, fight, poisonDamage, thaw, touching } from "./combat";
import { openMap, testGoblin, testNpcType, testPlayer } from "./testBalls";

const TOUCH = 2 * BALL_RADIUS;

describe("touching", () => {
  it("is true up to touching distance plus the tolerance", () => {
    const a = testPlayer("a", 0, 0);
    expect(touching(a, testGoblin("n", TOUCH + COMBAT_CONTACT_TOLERANCE, 0))).toBe(true);
    expect(touching(a, testGoblin("n", TOUCH + COMBAT_CONTACT_TOLERANCE + 0.01, 0))).toBe(false);
  });

  it("uses the radius of each ball", () => {
    const a = testPlayer("a", 0, 0);
    const big = { ...testGoblin("n", BALL_RADIUS + 25 + COMBAT_CONTACT_TOLERANCE, 0), radius: 25 };
    expect(touching(a, big)).toBe(true);
    expect(touching(a, { ...big, x: big.x + 0.01 })).toBe(false);
  });
});

describe("fight", () => {
  it("returns the damage per ball without applying it", () => {
    const a = testPlayer("a", 500, 500); // earth vs earth: no bonus
    const n = testGoblin("n", 500 + TOUCH, 500);
    const damage = fight([a, n], 1000);
    expect(damage.get("a")).toBeCloseTo(5);
    expect(damage.get("n")).toBeCloseTo(10);
    expect(a.health).toBe(DEFAULT_PLAYER_STATS.maxHealth);
    expect(n.health).toBe(50);
  });

  it("sets inCombat and gives the player XP for its active element", () => {
    const a = testPlayer("a", 500, 500);
    const n = testGoblin("n", 500 + TOUCH, 500);
    const far = testGoblin("far", 100, 100);
    fight([a, n, far], 1000);
    expect([a.inCombat, n.inCombat, far.inCombat]).toEqual([true, true, false]);
    expect(a.elementXp.earth).toBeCloseTo(10);
    expect(n.elementXp.earth).toBe(0);
  });

  it("players do not fight players, NPCs do not fight NPCs", () => {
    const balls = [testPlayer("a", 500, 500), testPlayer("b", 500 + TOUCH, 500)];
    const npcs = [testGoblin("n", 100, 100), testGoblin("m", 100 + TOUCH, 100)];
    expect(fight([...balls, ...npcs], 1000).size).toBe(0);
  });

  it("applies the elemental bonus per target", () => {
    const a = testPlayer("a", 500, 500, "ice");
    const n = testGoblin("n", 500 + TOUCH, 500); // ice vs earth: +50%
    expect(fight([a, n], 1000).get("n")).toBeCloseTo(15);
  });
});

describe("hits (Gollums)", () => {
  const GOLLUM = testNpcType("Gollum", 400, 60);
  const LAVA_GOLLUM = testNpcType("Lava Gollum", 500, 70, { burn: { damagePerSecond: 5, durationMs: 4000 } });
  const map = openMap(50);
  /** An NPC of this type, touching player `a` at (500, 500). */
  const npcAt = (type: typeof GOLLUM, x = 500 + TOUCH) => {
    const n = createBall("n", type.name, x, 500, "earth", true, type.stats); // earth vs earth: no bonus
    n.brain = createNpcBrain(type, x, 500, map);
    return n;
  };

  it("hits for its full attack as soon as it starts fighting, then every 3 seconds", () => {
    const a = testPlayer("a", 500, 500);
    const n = npcAt(GOLLUM);
    const taken: number[] = [];
    for (let t = 0; t < 7000; t += 50) taken.push(fight([a, n], 50).get("a") ?? 0);
    const hits = taken.map((d, i) => [i * 50, d]).filter(([, d]) => d > 0);
    expect(hits).toEqual([[0, 60], [3000, 60], [6000, 60]]);
  });

  it("is fought continuously by the player in the meantime", () => {
    const a = testPlayer("a", 500, 500);
    const n = npcAt(GOLLUM);
    fight([a, n], 50);
    expect(fight([a, n], 1000).get("n")).toBeCloseTo(10);
  });

  it("keeps counting between fights, so stepping in and out does not give extra hits", () => {
    const a = testPlayer("a", 500, 500);
    const n = npcAt(GOLLUM);
    expect(fight([a, n], 50).get("a")).toBe(60);
    a.x = 400; // stepped away
    fight([a, n], 1000);
    a.x = 500; // back after 1 second: no new hit yet
    expect(fight([a, n], 50).has("a")).toBe(false);
    a.x = 400;
    fight([a, n], 2000);
    a.x = 500; // 3 seconds after the hit: hit again right away
    expect(fight([a, n], 50).get("a")).toBe(60);
  });

  it("splits a hit over its opponents, with the elemental bonus per target", () => {
    const a = testPlayer("a", 500, 500, "steam"); // earth vs steam: +50%
    const b = testPlayer("b", 500 + 2 * TOUCH, 500, "earth");
    const n = npcAt(GOLLUM);
    const damage = fight([a, b, n], 50);
    expect(damage.get("a")).toBeCloseTo(45);
    expect(damage.get("b")).toBeCloseTo(30);
  });

  it("Lava Gollum: each hit sets the target burning for 4 seconds, not stacking", () => {
    const a = testPlayer("a", 500, 500);
    const n = npcAt(LAVA_GOLLUM);
    expect(fight([a, n], 50).get("a")).toBe(70);
    expect(a.burn).toEqual({ damagePerSecond: 5, msLeft: 4000 });
    // Burning goes on away from the Lava Gollum and stops after 4 seconds: 20 damage in total.
    a.x = 300;
    let burned = 0;
    for (let t = 0; t < 6000; t += 50) burned += burnDamage([a], 50).get("a") ?? 0;
    expect(burned).toBeCloseTo(20);
    expect(a.burn).toBeUndefined();
  });

  it("Lava Gollum: a new hit restarts the burn", () => {
    const a = testPlayer("a", 500, 500);
    const n = npcAt(LAVA_GOLLUM);
    fight([a, n], 50);
    for (let t = 0; t < 3000; t += 50) {
      fight([a, n], 50);
      burnDamage([a], 50);
    }
    expect(a.burn!.msLeft).toBeGreaterThan(3900); // hit again at 3 s: 4 seconds again
  });

  it("Yeti: each hit freezes the target for 1 second", () => {
    const YETI = testNpcType("Yeti", 700, 80);
    const a = testPlayer("a", 500, 500);
    const n = npcAt(YETI);
    expect(fight([a, n], 50).get("a")).toBe(80);
    expect(a.frozenMs).toBe(1000);
    // No new hit (and so no new freeze) until 3 seconds later.
    fight([a, n], 50);
    expect(a.frozenMs).toBe(1000);
  });
});

describe("life steal (Water Spirits)", () => {
  const SPIRIT = testNpcType("Water Spirit", 250, 45);
  const map = openMap(50);
  const spiritAt = (x: number) => {
    const n = createBall("n", SPIRIT.name, x, 500, "earth", true, SPIRIT.stats); // earth vs earth: no bonus
    n.brain = createNpcBrain(SPIRIT, x, 500, map);
    return n;
  };

  it("heals by half the damage it deals, up to its max health", () => {
    const a = testPlayer("a", 500, 500);
    a.maxHealth = a.health = 1000;
    const n = spiritAt(500 + TOUCH);
    n.health = 100;
    // 1 second: it deals 45 and takes 10 (applied later by the caller); it heals 22.5 right away.
    const damage = fight([a, n], 1000);
    expect(damage.get("a")).toBeCloseTo(45);
    expect(n.health).toBeCloseTo(122.5);
    n.health = n.maxHealth - 1;
    fight([a, n], 1000);
    expect(n.health).toBe(n.maxHealth);
  });

  it("only heals by the damage actually dealt", () => {
    const a = testPlayer("a", 500, 500);
    a.health = 10; // only 10 health left to take
    const n = spiritAt(500 + TOUCH);
    n.health = 100;
    fight([a, n], 1000);
    expect(n.health).toBeCloseTo(105);
  });
});

describe("bloodlust (Sharks)", () => {
  const SHARK = testNpcType("Shark", 1500, 60);
  const map = openMap(50);
  const sharkAt = (x: number) => {
    const n = createBall("n", SHARK.name, x, 500, "earth", true, SHARK.stats); // earth vs earth: no bonus
    n.brain = createNpcBrain(SHARK, x, 500, map);
    return n;
  };

  it("deals 50% more damage to a target below half its max health", () => {
    const a = testPlayer("a", 500, 500);
    a.maxHealth = 1000;
    const n = sharkAt(500 + TOUCH);
    a.health = 500; // exactly half: no bonus yet
    expect(fight([a, n], 100).get("a")).toBeCloseTo(6);
    a.health = 499;
    expect(fight([a, n], 100).get("a")).toBeCloseTo(9);
  });

  it("multiplies with the elemental bonus", () => {
    const a = testPlayer("a", 500, 500, "steam"); // ice vs steam: +25%
    a.maxHealth = 1000;
    a.health = 100;
    const n = sharkAt(500 + TOUCH);
    n.element = "ice";
    expect(fight([a, n], 100).get("a")).toBeCloseTo(6 * 1.25 * 1.5);
  });
});

describe("the talismans", () => {
  const WORN: Equipment = { amulet: "waterTalisman" };
  const dealt = (element: "water" | "earth" | "fire", worn: Equipment, inventory: Inventory = []) => {
    const a = testPlayer("a", 500, 500, element);
    a.equipment = worn;
    a.inventory = inventory;
    const n = testGoblin("n", 500 + TOUCH, 500, element); // no elemental bonus
    const damage = fight([a, n], 1000);
    return [damage.get("n")!, damage.get("a")!];
  };

  it("adds 10% damage for who wears it and fights with water, not for who only carries it", () => {
    expect(dealt("water", WORN)[0]).toBeCloseTo(11);
    expect(dealt("water", {}, ["waterTalisman"])[0]).toBeCloseTo(10);
    expect(dealt("water", {})[0]).toBeCloseTo(10);
    expect(dealt("earth", WORN)[0]).toBeCloseTo(10);
    expect(dealt("water", WORN)[1]).toBeCloseTo(dealt("water", {})[1]);
    // The Fire Talisman: the same for fire.
    expect(dealt("fire", { amulet: "fireTalisman" })[0]).toBeCloseTo(11);
    expect(dealt("water", { amulet: "fireTalisman" })[0]).toBeCloseTo(10);
  });
});

describe("elemental armour", () => {
  /** The damage a player with this armour takes in a second from a Goblin (attack 5) of this element, with no elemental bonus. */
  const taken = (element: "water" | "fire", worn: Equipment) => {
    const a = testPlayer("a", 500, 500, element);
    a.equipment = worn;
    const n = testGoblin("n", 500 + TOUCH, 500, element);
    return fight([a, n], 1000).get("a")!;
  };

  it("takes 1% off the damage of an opponent of its element for every worn piece", () => {
    expect(taken("water", {})).toBeCloseTo(5);
    expect(taken("water", { head: "waterHelmet" })).toBeCloseTo(5 * 0.99);
    const set: Equipment = { head: "waterHelmet", chest: "waterArmour", legs: "waterLeggings", hands: "waterGloves", feet: "waterBoots" };
    expect(taken("water", set)).toBeCloseTo(5 * 0.95);
    expect(taken("fire", set)).toBeCloseTo(5);
  });
});

describe("poison (Swamp Toads)", () => {
  const TOAD = testNpcType("Swamp Toad", 250, 10, { poison: { damagePerSecond: 2, durationMs: 5000, maxStacks: 5, intervalMs: 1000 } });
  const map = openMap(50);
  const toadAt = (x: number) => {
    const n = createBall("n", TOAD.name, x, 500, "earth", true, TOAD.stats);
    n.brain = createNpcBrain(TOAD, x, 500, map);
    return n;
  };

  it("gives a stack as soon as the fight starts, then one every second of fighting", () => {
    const a = testPlayer("a", 500, 500);
    const n = toadAt(500 + TOUCH);
    fight([a, n], 50);
    expect(a.poison).toEqual([{ damagePerSecond: 2, msLeft: 5000 }]);
    for (let t = 50; t < 2000; t += 50) fight([a, n], 50);
    expect(a.poison).toHaveLength(2); // at 0 s and 1 s
    fight([a, n], 50); // 2 s
    expect(a.poison).toHaveLength(3);
  });

  it("stacks up to 5; a new stack then replaces the one closest to running out", () => {
    const a = testPlayer("a", 0, 0);
    const poison = { damagePerSecond: 2, durationMs: 5000, maxStacks: 5 };
    for (let i = 0; i < 5; i++) addPoisonStack(a, poison);
    a.poison![2].msLeft = 100;
    addPoisonStack(a, poison);
    expect(a.poison).toHaveLength(5);
    expect(a.poison!.every((s) => s.msLeft === 5000)).toBe(true);
  });

  it("every stack deals 2 per second for 5 seconds, also after the fight", () => {
    const a = testPlayer("a", 0, 0);
    const poison = { damagePerSecond: 2, durationMs: 5000, maxStacks: 5 };
    addPoisonStack(a, poison);
    addPoisonStack(a, poison);
    expect(poisonDamage([a], 1000).get("a")).toBeCloseTo(4);
    let total = 4;
    for (let t = 1000; t < 7000; t += 50) total += poisonDamage([a], 50).get("a") ?? 0;
    expect(total).toBeCloseTo(20);
    expect(a.poison).toBeUndefined();
  });
});

describe("many heads (Hydras)", () => {
  it("does not split its attack: every opponent takes the full attack", () => {
    const HYDRA = testNpcType("Hydra", 4000, 50);
    const n = createBall("n", HYDRA.name, 500, 500, "earth", true, HYDRA.stats); // earth vs earth: no bonus
    n.brain = createNpcBrain(HYDRA, 500, 500, openMap(100));
    const a = testPlayer("a", 500 - TOUCH, 500);
    const b = testPlayer("b", 500 + TOUCH, 500);
    a.maxHealth = a.health = b.maxHealth = b.health = 1000;
    const damage = fight([a, b, n], 1000);
    expect(damage.get("a")).toBeCloseTo(50);
    expect(damage.get("b")).toBeCloseTo(50);
  });
});

describe("freezing", () => {
  it("a frozen ball still fights and takes damage, but deals none", () => {
    const a = testPlayer("a", 500, 500);
    const n = testGoblin("n", 500 + TOUCH, 500);
    const damage = fight([a, n], 1000, new Set(["a"]));
    expect(a.inCombat).toBe(true);
    expect(damage.get("a")).toBeCloseTo(5);
    expect(damage.has("n")).toBe(false);
  });

  it("thaw: a 1000 ms freeze makes a ball frozen for the next 1000 ms of ticks", () => {
    const a = testPlayer("a", 0, 0);
    const b = testPlayer("b", 0, 0);
    a.frozenMs = 1000;
    let frozenTicks = 0;
    for (let i = 0; i < 40; i++) {
      const frozen = thaw([a, b], 50);
      expect(frozen.has("b")).toBe(false);
      if (frozen.has("a")) frozenTicks++;
    }
    expect(frozenTicks).toBe(20);
    expect(a.frozenMs).toBeUndefined();
  });
});
