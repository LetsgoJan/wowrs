import { far, towards } from "../crewJob";
import type { Tusker } from "../tusker";
import type { Bot } from "./bot";
import type { Skill } from "./index";

/** Good: leads the boar through trees, and shouts late. Lazy: shouts from afar, and goes for the mud with the first tree. */
export function tuskerBot(job: Tusker, id: string, skill: Skill, random: () => number): Bot {
  let way = 0;
  let thinkAt = 0;
  let nerve = 90;
  let pressed = false;
  const enough = () => (skill === "lazy" ? 1 : 5);
  return {
    act(me, now) {
      const go = (a: number | null) => (a === null ? null : { x: me.x + Math.cos(a) * 100, y: me.y + Math.sin(a) * 100 });
      if (pressed) {
        pressed = false;
        return { to: go(way), key: false };
      }
      const others = job.crew.filter((p) => p.id !== id);
      const ready = job.ready.includes(id);
      if (job.state === "calm") {
        const first = job.ready[0] === id;
        if (first && far(me, job.boar) > 260) {
          pressed = true;
          return { to: null, key: true };
        }
        return { to: far(me, job.boar) < 300 ? { x: job.size.width / 2, y: job.size.height / 2 } : null };
      }
      if (job.state !== "charge") return { to: far(me, job.boar) < 330 ? go(towards(job.boar, me)) : null };

      if (job.prey === id) {
        if (now >= thinkAt) {
          thinkAt = now + 200;
          let best = -Infinity;
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const see = job.foresee(me, { vx: Math.cos(a) * 200, vy: Math.sin(a) * 200 }, 1.8);
            let score = see.felled * 40 + see.after * 25 + Math.min(200, see.closest) * 0.1;
            if (see.end === "tree") score -= 150;
            if (see.end === "hit") score -= 120;
            const full = job.felled + see.felled >= enough();
            if (see.end === "mud") score += full ? 300 : -100;
            else if (full) score -= Math.min(...job.mud.map((m) => far(m, me))) * 0.2;
            if (score > best) [best, way] = [score, a];
          }
        }
        return { to: go(way) };
      }
      const prey = job.crew.find((p) => p.id === job.prey);
      if (ready && prey) {
        const close = far(prey, job.boar);
        const danger = job.foresee(me, { vx: 0, vy: 0 }, 1).end === "tree";
        if (skill === "lazy" ? close < 400 : close < nerve || (!danger && close < nerve + 60 && job.foresee(me, { vx: 0, vy: 0 }, 1.2).felled > 0)) {
          nerve = 75 + random() * 45;
          pressed = true;
          thinkAt = 0;
          return { to: null, key: true };
        }
      }
      // It waits where a dead tree (or the mud) lies between it and the boar.
      const goal = job.felled >= enough() ? job.mud[0] : job.trees.filter((t) => !t.alive).sort((a, b) => far(a, me) + far(a, job.boar) - far(b, me) - far(b, job.boar))[0];
      if (!goal) return { to: go(towards(job.boar, me)) };
      const a = towards(job.boar, goal);
      const to = { x: goal.x + Math.cos(a) * 90, y: goal.y + Math.sin(a) * 90 };
      void others;
      return { to: far(me, job.boar) < 150 ? go(towards(job.boar, me)) : to };
    },
  };
}
