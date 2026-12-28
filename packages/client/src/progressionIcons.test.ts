import { expect, it } from "vitest";
import { ITEM_TYPES, NO_MATCHES, emptyStyleXp, progressionTree, type PlainItem, type ProgressionNode } from "@prymoris/shared";
import { drawProgressionIcon } from "./progressionIcons";

/** A canvas that accepts everything. */
const canvas = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }) as CanvasRenderingContext2D;

it("has a picture for every node of the board, except the steps", () => {
  // With the secrets: all of them are found.
  const feats = Object.fromEntries(["place:Pirate Outpost", "place:Dragon's Nest", "item:giantsRing"].map((id) => [id, 1]));
  const wrong: string[] = [];
  const check = (n: ProgressionNode) => {
    if (n.kind === "step" ? n.icon !== undefined : !n.icon || !drawProgressionIcon(canvas, n.icon)) wrong.push(`${n.name}: ${n.icon}`);
    if (n.icon?.startsWith("item:") && !ITEM_TYPES.includes(n.icon.slice(5) as PlainItem)) wrong.push(n.icon);
    n.kids.forEach(check);
  };
  for (const f of [{}, feats]) check(progressionTree({ styleXp: emptyStyleXp(), counts: {}, feats: f, tutorial: {}, quest: "none", spells: [], teleport: false, bankSlots: 0, arena: null, matches: NO_MATCHES }));
  expect(wrong).toEqual([]);
  expect(drawProgressionIcon(canvas, "pic:nothing")).toBe(false);
});
