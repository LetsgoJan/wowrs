import { SCREEN_FADE_MS, SOLO_PLACES, STARTER_MAP, TIDE_MOVES_MS, tideLevel, waterline } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { Bot, SoloArena, bestAgainst, gameAt, hermitPlan } from "./testSolo";
import { CLAWS_FACTOR, CRAB_HEALTH, HOUSE_HEALTH, NAKED_FACTOR, TIDE_EVERY_MS, TIDE_HIGH_MS } from "./tideHermit";

const inFight = (options = {}) => new SoloArena({ boss: "hermit" }, options);
const crab = (solo: SoloArena) => solo.bodies.find((b) => b.name === "The Tide Hermit")!;
const house = (solo: SoloArena) => hermitPlan(solo.bodies, solo.scene).target!;
/** What the best attack from this side of the front does to a ball. */
const factor = (solo: SoloArena, ball: ReturnType<typeof crab>, side: number) => {
  const a = solo.scene.faces! + side;
  return ball.ward!.factor({ ...bestAgainst(ball), from: { x: ball.x + Math.cos(a) * 90, y: ball.y + Math.sin(a) * 90 } });
};

describe("going to a solo boss", () => {
  it("takes holding E, in an arena of its own, and brings the player back where it was, or to the town when it dies", () => {
    const game = gameAt("hermit");
    const player = () => game.worldOf("a")!.player("a")!;
    const scene = () => game.takeBattleStates().get("a")?.scene;
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 50) game.tick(50);
    };
    const enter = () => {
      game.jobKey("a", true);
      run(SOLO_PLACES.hermit.holdMs! + 50);
      game.jobKey("a", false);
      run(2 * SCREEN_FADE_MS + 200);
    };
    const before = { x: player().x, y: player().y };
    expect(game.ownState("a")!.hint).toBe(SOLO_PLACES.hermit.hint);
    game.jobKey("a", true);
    run(500);
    expect(player().holding).toBeCloseTo(0.5, 1);
    game.jobKey("a", false);
    run(800);
    expect([scene(), player().holding, player().crossing]).toEqual([undefined, undefined, undefined]);

    enter();
    expect(scene()!.boss).toBe("hermit");
    expect(player().x).toBeLessThan(1000);
    expect(game.watchableBattles()).toEqual([{ id: "a", name: "Player a", kind: "hermit" }]);
    // Who leaves the game now, comes back at the boat.
    expect(game.progress("a")!.position).toEqual(before);
    const bodies = () => game.worldOf("a")!.snapshot().filter((b) => b.isNpc);
    for (const b of bodies()) if (b.name === "Empty House") game.worldOf("a")!.damage(b.id, 1e6);
    for (const b of bodies()) game.worldOf("a")!.damage(b.id, 1e6);
    run(3000 + 2 * SCREEN_FADE_MS + 400);
    expect(game.worldOf("a")).toBe(game.worlds[STARTER_MAP]);
    expect({ x: player().x, y: player().y }).toEqual(before);

    enter();
    game.damage("a", 1e6);
    run(100);
    expect(game.takePlayerDeaths()[0].progress).toMatchObject({ mapId: STARTER_MAP, position: null });
    expect(game.hasBall("a")).toBe(false);
  });
});

