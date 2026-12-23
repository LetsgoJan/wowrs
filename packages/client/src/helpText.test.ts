import { describe, it, expect } from "vitest";
import { COMBAT_STYLES, ELEMENTS, NPC_TYPES, STRONG_DAMAGE_MULTIPLIER, STYLE_BONUS, elementDamageMultiplier, styleDamageMultiplier } from "@wowrs/shared";
import { isAncientBoss } from "./ancientBoss";
import { CREATURE_PLACES, HELP_TOPICS, SUMMARY_PLACES, direction, elementCircle, specials, styleCircle } from "./helpText";
import { npcDrawing } from "./npcSprites";

describe("the summary", () => {
  it("shows all elements in a circle in which each is strong against the next", () => {
    const circle = elementCircle();
    expect([...circle].sort()).toEqual([...ELEMENTS].sort());
    circle.forEach((e, i) => expect(elementDamageMultiplier(e, circle[(i + 1) % circle.length])).toBe(STRONG_DAMAGE_MULTIPLIER));
  });

  it("shows all combat styles in a circle in which each deals more damage to the next", () => {
    const circle = styleCircle();
    expect([...circle].sort()).toEqual([...COMBAT_STYLES].sort());
    circle.forEach((s, i) => expect(styleDamageMultiplier(s, circle[(i + 1) % circle.length])).toBe(STYLE_BONUS));
  });

  it("tells where to go from which level, up to the final boss, with creatures that exist", () => {
    expect(SUMMARY_PLACES.map((p) => `${p.level} ${p.place}`)).toEqual(["1+ Around the town", "20+ Driftmoor Coast", "30+ Frelyord", "40+ The mountains", "60+ Final boss"]);
    for (const { npc } of SUMMARY_PLACES) expect(isAncientBoss({ name: npc }) || npcDrawing(npc) !== undefined).toBe(true);
  });
});

describe("the topics", () => {
  const topic = (title: string) => JSON.stringify(HELP_TOPICS.find((t) => t.title === title)!.blocks);

  it("have different titles, and rows as long as the head of their table", () => {
    expect(new Set(HELP_TOPICS.map((t) => t.title)).size).toBe(HELP_TOPICS.length);
    for (const { blocks } of HELP_TOPICS) {
      expect(blocks.length).toBeGreaterThan(0);
      for (const b of blocks) if (typeof b === "object" && "table" in b) for (const row of b.table.rows) expect(row).toHaveLength(b.table.head.length);
    }
    expect(JSON.stringify(HELP_TOPICS)).not.toMatch(/undefined|NaN|\[object/);
  });

  it("fill in the numbers of the game rules", () => {
    expect(topic("Health and dying")).toContain("After 3 seconds without damage you get 5%");
    expect(topic("Levels and XP")).toContain("A new player has 100.");
    expect(topic("Spells and altars")).toMatch(/"Earth"},"West"/);
  });

  it("have every creature once, with what is special about it", () => {
    expect(CREATURE_PLACES.flatMap((p) => p.types.map((t) => t.name)).sort()).toEqual(NPC_TYPES.map((t) => t.name).sort());
    const special = (name: string) => specials(NPC_TYPES.find((t) => t.name === name)!);
    expect(special("Goblin")).toBe("");
    expect(special("Yeti")).toContain("freezes you for 1 s");
    expect(special("Dragon")).toMatch(/everybody.*Switches between fire and lava every 3 s.*Burns/);
  });

  it("name directions as on the screen, where down is south", () => {
    expect([direction(1, 0), direction(0, 5), direction(0, -5), direction(-3, 0), direction(-4, -4), direction(4, 4)]).toEqual(["east", "south", "north", "west", "north-west", "south-east"]);
  });
});
