import { describe, expect, it } from "vitest";
import { loadTutorialCollapsed, saveTutorialCollapsed, tutorialHeading } from "./tutorialPanel";

describe("the tutorial task list", () => {
  it("its title counts the tasks that are done", () => {
    expect(tutorialHeading({}, false)).toBe("Explore the world (0/7)");
    expect(tutorialHeading({ fishing: { made: 5, handedIn: 5 }, mining: { made: 5, handedIn: 4 } }, false)).toBe("Explore the world (1/7)");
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
