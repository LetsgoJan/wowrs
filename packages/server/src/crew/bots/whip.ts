import type { CrewPoint, IceLine } from "@prymoris/shared";
import { far } from "../crewJob";
import { ROPE_LONG, type Skater, type Whip } from "../whip";
import type { Bot, Moves } from "./bot";
import type { Skill } from "./index";

const targets = new WeakMap<Whip, number>();
/** How far a swing around this line can go out, without the snow at the edge. */
const room = (job: Whip, l: CrewPoint) => Math.min(ROPE_LONG, l.x - 25, l.y - 25, job.size.width - l.x - 25, job.size.height - l.y - 25);

/**
 * Good: the first skater stands in the middle of a line, the second swings around it as wide as the line. Lazy: the same, but
 * they stay where they are and hope for lines.
 */
export function whipBot(job: Whip, id: string, skill: Skill): Bot {
  let pulling = false;
  const anchorId = () => job.skaters[0]?.id;
  return {
    act(): Moves {
      const me = job.skaters.find((s) => s.id === id);
      const anchor = job.skaters[0];
      if (!me || !anchor) return {};
      let line = job.lines.find((l) => l.id === targets.get(job));
      if (!line) {
        const cost = (l: IceLine) => far(l, anchor) - 900 * Math.min(1.5, room(job, l) / l.r);
        line = [...job.lines].sort((a, b) => cost(a) - cost(b))[0];
        targets.set(job, line.id);
      }
      const centre = skill === "lazy" ? { x: job.size.width / 2, y: job.size.height / 2 } : { x: line.x, y: line.y };
      const there = far(anchor, centre) < 14;
      if (id === anchorId()) return { to: there ? null : brake(me, centre), key: there, aim: null };
      if (job.skaters.indexOf(me) > 1) return { to: swing(me, anchor, 1), key: false, aim: null };
      if (!there) return { to: far(me, centre) > 60 ? brake(me, centre) : null, key: false, aim: null };
      return { to: swing(me, anchor, direction(me, anchor)), key: false, aim: pull() ? anchor : null };

      /** Long rope to get fast, then in to the size of the line, until it is slow again. */
      function pull(): boolean {
        const r = skill === "lazy" ? 150 : line!.r;
        const speed = Math.hypot(me!.vx, me!.vy);
        const long = skill === "lazy" ? ROPE_LONG : room(job, line!);
        // It pulls so early that the rope is short when it comes to the line, and lets go behind it.
        const way = direction(me!, anchor);
        const a = Math.atan2(me!.y - anchor.y, me!.x - anchor.x);
        const angle = (to: number) => (((to - a) * way) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const piece = (line!.to - line!.from) / line!.cut.length;
        // The first piece on its way that is not cut.
        const entry = angle(way > 0 ? line!.from + piece * line!.cut.indexOf("0") : line!.from + piece * (line!.cut.lastIndexOf("0") + 1));
        const early = ((long - r) / 130) * (330 / ((long + r) / 2));
        if (!pulling && speed > 235 && far(me!, anchor) > long - 12 && (skill === "lazy" || Math.abs(entry - early - 0.55) < 0.25)) pulling = true;
        else if (pulling && job.ropes[0] < r + 5 && (speed < 330 || (skill === "good" && entry > line!.to - line!.from + 0.2 && entry < 5))) pulling = false;
        return job.ropes[0] > (pulling ? r : long);
      }
    },
  };
}

/** Skates to a place, and against its own speed to stop there. */
function brake(me: Skater, to: CrewPoint): CrewPoint {
  const [dx, dy] = [to.x - me.x - me.vx * 1.1, to.y - me.y - me.vy * 1.1];
  const long = Math.hypot(dx, dy) || 1;
  return { x: me.x + (dx / long) * 100, y: me.y + (dy / long) * 100 };
}

/** Along the circle around the anchor, a bit outward. */
function swing(me: Skater, anchor: CrewPoint, way: number): CrewPoint {
  const a = Math.atan2(me.y - anchor.y, me.x - anchor.x);
  return { x: me.x - Math.sin(a) * way * 100 + Math.cos(a) * 25, y: me.y + Math.cos(a) * way * 100 + Math.sin(a) * 25 };
}

/** It goes on the way it goes; a swing begins clockwise. */
function direction(me: Skater, anchor: CrewPoint): number {
  const round = (me.x - anchor.x) * me.vy - (me.y - anchor.y) * me.vx;
  return round < 0 ? -1 : 1;
}