describe("the Tide Hermit", () => {
  it("lets its house take the damage, and half of it from the front", () => {
    const solo = inFight();
    expect(crab(solo).ward!.untouchable).toBe(true);
    expect(factor(solo, house(solo), 0)).toBeCloseTo(CLAWS_FACTOR * 1.95);
    expect(factor(solo, house(solo), Math.PI)).toBeUndefined();
  });

  it("is weak to melee in the boat and naked, and not in its other houses", () => {
    const solo = inFight();
    expect(solo.bodies.filter((b) => bestAgainst(b).style === "melee")).toHaveLength(2);
    expect(bestAgainst(house(solo))).toEqual({ element: "lava", style: "melee" });
    expect(bestAgainst(crab(solo))).toEqual({ element: "nature", style: "melee" });
  });

  it("is naked when its house breaks, and takes double damage until it is in the next", () => {
    const solo = inFight();
    solo.world.damage(house(solo).id, HOUSE_HEALTH);
    expect(solo.scene.hermit!.wears).toBeNull();
    expect(factor(solo, crab(solo), 0)).toBeCloseTo(NAKED_FACTOR * 1.95);
    solo.watch(14_000);
    expect(["cannon", "conch"]).toContain(solo.scene.hermit!.wears);
  });

  it("cannot have a house broken that it does not wear", () => {
    const solo = inFight();
    const empty = () => solo.bodies.filter((b) => solo.scene.hermit!.empty[b.id]);
    const hitAll = () => {
      for (const b of empty()) solo.world.damage(b.id, HOUSE_HEALTH);
    };
    expect(empty()).toHaveLength(3);
    hitAll();
    expect(empty().map((b) => [b.health, b.ward!.untouchable])).toEqual(Array(3).fill([HOUSE_HEALTH, true]));
    // Also while it is naked, until it is in the next one.
    solo.world.damage(house(solo).id, HOUSE_HEALTH);
    hitAll();
    expect(empty()).toHaveLength(3);
    solo.watch(14_000);
    expect(empty()).toHaveLength(2);
    solo.world.damage(house(solo).id, 100);
    expect(house(solo).health).toBe(HOUSE_HEALTH - 100);
  });

  it("cannot die before all its houses are broken", () => {
    const solo = inFight();
    solo.world.damage(house(solo).id, HOUSE_HEALTH);
    crab(solo).health = CRAB_HEALTH * 0.1;
    expect(factor(solo, crab(solo), 0)).toBe(0);
    for (let i = 0; i < 3; i++) {
      for (let ms = 0; ms < 20_000 && !solo.scene.hermit!.wears; ms += 50) solo.watch(50);
      solo.world.damage(house(solo).id, HOUSE_HEALTH);
    }
    expect(solo.bodies).toHaveLength(1);
    expect(factor(solo, crab(solo), 0)).toBeGreaterThan(1);
  });

  it("fights while the sea comes and goes, and who stands in it is slow", () => {
    const solo = inFight();
    solo.watch(TIDE_EVERY_MS - TIDE_HIGH_MS + 3000);
    expect(solo.scene.hermit!.tide.high).toBe(true);
    const at = (y: number) => {
      solo.player!.y = waterline(solo.player!.x, tideLevel(solo.scene.hermit!.tide, solo.world.time)) + y;
      solo.watch(50);
      return solo.player!.footing;
    };
    expect(at(30)).toBeLessThan(1);
    expect(at(-30)).toBe(1);
    solo.watch(TIDE_HIGH_MS);
    expect(solo.scene.hermit!.tide.high).toBe(false);
  });

  it("pushes the player up the beach when the sea comes up, also who walks against it, and lets go when it is up", () => {
    const solo = inFight();
    const player = () => solo.player!;
    const water = () => waterline(player().x, tideLevel(solo.scene.hermit!.tide, solo.world.time));
    const walkDown = () => solo.fight("lava", "melee", null, { x: 0, y: 1 });
    solo.watch(TIDE_EVERY_MS - TIDE_HIGH_MS - 100, walkDown);
    const low = player().y;
    expect(solo.scene.hermit!.tide.high).toBe(false);
    let most = 0;
    let before = low;
    solo.watch(TIDE_MOVES_MS, () => {
      walkDown();
      most = Math.max(most, before - player().y);
      before = player().y;
    });
    expect(low - player().y).toBeGreaterThan(150);
    expect(player().y).toBeLessThanOrEqual(water());
    expect(most).toBeLessThan(20); // carried, not thrown
    // The sea is up: now it can be walked into.
    solo.watch(1500, walkDown);
    expect(player().y).toBeGreaterThan(water() + 30);
    expect(player().footing).toBeLessThan(1);
  });

  it("can be won at its own level by who dodges and brought potions, and not by who stands still", () => {
    expect([1, 2, 3].map((seed) => inFight({ seed, potions: 10 })).filter((solo) => solo.play(new Bot(solo, hermitPlan)).won).length).toBeGreaterThan(0);
    const still = inFight();
    still.run(120_000, () => still.player && still.fight("lava", "melee", house(still)));
    expect(still.player).toBeUndefined();
  });
});
