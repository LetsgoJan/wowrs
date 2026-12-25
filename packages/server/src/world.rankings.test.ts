import { describe, it, expect } from "vitest";
import { BALL_RADIUS, TIDE_WARDEN, killCounter } from "@prymoris/shared";
import { GOBLIN } from "./testBalls";
import { CENTER, worldWithEarthPlayer } from "./testWorld";
import { parseProgress } from "./progress";
import { WARDEN_TYPE } from "./villageAttack";

describe("World: what is counted for the rankings", () => {
  it("every player that fought an NPC gets a kill of its kind when it dies", () => {
    const world = worldWithEarthPlayer();
    world.addPlayer("b", "Bob", { progress: { ...parseProgress("{}", "fire"), position: { x: CENTER - 600, y: CENTER } } });
    const goblin = world.spawnNpcAt(GOBLIN, CENTER + BALL_RADIUS + GOBLIN.radius, CENTER);
    world.aim("a", { x: CENTER + 20, y: CENTER });
    for (let i = 0; i < 100 && world.hasBall(goblin); i++) world.tick(50);
    expect(world.hasBall(goblin)).toBe(false);
    expect(world.progress("a")!.counts).toEqual({ kills: 1, "kill:Goblin": 1 });
    // Bob was not near it.
    expect(world.progress("b")!.counts).toBeUndefined();
  });

  it("beating the Tide Warden counts as a kill of his own kind", () => {
    const world = worldWithEarthPlayer();
    const warden = world.spawnNpcAt({ ...WARDEN_TYPE, spawnMarker: "goblinSpawn" }, CENTER + BALL_RADIUS + WARDEN_TYPE.radius, CENTER);
    world.aim("a", { x: CENTER + 20, y: CENTER });
    world.damage(warden, WARDEN_TYPE.stats.maxHealth - 1);
    for (let i = 0; i < 100 && world.hasBall(warden); i++) world.tick(50);
    expect(world.hasBall(warden)).toBe(false);
    expect(world.progress("a")!.counts).toEqual({ kills: 1, [killCounter(TIDE_WARDEN)]: 1 });
  });

  it("a player that dies counts a death, which is kept with its progress", () => {
    const world = worldWithEarthPlayer();
    world.damage("a", 1e9);
    const [death] = world.takePlayerDeaths();
    expect(death.progress.counts).toEqual({ deaths: 1 });
    world.addPlayer("a", "Alice", { progress: death.progress });
    world.damage("a", 1e9);
    expect(world.takePlayerDeaths()[0].progress.counts).toEqual({ deaths: 2 });
  });

  it("the counters are saved and read back", () => {
    const world = worldWithEarthPlayer();
    world.damage("a", 1e9);
    const saved = JSON.stringify(world.takePlayerDeaths()[0].progress);
    expect(parseProgress(saved, "fire").counts).toEqual({ deaths: 1 });
    expect(parseProgress("{}", "fire").counts).toBeUndefined();
  });
});
