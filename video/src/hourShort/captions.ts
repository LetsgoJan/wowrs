import { bigText, HEAVY, pop, type Ctx } from "../shorts/draw";
import { AT, CAPTIONS } from "./timing";

/** What the voice says, to read along: most people watch without sound. Below 1540 are the texts of YouTube. */
const Y = 1480;
const WIDTH = 960;

export function drawCaptions(ctx: Ctx, w: number, _h: number, ms: number): void {
  const t = ms / 1000;
  if (t >= AT.end) return;
  const i = CAPTIONS.findLastIndex((c) => c.at <= t);
  if (i >= 0) {
    const { at, text, big } = CAPTIONS[i];
    const size = big ? 124 : 84;
    ctx.font = `900 ${size}px ${HEAVY}`;
    const fit = Math.min(1, WIDTH / ctx.measureText(text).width);
    bigText(ctx, text, w / 2, Y, size * fit, big ? "#ffd54f" : "#ffffff", 0.7 + 0.3 * pop(t, at - 0.03, 14));
  }
  // Who he is, in the first scene and the last.
  const name = t < AT.freeze ? pop(t, -0.5) * (t < AT.turnBack ? 1 : 0) : pop(t, AT.think + 0.1);
  if (name > 0.01) {
    bigText(ctx, "THE STOPPED HOUR", w / 2, 175, 78, "#dff6ff", name);
    bigText(ctx, "LEVEL 100", w / 2, 262, 60, "#ff8a80", name);
  }
}
