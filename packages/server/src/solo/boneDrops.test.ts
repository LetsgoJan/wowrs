import { BONE_KINDS, NPC_TYPES, type ServerMessage } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { BoneDrops } from "./boneDrops";
import { BONE_FROM, SKELETONS, boneOf, skeletonOf } from "./skeletons";

const npc = (name: string, level: number) => ({ name, level }) as Ball;
function drops(roll: () => number) {
  const told: ServerMessage[] = [];
  const quest = new BoneDrops({ random: roll, tell: (_id: string, message: ServerMessage) => void told.push(message) } as unknown as QuestWorld);
  return { quest, told };
}

describe("bones that creatures leave", () => {
  it("go straight to the bone bank, with the kind and the level of the creature", () => {
    const { quest, told } = drops(() => 0);
    const player = { id: "a" } as Ball;
    quest.defeated(npc("Wolf", 27), [player]);
    quest.defeated(npc("Wolf", 27), [player]);
    quest.defeated(npc("Crab", 19), [player]);
    expect(player.bones).toEqual({ jaw: { 27: 2 }, club: { 19: 1 } });
    expect(told.at(-1)).toEqual({ type: "bonePit", bones: player.bones, open: false });
  });

  it("are left once in fifty times, and not by everybody", () => {
    let n = 0;
    const { quest } = drops(() => (n++ % 100) / 100);
    const player = { id: "a" } as Ball;
    for (let i = 0; i < 100; i++) quest.defeated(npc("Wolf", 27), []);
    expect(n).toBe(0);
    for (let i = 0; i < 100; i++) quest.defeated(npc("The Tide Hermit", 50), [player]);
    expect(player.bones).toBeUndefined();
  });

  it("are not left for a player that gets no XP from the creature any more", () => {
    const { quest, told } = drops(() => 0);
    const player = { id: "a" } as Ball;
    quest.defeated({ ...npc("Wolf", 27), xpFighters: new Map([["a", { name: "Alice", factor: 0 }]]) }, [player]);
    expect(player.bones).toBeUndefined();
    expect(told).toEqual([]);
  });

  it("come from every creature that comes back, but the Giant, one kind each", () => {
    const names = BONE_KINDS.flatMap((kind) => BONE_FROM[kind]);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(names)).toEqual(new Set(NPC_TYPES.map((t) => t.name).filter((n) => n !== "Giant")));
    expect(boneOf("Crab")).toBe("club");
    expect(boneOf("Giant")).toBeNull();
  });
});

describe("which bones fit together", () => {
  it("does not depend on their order", () => {
    for (const [skeleton, { bones }] of SKELETONS.entries()) {
      const made = bones.map((kind, i) => ({ kind, level: i + 1 }));
      expect(skeletonOf(made)).toEqual({ skeleton, levels: [1, 2, 3, 4] });
      expect(skeletonOf([...made].reverse())?.skeleton).toBe(skeleton);
    }
  });

  it("only knows the right ones", () => {
    const of = (...kinds: (typeof BONE_KINDS)[number][]) => skeletonOf(kinds.map((kind) => ({ kind, level: 1 })));
    expect(of("ram", "hooves", "club", "club")).toBeNull();
    expect(of("jaw", "wings", "spring")).toBeNull();
    expect(of("ram", "hooves", "hooves", "club", "club")).toBeNull();
  });
});
