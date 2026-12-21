import { describe, it, expect } from "vitest";
import { BALL_RADIUS, DEFAULT_NPC_AGGRO_RANGE, DEFAULT_NPC_LEASH_RANGE, TILE_SIZE, terrainAt, tileCenter } from "@wowrs/shared";
import { STUCK_GIVE_UP_MS, STUCK_RETRY_MS, blockedForNpcs, createNpcBrain, gaveUp, moveNpc, playerSpeedFactor, updateNpcTarget } from "./npcBehaviour";
import { mapFromRows, openMap, testNpc, testPlayer as stillPlayer } from "./testBalls";
import type { Element } from "@wowrs/shared";

/** A player that is walking (not standing still): NPCs only start chasing players that move. */
function testPlayer(id: string, x: number, y: number, element?: Element) {
  const player = stillPlayer(id, x, y, element);
  player.vx = 1;
  return player;
}

const TOUCH = 2 * BALL_RADIUS;
const MAP = openMap(200); // open ground, 2000 x 2000 units

describe("createNpcBrain", () => {
  it("starts at home, on the terrain of its spawn tile", () => {
    const map = mapFromRows(["dddd", "dddd", "aaaP"]);
    const brain = createNpcBrain({ speed: 150, aggroRange: 100, leashRange: 300 }, tileCenter(1), tileCenter(1), map);
    expect(brain).toEqual({
      speed: 150,
      aggroRange: 100,
      leashRange: 300,
      aggroSlowPercent: 0,
      msSinceHit: 0, // continuous damage, no hits
      msSincePoison: 0, // no poison
      answersNest: false,
      homeX: 15,
      homeY: 15,
      mode: "home",
      targetId: null,
      style: "melee",
      msUntilShot: 0,
    });
  });
});

describe("blockedForNpcs", () => {
  const map = mapFromRows(["dawrfsglΠ|gP"]); // the player spawn looks like the tile next to it

  it("lets an NPC walk on every terrain a player walks on, but not through a gate of the town", () => {
    expect([...Array(11).keys()].map((x) => blockedForNpcs(terrainAt(map, x, 0)!))).toEqual([
      false, false, true, true, true, false, false, false, true, true, false,
    ]);
  });
});

describe("updateNpcTarget", () => {
  function npcAt(x = 500, y = 500) {
    const npc = testNpc("n", x, y, MAP);
    return { npc, brain: npc.brain! };
  }

  it("does not start chasing a player that stands completely still, but goes on chasing one that stops", () => {
    const { npc, brain } = npcAt();
    const player = stillPlayer("p", 550, 500);
    expect(updateNpcTarget(npc, brain, [player])).toBe(false);
    expect(brain.mode).toBe("home");
    player.vx = 1;
    expect(updateNpcTarget(npc, brain, [player])).toBe(true);
    player.vx = 0;
    updateNpcTarget(npc, brain, [player]);
    expect(brain).toMatchObject({ mode: "chasing", targetId: "p" });
  });

  it("chases a player within the aggro range (center to center)", () => {
    const { npc, brain } = npcAt();
    updateNpcTarget(npc, brain, [testPlayer("a", 500 + DEFAULT_NPC_AGGRO_RANGE, 500)]);
    expect(brain).toMatchObject({ mode: "chasing", targetId: "a" });
  });

  it("ignores players outside the aggro range", () => {
    const { npc, brain } = npcAt();
    updateNpcTarget(npc, brain, [testPlayer("a", 500 + DEFAULT_NPC_AGGRO_RANGE + 1, 500)]);
    expect(brain).toMatchObject({ mode: "home", targetId: null });
  });

  it("uses the aggro range of its own type", () => {
    const npc = testNpc("n", 500, 500, MAP);
    npc.brain!.aggroRange = 200;
    updateNpcTarget(npc, npc.brain!, [testPlayer("a", 700, 500)]);
    expect(npc.brain!.mode).toBe("chasing");
    const near = testNpc("m", 500, 500, MAP);
    near.brain!.aggroRange = 200;
    updateNpcTarget(near, near.brain!, [testPlayer("a", 701, 500)]);
    expect(near.brain!.mode).toBe("home");
  });

  it("chases the nearest player", () => {
    const { npc, brain } = npcAt();
    updateNpcTarget(npc, brain, [testPlayer("far", 580, 500), testPlayer("near", 500, 450)]);
    expect(brain.targetId).toBe("near");
  });

  it("keeps its target, even when another player comes closer", () => {
    const { npc, brain } = npcAt();
    updateNpcTarget(npc, brain, [testPlayer("a", 580, 500)]);
    updateNpcTarget(npc, brain, [testPlayer("a", 580, 500), testPlayer("b", 510, 500)]);
    expect(brain.targetId).toBe("a");
  });

  it("keeps chasing up to the leash range, and returns home beyond it", () => {
    const { npc, brain } = npcAt();
    updateNpcTarget(npc, brain, [testPlayer("a", 550, 500)]);
    updateNpcTarget(npc, brain, [testPlayer("a", 500 + DEFAULT_NPC_LEASH_RANGE, 500)]);
    expect(brain.mode).toBe("chasing");
    updateNpcTarget(npc, brain, [testPlayer("a", 500 + DEFAULT_NPC_LEASH_RANGE + 1, 500)]);
    expect(brain).toMatchObject({ mode: "returning", targetId: null });
  });

  it("uses the leash range of its own type", () => {
    const { npc, brain } = npcAt();
    brain.leashRange = 150;
    updateNpcTarget(npc, brain, [testPlayer("a", 550, 500)]);
    updateNpcTarget(npc, brain, [testPlayer("a", 650, 500)]);
    expect(brain.mode).toBe("chasing");
    updateNpcTarget(npc, brain, [testPlayer("a", 651, 500)]);
    expect(brain.mode).toBe("returning");
  });

  it("returns home when its target is gone (died or left)", () => {
    const { npc, brain } = npcAt();
    updateNpcTarget(npc, brain, [testPlayer("a", 550, 500)]);
    updateNpcTarget(npc, brain, []);
    expect(brain).toMatchObject({ mode: "returning", targetId: null });
  });

  it("does not ignore players while returning", () => {
    const { npc, brain } = npcAt();
    brain.mode = "returning";
    updateNpcTarget(npc, brain, [testPlayer("b", 550, 500)]);
    expect(brain).toMatchObject({ mode: "chasing", targetId: "b" });
  });
});

