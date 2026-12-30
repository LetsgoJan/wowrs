import type { WhipScene } from "@prymoris/shared";
import { expect, it } from "vitest";
import { CrewBuffer } from "./crewBuffer";

const scene = (xp: number): WhipScene => ({ job: "whip", crew: ["a", "b"], tempo: 3, xp, startsAt: 0, news: null, lines: [], skaters: [], ropes: [] });

it("shows the last scene before a time, and how far it is to the next one", () => {
  const buffer = new CrewBuffer();
  expect(buffer.at(0)).toBeNull();
  buffer.push(1000, scene(1));
  buffer.push(1050, scene(2));
  // Nothing changed for a while: the way to the next one is only the last tick.
  buffer.push(2000, scene(3));
  expect(buffer.at(1025)).toMatchObject({ scene: { xp: 1 }, next: { xp: 2 }, k: 0.5 });
  expect(buffer.at(1500)).toMatchObject({ scene: { xp: 2 }, k: 0 });
  expect(buffer.at(1975)).toMatchObject({ scene: { xp: 2 }, next: { xp: 3 }, k: 0.5 });
  expect(buffer.at(3000)).toMatchObject({ scene: { xp: 3 }, k: 0 });
  buffer.clear();
  expect(buffer.at(3000)).toBeNull();
});
