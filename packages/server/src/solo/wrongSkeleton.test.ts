import { APART_MS, BONES, SOLO_PLACES, countBones, skeletonHealth, skeletonLevel, type Bone } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { SKELETONS } from "./skeletons";
import { Bot, SoloArena, bestAgainst, bonesPlan, gameAt } from "./testSolo";
import { BONE_PART, SKULL_PART } from "./wrongSkeleton";

const ram = (head: number, front: number, back: number, tail: number): Bone[] => [{ kind: "club", level: tail }, { kind: "hooves", level: front }, { kind: "ram", level: head }, { kind: "hooves", level: back }];
const inFight = (skeleton = 0, level = 20, options = {}) => new SoloArena({ boss: "bones", skeleton, levels: [level, level, level, level] }, { level: Math.min(99, level * 3), ...options });
const bone = (solo: SoloArena, socket: number) => solo.bodies.find((b) => b.id === solo.scene.bones!.bones[socket])!;
const shatter = (solo: SoloArena, ...sockets: number[]) => {
  for (const ball of sockets.map((s) => bone(solo, s))) solo.world.damage(ball.id, 1e9);
};

describe("building a skeleton", () => {
  it("uses the bones up, and only with the right ones at the Bone Pit", () => {
    const bones = { ram: { 20: 1 }, hooves: { 20: 1, 6: 1 }, club: { 19: 2 } };
    const game = gameAt("bones", { bones });
    const player = () => game.worldOf("a")!.player("a")!;
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 50) game.tick(50);
    };
    game.buildSkeleton("a", ram(20, 20, 20, 19)); // one of the legs is not there
    game.buildSkeleton("a", [...ram(20, 20, 6, 19).slice(0, 3), { kind: "club", level: 19 }]); // they do not fit together
    const told = game.worldOf("a")!.jobs.takeEvents("a").filter((e) => e.type === "bonePit");
    expect(told).toEqual([{ type: "bonePit", bones, open: false, fits: false }]);
    run(1000);
    expect(countBones(player().bones!)).toBe(5);
    expect(player().crossing).toBeUndefined();

    game.buildSkeleton("a", ram(20, 20, 6, 19));
    run(2000);
    expect(player().bones!.club).toEqual({ 19: 1 });
    expect(countBones(player().bones!)).toBe(1);
    expect(game.takeBattleStates().get("a")!.scene!.bar).toMatchObject({ name: "The Battering Ram", level: skeletonLevel([20, 20, 6, 19]) });
    expect(game.progress("a")!.bones).toEqual({ club: { 19: 1 } });
  });

  it("does not work from far away", () => {
    const game = gameAt("bones", { bones: { ram: { 1: 1 }, hooves: { 6: 2 }, club: { 4: 1 } } });
    const player = game.worldOf("a")!.player("a")!;
    player.y = SOLO_PLACES.bones.y - 400;
    game.buildSkeleton("a", ram(1, 6, 6, 4));
    for (let i = 0; i < 40; i++) game.tick(50);
    expect(countBones(player.bones!)).toBe(4);
  });
});

describe("the Wrong Skeleton", () => {
  it("has four bones with their own health, element and style", () => {
    const solo = inFight(1);
    solo.watch(50);
    for (const [socket, kind] of SKELETONS[1].bones.entries()) {
      const { element, style } = BONES[kind];
      expect(bone(solo, socket)).toMatchObject({ element, style, level: 60, maxHealth: Math.round(skeletonHealth(60) * BONE_PART) });
    }
    expect(solo.scene.bar.left).toBeCloseTo(1, 2);
  });

  it("falls apart when two are broken, gets up the wrong way, and is a skull in the end", () => {
    for (const skeleton of SKELETONS.keys()) {
      const solo = inFight(skeleton);
      solo.watch(3000);
      shatter(solo, 1);
      expect(solo.scene.bones!.stage).toBe(0);
      const head = bone(solo, 0);
      shatter(solo, 3);
      expect(solo.scene.bones!.stage).toBe(1);
      // While it lies in pieces nothing hurts it.
      expect(head.ward!.untouchable).toBe(true);
      solo.watch(APART_MS + 100);
      expect(solo.scene.bones!.stage).toBe(2);
      expect(bone(solo, 0)).toBe(head);
      expect(bone(solo, 1).health).toBeCloseTo(bone(solo, 1).maxHealth / 2, 0);
      expect(solo.scene.bar.left).toBeCloseTo(0.66, 1);
      solo.watch(12_000);
      shatter(solo, 0, 1, 2, 3);
      expect(solo.scene.bar.left).toBeCloseTo(SKULL_PART, 2);
      solo.watch(5000);
      expect(Object.keys(solo.scene.bones!.loose).length).toBeGreaterThan(5);
      shatter(solo, 0);
      expect(solo.won).toBe(true);
      expect(solo.bodies).toEqual([]);
    }
  });

  it("hits harder with a higher level", () => {
    const lost = (level: number) => {
      const solo = inFight(0, level);
      let most = 0;
      solo.watch(15_000, () => (most = Math.max(most, solo.player!.maxHealth - solo.player!.health)));
      let sum = 0;
      const player = solo.player!;
      solo.run(20_000, () => {
        sum = Math.max(sum, player.maxHealth - player.health);
        player.health = player.maxHealth;
      });
      return sum;
    };
    expect(lost(30)).toBeGreaterThan(lost(10) * 2);
  });

  it("asks for the element and style that beat the bone", () => {
    expect(bestAgainst(BONES.ram)).toEqual({ element: "ice", style: "magic" });
    expect(bestAgainst(BONES.thorn)).toEqual({ element: "fire", style: "melee" });
    expect(bestAgainst(BONES.worm)).toEqual({ element: "lava", style: "ranged" });
  });

  it("can be beaten by who dodges and brought potions, and the first one is the easiest", () => {
    const play = (skeleton: number, seed: number) => {
      const solo = inFight(skeleton, 20, { seed, potions: skeleton === 0 ? 2 : 10 });
      return solo.play(new Bot(solo, bonesPlan)).won;
    };
    expect([1, 2].map((seed) => play(0, seed))).toEqual([true, true]);
    for (const skeleton of [2, 3]) expect([1, 2].some((seed) => play(skeleton, seed))).toBe(true);
    const still = inFight(0);
    still.run(120_000);
    expect(still.player).toBeUndefined();
  });
});
