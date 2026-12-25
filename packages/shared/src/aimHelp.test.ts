import { describe, expect, it } from "vitest";
import { closestTarget } from "./aimHelp";
import { parseMap } from "./map";
import { NPC_TYPES } from "./npcs";
import type { BallState } from "./protocol";

/** 60 x 40 tiles of grass, with this in column 24 (x 240-249) from the second row on. */
const field = (column = "g") => parseMap(60, 40, "P" + "g".repeat(59) + ("g".repeat(24) + column + "g".repeat(35)).repeat(39));
const map = field();
const me = { x: 200, y: 200, radius: 10 };
const npc = (id: string, x: number, more: Partial<BallState> = {}) =>
  ({ id, name: "Goblin", x, y: 200, radius: 10, isNpc: true, friendly: false, health: 10, ...more }) as BallState;
const target = (balls: BallState[], style: "melee" | "ranged" | "magic" = "ranged", on = map) => closestTarget(on, me, style, {}, balls)?.id ?? null;

describe("the aiming help", () => {
  it("chooses the closest NPC, on any side", () => {
    expect(target([npc("far", 330), npc("near", 100), npc("farther", 400)])).toBe("near");
    expect(target([])).toBeNull();
  });

  it("only one within the range of the combat style", () => {
    const at = (x: number) => [npc("a", x)];
    expect([target(at(245), "melee"), target(at(255), "melee")]).toEqual(["a", null]);
    expect([target(at(470), "ranged"), target(at(480), "ranged")]).toEqual(["a", null]);
    expect([target(at(435), "magic"), target(at(445), "magic")]).toEqual(["a", null]);
  });

  it("never a player, or an NPC that cannot be hurt now", () => {
    const others = [{ isNpc: false }, { friendly: true }, { shielded: true }, { evading: true }, { health: 0 }];
    expect(target(others.map((more, i) => npc(`${i}`, 230, more)))).toBeNull();
  });

  it("not an NPC that spares who wears its item", () => {
    const type = NPC_TYPES.find((t) => t.spares)!;
    const giant = npc("giant", 240, { name: type.name });
    expect(closestTarget(map, me, "ranged", {}, [giant])).toBe(giant);
    expect(closestTarget(map, me, "ranged", { ring: type.spares }, [giant])).toBeNull();
  });

  it("not one behind a wall, but one farther away in the open", () => {
    expect(target([npc("behind", 280), npc("open", 100)], "ranged", field("r"))).toBe("open");
  });
});
