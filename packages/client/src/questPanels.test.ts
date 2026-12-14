import { describe, it, expect } from "vitest";
import type { QuestView } from "@wowrs/shared";
import { questLogBlocks } from "./questPanels";

const quest: QuestView = {
  id: "drownedBell",
  title: "The Drowned Bell",
  journal: ["Somebody lost a bell.", "It was not me."],
  clues: [{ title: "Logbook page", text: "First the Moon." }],
  done: false,
  glowing: [],
  bellHangs: false,
  bellInCircle: false,
  piratesAsleep: false,
  ending: null,
};

describe("the quest log", () => {
  it("shows what the player knows, and the clues", () => {
    expect(questLogBlocks([quest])).toEqual([
      { kind: "title", text: "The Drowned Bell" },
      { kind: "text", text: "Somebody lost a bell." },
      { kind: "text", text: "It was not me." },
      { kind: "heading", text: "Clues" },
      { kind: "clue", text: "Logbook page\nFirst the Moon." },
    ]);
  });

  it("tells where to begin without quests, and that a quest is done", () => {
    expect(questLogBlocks([])[0].text).toContain("pirate");
    expect(questLogBlocks([{ ...quest, done: true, clues: [] }])[1]).toEqual({ kind: "heading", text: "Done" });
  });
});
