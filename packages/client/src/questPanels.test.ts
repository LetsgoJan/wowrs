import { describe, it, expect } from "vitest";
import type { QuestView } from "@wowrs/shared";
import { questLogBlocks } from "./questPanels";

const quest: QuestView = {
  id: "drownedBell",
  title: "The Drowned Bell",
  step: 2,
  steps: 10,
  stepTitle: "Five Doors",
  objective: "Knock on the doors.",
  tasks: [
    { text: "The baker's house", done: true },
    { text: "The widow's house", done: false },
  ],
  clues: [{ title: "Logbook page", text: "First the Moon." }],
  done: false,
  finished: ["A Light in the Window"],
  glowing: [],
  bellHangs: false,
  ending: null,
};

describe("the quest log", () => {
  it("shows the step, its tasks, the clues and the finished steps", () => {
    expect(questLogBlocks([quest])).toEqual([
      { kind: "title", text: "The Drowned Bell" },
      { kind: "heading", text: "Step 2 of 10: Five Doors" },
      { kind: "text", text: "Knock on the doors." },
      { kind: "doneTask", text: "The baker's house" },
      { kind: "task", text: "The widow's house" },
      { kind: "heading", text: "Clues" },
      { kind: "clue", text: "Logbook page\nFirst the Moon." },
      { kind: "heading", text: "Finished" },
      { kind: "finished", text: "A Light in the Window" },
    ]);
  });

  it("tells where to begin without quests, and that a quest is done", () => {
    expect(questLogBlocks([])[0].text).toContain("fishing village");
    expect(questLogBlocks([{ ...quest, done: true, tasks: [], clues: [] }])[1]).toEqual({ kind: "heading", text: "Done" });
  });
});
