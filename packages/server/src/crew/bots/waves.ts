import { FUSE_SPEED, type CrewPoint } from "@prymoris/shared";
import { far } from "../crewJob";
import type { TwoWaves } from "../twoWaves";
import type { Bot } from "./bot";
import type { Skill } from "./index";

interface Plan {
  ore: CrewPoint[];
  charges: { hole: number; seconds: number }[];
}
const plans = new WeakMap<TwoWaves, Plan>();

/** The holes and the difference in fuses with the most ore on the split; `lazy`: always fuses as short as can be. */
function planFor(job: TwoWaves, skill: Skill): Plan {
  const known = plans.get(job);
  if (known && known.ore === job.ore) return known;
  let best: Plan["charges"] = [{ hole: 0, seconds: 0 }, { hole: 1, seconds: 0 }];
  let most = -1;
  const ore = job.ore.filter((_, i) => i % 2 === 0);
  for (let a = 0; a < job.holes.length; a++) {
    for (let b = a + 1; b < job.holes.length; b++) {
      for (let d = -1.4; d <= 1.41; d += skill === "lazy" ? 1.4 : 0.05) {
        if (skill === "lazy" && Math.abs(d) > 0.1) continue;
        const charges = [{ hole: a, seconds: Math.max(0, d) }, { hole: b, seconds: Math.max(0, -d) }];
        const on = ore.filter((at) => {
          const [first, second] = job.arrivals(at, charges);
          return second - first < 0.09;
        }).length;
        if (on > most) [most, best] = [on, charges];
      }
    }
  }
  const plan = { ore: job.ore, charges: best };
  plans.set(job, plan);
  return plan;
}

/** Good: finds the right holes and fuses, and lays them a bit too long or short. Lazy: the best holes, without a fuse. */
export function wavesBot(job: TwoWaves, id: string, skill: Skill, random: () => number): Bot {
  let seam: CrewPoint[] | null = null;
  let error = 0;
  let readAt = 0;
  let pressed = false;
  let away = 0;
  return {
    act(me, now) {
      if (pressed) {
        pressed = false;
        return { key: false };
      }
      if (job.lit !== null) return { to: null };
      const plan = planFor(job, skill);
      if (seam !== job.ore) {
        seam = job.ore;
        // A person reads the seam first, and does not see the difference exactly.
        readAt = now + 2500;
        error = (random() + random() - 1) * 0.16;
      }
      if (now < readAt) return { to: null };
      // The first two of the crew each take the hole that is nearest for them together.
      const two = job.crew.slice(0, 2);
      const at = (i: number) => job.holes[plan.charges[i].hole];
      const cross = far(two[0], at(0)) + far(two[1] ?? two[0], at(1)) > far(two[0], at(1)) + far(two[1] ?? two[0], at(0));
      const fuse = job.fuses.get(id);
      const place = two.findIndex((p) => p.id === id);
      if (place < 0) return { to: null }; // more than two charges only spoil it
      const loaded = fuse ? plan.charges.find((c) => c.hole === fuse.hole) : undefined;
      const taken = [...job.fuses].find(([player]) => player !== id)?.[1].hole;
      const charge = loaded ?? (taken !== undefined ? plan.charges.find((c) => c.hole !== taken)! : plan.charges[cross ? 1 - place : place]);
      const hole = job.holes[charge.hole];
      // Loading and cutting take a bit of fuse too: both have at least this much.
      const length = (charge.seconds + 0.17 + (charge.seconds > 0 ? error : 0)) * FUSE_SPEED;
      if (!fuse) {
        if (far(me, hole) > 30) return { to: hole };
        pressed = true;
        away = Math.atan2(job.size.height / 2 - hole.y, job.size.width / 2 - hole.x);
        return { to: null, key: true };
      }
      if (fuse.cut) return { to: null };
      if (fuse.length < length - 8) return { to: { x: me.x + Math.cos(away) * 80, y: me.y + Math.sin(away) * 80 } };
      pressed = true;
      return { to: null, key: true };
    },
  };
}
