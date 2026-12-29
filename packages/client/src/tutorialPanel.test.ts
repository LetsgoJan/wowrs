import { describe, expect, it } from "vitest";
import { loadTutorialCollapsed, saveTutorialCollapsed, tutorialHeading } from "./tutorialPanel";

describe("the tutorial task list", () => {
  it("its title counts the tasks that are done", () => {
    expect(tutorialHeading({ newcomer: "trial" })).toBe("Prove yourself (0/1)");
    expect(tutorialHeading({ newcomer: "road" })).toBe("Prove yourself (1/2)");
  });

  it("the browser remembers whether it is collapsed; without storage it is expanded", () => {
    const items = new Map<string, string>();
    const storage = () => ({ getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) });
    expect(loadTutorialCollapsed(storage)).toBe(false);
    saveTutorialCollapsed(storage, true);
    expect(loadTutorialCollapsed(storage)).toBe(true);
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadTutorialCollapsed(blocked)).toBe(false);
    expect(() => saveTutorialCollapsed(blocked, true)).not.toThrow();
  });
});
