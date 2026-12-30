import { describe, it, expect } from "vitest";
import { BONES, COMBAT_STYLES, ELEMENTS, ITEM_TYPES, NPC_TYPES, STRONG_DAMAGE_MULTIPLIER, STYLE_BONUS, elementDamageMultiplier, equipmentSlotOf, styleDamageMultiplier, elementCircle, MAPS, npcStyle } from "@prymoris/shared";
import { isAncientBoss } from "./ancientBoss";
import { CREATURE_PLACES, HELP_TOPICS, SUMMARY_PLACES, direction, specials, styleCircle } from "./helpText";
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

  it("show all equipment with its drop rate, except a secret: the Giant's Ring", () => {
    const equipment = topic("Equipment");
    const SECRET: readonly string[] = ["giantsRing"];
    for (const item of SECRET) expect(JSON.stringify(HELP_TOPICS), item).not.toContain(item);
    for (const item of ITEM_TYPES.filter((i) => equipmentSlotOf(i) && !SECRET.includes(i))) expect(equipment, item).toContain(`{"item":"${item}"}`);
    expect(equipment).not.toMatch(/giantsRing|Giant's Ring/);
    expect(equipment).toContain('"+10% water damage"');
    for (const row of ['["Easy","1% (1 in 100)"]', '["Normal","4% (1 in 25)"]', '["Hard","20% (1 in 5)"]']) expect(equipment).toContain(row);
    for (const { name } of NPC_TYPES) expect(equipment).toContain(`"text":"${name}"`);
    expect(equipment).toContain('"text":"Baby Goblin"},"1",{"icon":{"element":"earth"},"text":"Earth"},"0.2%"');
    expect(equipment).toContain('"text":"Dragon"},"120",{"icon":{"element":"fire"},"text":"Fire or Lava"},"24%"');
  });

  it("have every creature once, with what is special about it", () => {
    expect(CREATURE_PLACES.flatMap((p) => p.types.map((t) => t.name)).sort()).toEqual(NPC_TYPES.map((t) => t.name).sort());
    const special = (name: string) => specials(NPC_TYPES.find((t) => t.name === name)!);
    expect(special("Goblin")).toBe("");
    expect(special("Yeti")).toContain("freezes you for 1.5 s");
    expect(special("Dragon")).toMatch(/everybody.*Switches between fire and lava every 3 s.*Burns/);
  });

  it("tell for every job where its place lies, as it is on the map", () => {
    const at = (type: string) => MAPS.town.markers.find((m) => m.type === type)!;
    const town = at("playerSpawn");
    const side = (type: string) => (at(type).tileX < town.tileX ? "west" : "east");
    expect(topic("Jobs")).toContain(`The pier, ${side("fisherSpawn")} of the town`);
    expect(topic("Jobs")).toContain(`The woodcutter's hut, ${side("woodcutterSpawn")} of the town`);
    for (const type of ["minerSpawn", "iceSawyerSpawn"]) expect(at(type).tileY).toBeLessThan(town.tileY);
  });

  it("show the combat style of every creature", () => {
    const creatures = topic("Creatures");
    for (const t of NPC_TYPES) expect(creatures, t.name).toMatch(new RegExp(`"text":"${t.name}"},{"icon":{"element":"\\w+"},"text":"[^"]+"},{"icon":{"style":"${npcStyle(t)}"}`));
  });

  it("keep the secrets: the pets, and which bones there are at the Bone Pit", () => {
    expect(JSON.stringify(HELP_TOPICS)).not.toMatch(/\bpets?\b/i);
    for (const { name } of Object.values(BONES)) if (name !== "Claws" && name !== "Club") expect(topic("Bosses to fight alone")).not.toContain(name);
    expect(topic("Bosses to fight alone")).toMatch(/The Tide Hermit.*The Wrong Skeleton.*The Living Wire.*The Stopped Hour.*The Battering Ram/);
  });

  it("name directions as on the screen, where down is south", () => {
    expect([direction(1, 0), direction(0, 5), direction(0, -5), direction(-3, 0), direction(-4, -4), direction(4, 4)]).toEqual(["east", "south", "north", "west", "north-west", "south-east"]);
  });
});