describe("moveNpc", () => {
  function chasing(npcX: number, npcY: number, player: ReturnType<typeof testPlayer>, map = MAP, speed?: number) {
    const npc = testNpc("n", npcX, npcY, map, speed);
    updateNpcTarget(npc, npc.brain!, [player]);
    return npc;
  }

  it("runs in a straight line towards its target at its speed", () => {
    const player = testPlayer("a", 560, 580);
    const npc = chasing(500, 500, player);
    moveNpc(npc, npc.brain!, 100, [player], [player], MAP); // 15 units
    expect(npc.x).toBeCloseTo(500 + 15 * 0.6);
    expect(npc.y).toBeCloseTo(500 + 15 * 0.8);
  });

  it("uses its own speed", () => {
    const player = testPlayer("a", 590, 500);
    const npc = chasing(500, 500, player, MAP, 50);
    moveNpc(npc, npc.brain!, 1000, [player], [player], MAP);
    expect(npc.x).toBeCloseTo(550);
  });

  it("stops when it touches its target", () => {
    const player = testPlayer("a", 590, 500);
    const npc = chasing(500, 500, player);
    moveNpc(npc, npc.brain!, 1000, [player], [player], MAP);
    expect(npc.x).toBeCloseTo(590 - TOUCH);
    expect(player.x).toBe(590); // players are not pushed
  });

  it("is blocked by other NPCs and slides along them", () => {
    const player = testPlayer("a", 590, 500);
    const npc = chasing(500, 500, player);
    const other = testNpc("o", 530, 505, MAP);
    for (let i = 0; i < 20; i++) moveNpc(npc, npc.brain!, 50, [player], [player, other], MAP);
    expect(Math.hypot(npc.x - other.x, npc.y - other.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
    expect(npc.x).toBeGreaterThan(other.x); // got around it
  });

  it("leaves the terrain it spawned on to chase its target", () => {
    // Dark grass in columns 0..9, grass from column 10 (x = 100).
    const rows = Array.from({ length: 20 }, (_, y) => "d".repeat(10) + "a".repeat(9) + (y === 19 ? "P" : "a"));
    const map = mapFromRows(rows);
    const player = testPlayer("a", 150, 100);
    const npc = chasing(60, 100, player, map);
    for (let i = 0; i < 40; i++) moveNpc(npc, npc.brain!, 50, [player], [player], map);
    expect(npc.x).toBeGreaterThan(10 * TILE_SIZE);
  });

  it("returns home in a straight line and is then at home", () => {
    const npc = testNpc("n", 500, 500, MAP);
    npc.x = 560;
    npc.y = 580;
    npc.brain!.mode = "returning";
    moveNpc(npc, npc.brain!, 100, [], [], MAP); // 15 of 100 units
    expect(npc.x).toBeCloseTo(560 - 15 * 0.6);
    expect(npc.y).toBeCloseTo(580 - 15 * 0.8);
    expect(npc.brain!.mode).toBe("returning");
    moveNpc(npc, npc.brain!, 1000, [], [], MAP);
    expect(npc).toMatchObject({ x: 500, y: 500 });
    expect(npc.brain!.mode).toBe("home");
  });

  it("does not move at home", () => {
    const npc = testNpc("n", 500, 500, MAP);
    moveNpc(npc, npc.brain!, 1000, [], [], MAP);
    expect(npc).toMatchObject({ x: 500, y: 500 });
  });
});

describe("playerSpeedFactor", () => {
  /** An NPC with a slow (25% by default), chasing targetId (or at home when null). */
  function slower(id: string, targetId: string | null, slowPercent = 25) {
    const npc = testNpc(id, 500, 500, MAP);
    npc.brain!.aggroSlowPercent = slowPercent;
    if (targetId) {
      npc.brain!.mode = "chasing";
      npc.brain!.targetId = targetId;
    }
    return npc;
  }

  it("is 1 without NPCs with aggro on the player", () => {
    expect(playerSpeedFactor("a", [])).toBe(1);
    expect(playerSpeedFactor("a", [slower("n", null)])).toBe(1);
    expect(playerSpeedFactor("a", [slower("n", "b")])).toBe(1);
  });

  it("slows the player an NPC has aggro on", () => {
    expect(playerSpeedFactor("a", [slower("n", "a")])).toBeCloseTo(0.75);
  });

  it("multiplies several slows", () => {
    expect(playerSpeedFactor("a", [slower("n", "a"), slower("m", "a")])).toBeCloseTo(0.5625);
  });

  it("ignores NPCs without a slow and NPCs that are returning", () => {
    const returning = slower("r", null);
    returning.brain!.mode = "returning";
    expect(playerSpeedFactor("a", [slower("n", "a", 0), returning])).toBe(1);
  });
});

describe("an NPC that is stuck on its way home", () => {
  /** On its way home to the left, with a ball it cannot pass right in front of it. */
  function stuckNpc() {
    const npc = testNpc("n", 500, 500, MAP);
    npc.x = 600;
    npc.brain!.mode = "returning";
    return { npc, brain: npc.brain!, wall: [{ x: 600 - TOUCH, y: 500, radius: BALL_RADIUS }] };
  }
  const move = (s: ReturnType<typeof stuckNpc>, ms: number, obstacles: typeof s.wall) => {
    for (let t = 0; t < ms; t += 50) moveNpc(s.npc, s.brain, 50, [], obstacles, MAP);
  };

  it("gives up after a second, rests, and goes on when the way is free at its next try", () => {
    const s = stuckNpc();
    move(s, STUCK_GIVE_UP_MS - 50, s.wall);
    expect(s.brain.stuckMs).toBeUndefined();
    move(s, 50, s.wall);
    expect(gaveUp(s.brain)).toBe(true);
    expect(s.brain.stuckMs).toBe(STUCK_RETRY_MS);
    move(s, STUCK_RETRY_MS - 50, []);
    expect(s.npc.x).toBeCloseTo(600);
    move(s, 1000, []);
    expect(s.npc).toMatchObject({ x: 500, y: 500 });
    expect(s.brain.mode).toBe("home");
  });

  it("chases a player right away", () => {
    const s = stuckNpc();
    move(s, STUCK_GIVE_UP_MS, s.wall);
    const player = testPlayer("a", 680, 500);
    updateNpcTarget(s.npc, s.brain, [player]);
    moveNpc(s.npc, s.brain, 50, [player], s.wall, MAP);
    expect(s.npc.x).toBeGreaterThan(600);
    expect(s.brain.stuckMs).toBeUndefined();
  });

  it("starts counting again when it comes closer to home in between", () => {
    const s = stuckNpc();
    move(s, STUCK_GIVE_UP_MS - 200, s.wall);
    moveNpc(s.npc, s.brain, 200, [], [], MAP);
    move(s, STUCK_GIVE_UP_MS - 200, [{ ...s.wall[0], x: s.npc.x - TOUCH }]);
    expect(s.brain.stuckMs).toBeUndefined();
  });

  it("does not rest while nothing is in its way", () => {
    const s = stuckNpc();
    move(s, 400, []);
    expect(s.brain.stuckMs).toBeUndefined();
    expect(s.npc.x).toBeLessThan(560);
  });
});
