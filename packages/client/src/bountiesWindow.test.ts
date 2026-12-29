import { describe, it, expect } from "vitest";
import { bountyText } from "./bountiesWindow";

const spawns = (n: number) => Array.from({ length: n }, (_, i) => `town:${i},0`);

describe("the bounties window", () => {
  it("shows how far the bounty is, where to hunt and what it gives", () => {
    const text = bountyText({ npc: "Mountain Goat", difficulty: "normal", spawns: spawns(4) });
    expect([text.title, text.kills, text.goal]).toEqual(["Mountain Goats (normal)", 4, 10]);
    expect(text.lines).toEqual([
      "You find them in Stonecrown and The Great Plain.",
      "Each one counts only once: look for another one every time.",
      "Reward: 650 coins, and 325 extra XP for every one that counts.",
      "When it is done you also have a chance of 1 in 25 to get a talisman.",
    ]);
  });

  it("asks for fewer of a rare kind, that may count again", () => {
    const text = bountyText({ npc: "Kraken", difficulty: "hard", spawns: spawns(1) });
    expect([text.title, text.kills, text.goal]).toEqual(["Krakens (hard)", 1, 5]);
    expect(text.lines[1]).toBe("There are only a few: the same one may count again when it is back.");
    expect(text.lines[2]).toBe("Reward: 8,100 coins, and 4,050 extra XP for every one that counts.");
  });

  it("sends the player to the Captain when it is done, and without a bounty", () => {
    expect(bountyText({ npc: "Mountain Goat", difficulty: "normal", spawns: spawns(10) }).lines).toEqual(["Done! Collect your 650 coins from the Captain in the barracks."]);
    expect(bountyText(null)).toMatchObject({ title: "No bounty", kills: null });
    expect(bountyText(null).lines[0]).toContain("The Captain in the barracks");
  });
});
