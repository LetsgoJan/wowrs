import { describe, expect, it } from "vitest";
import { BOSS_RESPAWN_MS, MAX_NPC_RESPAWN_MS, MIN_NPC_RESPAWN_MS } from "./constants";
import { isBoss } from "./bosses";
import { NPC_TYPES, npcRespawnMs } from "./npcs";

const respawnMs = (name: string) => npcRespawnMs(NPC_TYPES.find((t) => t.name === name)!);

describe("npcRespawnMs", () => {
  it("is 0.6 seconds per level", () => {
    expect(respawnMs("Goblin")).toBe(12_000); // level 20
    expect(respawnMs("Mountain Goat")).toBe(24_000); // level 40
    expect(respawnMs("Kraken")).toBe(54_600); // level 91
  });

  it("is at least 5 seconds and at most a minute", () => {
    expect(respawnMs("Baby Goblin")).toBe(MIN_NPC_RESPAWN_MS);
    expect(respawnMs("Giant")).toBe(MAX_NPC_RESPAWN_MS);
  });

  it("never gets shorter for a higher level, except for bosses", () => {
    const byLevel = NPC_TYPES.filter((t) => !isBoss(t.name)).sort((a, b) => a.stats.level! - b.stats.level!);
    const times = byLevel.map(npcRespawnMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("is short for the Dragon, in spite of its level", () => {
    expect(respawnMs("Dragon")).toBe(BOSS_RESPAWN_MS);
  });
});
