import type { CrewPoint } from "@prymoris/shared";
import type { Backburn } from "../backburn";
import { far, towards } from "../crewJob";
import type { Bot } from "./bot";
import type { Skill } from "./index";

/** The torch burns a ring around a hut from this far, while the fan keeps the fire away from it. */
const RING = 64;

interface Plan {
  hut: number;
  phase: "go" | "ring" | "wait";
  turned: number;
  last: number;
  at: number;
}
const plans = new WeakMap<Backburn, Plan>();

/** Good: hut by hut, a ring of fire around it with the fan inside, then the rest. Lazy: the torch lights everything, the fan stands still. */
export function backburnBot(job: Backburn, skill: Skill): Bot {
  return {
    act(me, now) {
      if (job.done) {
        plans.delete(job);
        return { to: null, key: false, aim: null };
      }
      const crew = job.crew;
      const torch = crew.find((p) => p.id === job.torch);
      if (!torch) return {};
      const holds = me.id === torch.id;
      if (skill === "lazy") return holds ? { to: nearestGrass(job, me), key: true } : { to: null };

      const safe = (hut: CrewPoint) => !grassNear(job, hut);
      let plan = plans.get(job);
      if (!plan || (plan.phase === "wait" && now > plan.at + 800 && !fireNear(job, job.huts[plan.hut], 70)) || job.huts[plan.hut].burnt) {
        const open = job.huts.map((h, i) => ({ h, i })).filter(({ h }) => !h.burnt && !safe(h));
        const next = open.sort((a, b) => far(a.h, torch) - far(b.h, torch))[0];
        if (!next) plans.delete(job);
        plan = next && { hut: next.i, phase: "go", turned: 0, last: 0, at: now };
        if (plan) plans.set(job, plan);
      }
      if (!plan) {
        if (holds) return { to: nearestGrass(job, me), key: job.huts.every((h) => h.burnt || far(h, me) > RING + 15) };
        const threat = (h: CrewPoint & { heat: number }) => h.heat * 500 - fireFar(job, h);
        const hot = [...job.huts].filter((h) => !h.burnt).sort((a, b) => threat(b) - threat(a))[0];
        return hot ? guard(job, me, hot) : {};
      }
      const hut = job.huts[plan.hut];
      if (!holds) return guard(job, me, hut);
      const a = Math.atan2(me.y - hut.y, me.x - hut.x);
      if (plan.phase === "go") {
        const ready = crew.some((p) => p !== me && far(p, hut) < 45);
        if (Math.abs(far(me, hut) - RING) < 22 && ready) Object.assign(plan, { phase: "ring", last: a, turned: 0 });
        return { to: { x: hut.x + Math.cos(a) * RING, y: hut.y + Math.sin(a) * RING }, key: false };
      }
      if (plan.phase === "ring") {
        plan.turned += Math.atan2(Math.sin(a - plan.last), Math.cos(a - plan.last));
        plan.last = a;
        if (plan.turned > Math.PI * 2 || now - plan.at > 9000) Object.assign(plan, { phase: "wait", at: now });
        return { to: { x: hut.x + Math.cos(a + 0.5) * RING, y: hut.y + Math.sin(a + 0.5) * RING }, key: true };
      }
      // Meanwhile it lights the grass between here and the next hut.
      return { to: nearestGrass(job, me), key: far(me, hut) > RING + 20 && job.huts.every((h) => h.burnt || safe(h) || far(h, me) > 150) };
    },
  };
}

/** Is there much grass left around this hut? */
function grassNear(job: Backburn, at: CrewPoint): boolean {
  let grass = 0;
  job.field.forEach((_, i) => {
    const d = far(job.middle(i), at);
    if (job.isGrass(i) && d > RING - 16 && d < RING + 12) grass++;
  });
  return grass > 6;
}

function fireNear(job: Backburn, at: CrewPoint, reach: number): boolean {
  return job.field.some((_, i) => job.isFire(i) && far(job.middle(i), at) < reach);
}

function fireFar(job: Backburn, at: CrewPoint): number {
  let best = 2000;
  job.field.forEach((_, i) => {
    if (job.isFire(i)) best = Math.min(best, far(job.middle(i), at));
  });
  return best;
}

/** The nearest grass that is not so near to a hut that burning it is a risk. */
function nearestGrass(job: Backburn, me: CrewPoint): CrewPoint | null {
  let best: CrewPoint | null = null;
  job.field.forEach((_, i) => {
    if (!job.isGrass(i)) return;
    const at = job.middle(i);
    if (best && far(at, me) >= far(best, me)) return;
    if (job.huts.every((h) => h.burnt || far(h, at) > RING + 15)) best = at;
  });
  return best;
}

/** Stands at the hut and blows at the fire that is nearest to it. */
function guard(job: Backburn, me: CrewPoint, hut: CrewPoint): ReturnType<Bot["act"]> {
  let fire: CrewPoint | null = null;
  job.field.forEach((_, i) => {
    if (!job.isFire(i)) return;
    const at = job.middle(i);
    if (far(at, me) < 95 && (!fire || far(at, hut) < far(fire, hut))) fire = at;
  });
  const a = fire ? towards(hut, fire) : towards(hut, me);
  return { to: { x: hut.x + Math.cos(a) * 32, y: hut.y + Math.sin(a) * 32 }, aim: fire };
}
