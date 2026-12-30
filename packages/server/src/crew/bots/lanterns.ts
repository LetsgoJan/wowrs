import { LANTERN_REACH_UP, LANTERN_SPEED, lanternLift, type CrewPoint } from "@prymoris/shared";
import { far } from "../crewJob";
import type { Lantern, LanternKeepers } from "../lanterns";
import type { Bot } from "./bot";
import type { Skill } from "./index";

/** Where and when a lantern is low enough to hit. */
function landing(job: LanternKeepers, lantern: Pick<Lantern, "x" | "y" | "z" | "vx" | "vy" | "vz">, height: number): CrewPoint & { seconds: number } {
  const l = { x: lantern.x, y: lantern.y, z: lantern.z, vx: lantern.vx, vy: lantern.vy, vz: lantern.vz };
  let seconds = 0;
  while ((l.z > height || l.vz > 0) && seconds < 12) {
    job.move(l, 0.05);
    seconds += 0.05;
  }
  return { x: l.x, y: l.y, seconds };
}

/** Good: catches what the other hit, and sends it far, with the wind. Lazy: hits the nearest, wherever it goes. */
export function lanternsBot(job: LanternKeepers, skill: Skill, random: () => number): Bot {
  let target = -1;
  let aim = 0;
  let hold = 0;
  let holding = false;
  return {
    act(me) {
      const crew = job.crew;
      const falls = job.lanterns.map((l) => ({ l, at: landing(job, l, LANTERN_REACH_UP - 22) }));
      // The first to come down goes first: to who is nearest of who did not hit it last.
      const free = [...crew];
      const mine = falls.sort((a, b) => a.at.seconds - b.at.seconds || a.l.id - b.l.id).filter(({ l, at }) => {
        if (skill === "lazy") return true;
        const [taker] = free.map((p) => ({ p, cost: far(p, at) + (p.id === l.last ? 260 : 0) })).sort((a, b) => a.cost - b.cost);
        if (taker) free.splice(free.indexOf(taker.p), 1);
        return taker?.p === me;
      });
      const next = mine.sort((a, b) => a.at.seconds - b.at.seconds || a.l.id - b.l.id)[0];
      if (!next) {
        holding = false;
        return { to: { x: job.size.width / 2, y: job.size.height / 2 }, key: false };
      }
      if (target !== next.l.id) {
        target = next.l.id;
        hold = skill === "lazy" ? 100 : 150 + random() * 350;
        aim = random() * Math.PI * 2;
      }
      if (skill === "good" && !holding) {
        // The direction in which it comes down inside the field, far away, and away from the others.
        const seconds = (lanternLift(hold) * 2) / 42;
        let best = -Infinity;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const end = {
            x: next.at.x + (Math.cos(a) * LANTERN_SPEED + Math.cos(job.windAngle) * job.windSpeed) * seconds,
            y: next.at.y + (Math.sin(a) * LANTERN_SPEED + Math.sin(job.windAngle) * job.windSpeed) * seconds,
          };
          const edge = Math.min(end.x, end.y, job.size.width - end.x, job.size.height - end.y);
          const others = Math.min(200, ...falls.filter((f) => f.l !== next.l).map((f) => far(f.at, end)));
          const catcher = Math.min(...crew.filter((p) => p !== me).map((p) => far(p, end)));
          const score = Math.min(0, edge - 90) * 6 + others * 0.8 - catcher * 0.2 - Math.max(0, catcher - seconds * 135) * 4 + far(next.at, end) * 0.3;
          if (score > best) [best, aim] = [score, a];
        }
        aim += (random() - 0.5) * 0.25;
      }
      const stand = { x: next.at.x - Math.cos(aim) * 18, y: next.at.y - Math.sin(aim) * 18 };
      const wait = next.at.seconds * 1000;
      if (!holding && wait < hold) holding = true;
      else if (holding && wait <= 0) {
        holding = false;
        target = -1;
      }
      return { to: stand, key: holding };
    },
  };
}
