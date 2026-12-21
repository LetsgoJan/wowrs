import { describe, expect, it } from "vitest";
import { tutorialHeading } from "./tutorialPanel";

describe("the tutorial task list", () => {
  it("its title counts the tasks that are done", () => {
    expect(tutorialHeading({})).toBe("Explore the world (0/7)");
    expect(tutorialHeading({ fishing: { made: 5, handedIn: 5 }, mining: { made: 5, handedIn: 4 } })).toBe("Explore the world (1/7)");
  });
});
