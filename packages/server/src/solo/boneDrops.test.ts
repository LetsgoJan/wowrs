import { NPC_TYPES, leavesBones, type ServerMessage } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { BoneDrops } from "./boneDrops";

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
    expect(NPC_TYPES.filter((t) => leavesBones(t.name)).length).toBeGreaterThan(60);
  });
});
