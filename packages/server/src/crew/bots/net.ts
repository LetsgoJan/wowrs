import type { CrewPoint } from "@prymoris/shared";
import { far, towards } from "../crewJob";
import type { Fish, LongNet } from "../longNet";
import type { Bot } from "./bot";
import type { Skill } from "./index";

interface Plan {
  phase: "around" | "drive" | "close";
  a: number;
  school: number;
  since: number;
}
const plans = new WeakMap<LongNet, Plan>();

const middle = (fish: readonly Fish[]): CrewPoint => ({ x: fish.reduce((s, f) => s + f.x, 0) / fish.length, y: fish.reduce((s, f) => s + f.y, 0) / fish.length });

/**
 * Good: the crew takes the net around the school that has the most of the order, drives past it, and closes in front of it.
 * Lazy: opens the net and walks back together, wherever they are.
 */
export function netBot(job: LongNet, id: string, skill: Skill): Bot {
  let opened = false;
  return {
    act(_me, now) {
      const crew = job.crew;
      const i = crew.findIndex((p) => p.id === id);
      const side = crew.length < 2 ? 0 : (i / (crew.length - 1)) * 2 - 1;
      const [first, last] = [crew[0], crew[crew.length - 1]];
      if (skill === "lazy") {
        const centre = { x: job.size.width / 2, y: job.size.height / 2 };
        if (far(first, last) > 330) opened = true;
        if (far(first, last) < 45) opened = false;
        return { to: opened ? { x: centre.x + side * 8, y: centre.y } : { x: centre.x + side * 180, y: centre.y - 60 * (1 - Math.abs(side)) } };
      }
      const schools = [0, 1, 2].map((school) => job.fish.filter((f) => f.school === school));
      const worth = (school: number) => {
        const at = middle(schools[school]);
        const near = schools[school].filter((f) => far(f, at) < 130);
        const got = near.filter((f) => f.kind === job.order.kind).length;
        const wrong = near.filter((f) => f.kind === job.order.without).length;
        return Math.min(got, job.order.count) * (job.order.kind === "silver" ? 1 : 2) - 0.4 * wrong - far(at, middleOf(first, last)) / 250;
      };
      let plan = plans.get(job);
      if (!plan || now - plan.since > 9000 || (plan.phase === "close" && far(first, last) < 45)) {
        const school = [0, 1, 2].sort((a, b) => worth(b) - worth(a))[0];
        plan = { phase: "around", school, a: towards(middleOf(first, last), middle(schools[school])), since: now };
        plans.set(job, plan);
      }
      const at = middle(schools[plan.school]);
      // Along the way (forward) and to the side, as seen from the school.
      const place = (forward: number, aside: number): CrewPoint => ({
        x: Math.max(20, Math.min(job.size.width - 20, at.x + Math.cos(plan.a) * forward - Math.sin(plan.a) * aside)),
        y: Math.max(20, Math.min(job.size.height - 20, at.y + Math.sin(plan.a) * forward + Math.cos(plan.a) * aside)),
      });
      const all = (forward: number, aside: number) => crew.every((p, k) => far(p, place(forward - (1 - Math.abs((k / (crew.length - 1)) * 2 - 1)) * 120, ((k / (crew.length - 1)) * 2 - 1) * aside)) < 45);
      const bend = (1 - Math.abs(side)) * 120;
      // Tight when there may be no gold: it jumps out.
      const width = job.order.without === "gold" ? 250 : 130;
      if (plan.phase === "around" && all(-60, 165)) plan.phase = "drive";
      if (plan.phase === "drive" && all(110, width)) plan.phase = "close";
      if (plan.phase === "around") return { to: place(-60 - bend, side * 165) };
      if (plan.phase === "drive") return { to: place(130 - bend * 2, side * width) };
      return { to: middleOf(first, last) };
    },
  };
}

const middleOf = (a: CrewPoint, b: CrewPoint): CrewPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
