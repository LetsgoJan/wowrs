import { describe, it, expect } from "vitest";
import { SPEECH_MS } from "@prymoris/shared";
import { SpeechBubbles, wrapText } from "./speechBubbles";

describe("speech bubbles", () => {
  it("show for 6 seconds, one per NPC: a new one replaces it", () => {
    const b = new SpeechBubbles();
    b.show("npc-1", "Hello", 1000);
    b.show("npc-2", "Hi", 2000);
    b.show("npc-1", "Again", 3000);
    expect(b.visible(3000)).toEqual([
      { npcId: "npc-1", text: "Again" },
      { npcId: "npc-2", text: "Hi" },
    ]);
    expect(b.visible(2000 + SPEECH_MS)).toEqual([{ npcId: "npc-1", text: "Again" }]);
    expect(b.visible(3000 + SPEECH_MS)).toEqual([]);
  });

  it("wrap text into lines that fit", () => {
    const measure = (s: string) => s.length; // one unit per character
    expect(wrapText("Take raw meat from the barrel.", 12, measure)).toEqual(["Take raw", "meat from", "the barrel."]);
    expect(wrapText("Unbelievably long", 5, measure)).toEqual(["Unbelievably", "long"]);
    expect(wrapText("", 10, measure)).toEqual([]);
  });
});
