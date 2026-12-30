import type { TwoHammers } from "../twoHammers";
import type { Bot } from "./bot";
import type { Skill } from "./index";

/** Good: strikes a bit early or late, and worse when notes come close after each other. Lazy: strikes all lanes, all the time. */
export function hammersBot(job: TwoHammers, id: string, skill: Skill, random: () => number): Bot {
  const planned = new Map<number, { at: number; lane: number } | null>();
  let last = -Infinity;
  let lane = 0;
  const gauss = () => (random() + random() + random() + random() - 2) * 1.7;
  return {
    act(_me, now) {
      if (skill === "lazy") {
        job.hit(id, (lane = (lane + 1) % 4), now);
        return {};
      }
      const mine = job.notes.filter((n) => n.smith === job.smithOf(id) && !n.done).sort((a, b) => a.beat - b.beat);
      for (const note of mine) {
        if (!planned.has(note.id)) {
          const gap = note.beat - last;
          const wrong = 0.008 + (gap > 1 && gap < 260 ? (260 - gap) / 900 : 0);
          last = note.beat;
          planned.set(note.id, random() < wrong ? null : { at: note.beat + gauss() * 30, lane: note.lane });
        }
        const plan = planned.get(note.id);
        if (!plan || plan.at > now) continue;
        planned.set(note.id, null);
        job.hit(id, plan.lane, plan.at);
      }
      return {};
    },
  };
}
