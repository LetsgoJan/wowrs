import { expect, it } from "vitest";
import { TOWN_MAP } from "./maps";
import { obstaclesNear } from "./obstacles";
import { mapObstacles } from "./workObjects";

it("finds the same obstacles as a look at all of them, in the same order", () => {
  const all = mapObstacles(TOWN_MAP);
  for (let k = 0; k < 400; k++) {
    const o = all[(k * 37) % all.length];
    const ball = { x: o.x + ((k * 71) % 500) - 250, y: o.y + ((k * 53) % 500) - 250, radius: 10 };
    const reach = (k % 4) * 90;
    const range = ball.radius + reach + 100;
    const expected = all.filter((c) => Math.abs(c.x - ball.x) <= range + c.radius && Math.abs(c.y - ball.y) <= range + c.radius);
    expect(obstaclesNear(ball, reach, all)).toEqual(expected);
  }
});

it("puts what moves first, and leaves out what is far away", () => {
  const [near, far, fixed] = [{ x: 50, y: 0, radius: 10 }, { x: 900, y: 0, radius: 10 }, { x: -60, y: 0, radius: 10 }];
  expect(obstaclesNear({ x: 0, y: 0, radius: 10 }, 5, [fixed], [far, near])).toEqual([near, fixed]);
});
