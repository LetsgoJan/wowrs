import { CREW_INFO, FULL_HOLD_MS, LANTERN_REACH, LANTERN_REACH_UP, type LanternsScene } from "@prymoris/shared";
import { arc, c, clamp, dice, disc, dust, glow, line, mix, oval, rough, TAU } from "../solo/brush";
import { arrow, plate, type CrewArt } from "./crewArt";

const { width: W, height: H } = CREW_INFO.lanterns;
const PAPER = ["#ff9d5c", "#ffd36a", "#ff7f7f", "#c9a2ff"];
/** How much higher on the screen a lantern hangs for each unit of its height. */
const LIFT = 0.55;

/** Lantern Keepers: a hilltop in the evening, the lanterns and the wind. */
export const lanternsArt: CrewArt<LanternsScene> = {
  ground() {
    c.fillStyle = "#49617a";
    c.fillRect(0, 0, W, H);
    dust(60, 15, ["#506a83", "#425970"], 18, 70, { x: 0, y: 0, w: W, h: H });
    const q = dice(4);
    for (let i = 0; i < 260; i++) {
      const [x, y] = [q() * W, q() * H];
      line([[x, y], [x + 4, y - 8]], "#5f7b93", 2);
    }
  },
  under({ scene, next, k, s, time }) {
    const { a, v } = scene.wind;
    for (let i = 0; i < 26; i++) {
      const u = (s * (v / 90) + i * 0.137) % 1;
      const [x, y] = [((i * 167) % W) + Math.cos(a) * (u - 0.5) * 140, ((i * 97) % H) + Math.sin(a) * (u - 0.5) * 140];
      line([[x, y], [x + Math.cos(a) * 30, y + Math.sin(a) * 30]], `rgba(255,255,255,${0.28 * Math.sin(u * Math.PI)})`, 2.5);
    }
    for (const b of scene.burnt) {
      const u = clamp((time - b.at) / 1500);
      rough(b.x, b.y, 12, 8, 4, "#4a3a33", "#1a1210", 2);
      glow(b.x, b.y, 34 * (1 - u), "#ff9a3d");
    }
    // The shadow is where it hangs above: that place counts.
    for (const l of scene.lanterns) {
      const to = next.lanterns.find((o) => o.id === l.id) ?? l;
      const [x, y, z] = [mix(l.x, to.x, k), mix(l.y, to.y, k), mix(l.z, to.z, k)];
      const low = z < LANTERN_REACH_UP;
      oval(x, y, 15 - clamp(z / 260) * 6, 9 - clamp(z / 260) * 4, 0, `rgba(10,14,22,${0.55 - clamp(z / 300) * 0.3})`);
      disc(x, y, LANTERN_REACH, low ? "#ffd59a18" : null, low ? "#ffd59a" : "#ffffff22", low ? 3 : 1.5);
    }
  },
  over({ scene, next, k, time, s, balls }) {
    for (const g of scene.gusts) {
      const u = clamp((time - g.at) / 400);
      for (let i = 0; i < 3; i++) arc(g.x, g.y, 20 + 60 * u + i * 9, g.a - 0.6, g.a + 0.6, `rgba(255,255,255,${0.85 * (1 - u)})`, 4);
    }
    for (const l of scene.lanterns) {
      const to = next.lanterns.find((o) => o.id === l.id) ?? l;
      const z = Math.max(0, mix(l.z, to.z, k));
      const [x, y] = [mix(l.x, to.x, k), mix(l.y, to.y, k) - z * LIFT];
      const size = 0.85 + z / 380;
      const falls = to.z < l.z;
      glow(x, y, 42 * size, PAPER[l.look % 4]);
      oval(x, y, 13 * size, 16 * size, Math.sin(s * 1.5 + l.id) * 0.12, PAPER[l.look % 4], "#3a1c10", 2);
      oval(x, y + 4 * size, 6 * size, 7 * size, 0, "#fff3c0");
      line([[x - 6 * size, y + 15 * size], [x + 6 * size, y + 15 * size]], "#3a1c10", 3);
      line([[x, y + 17 * size], [x, y + z * LIFT]], falls ? "#ffd59a66" : "#ffffff33", 1.5);
    }
    for (const h of scene.holds) {
      const p = balls.get(h.player);
      if (!p) continue;
      const u = clamp((time - h.from) / FULL_HOLD_MS);
      arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * u, u >= 1 ? "#ffd54f" : "#bfe6ff", 5);
    }
    plate(W - 100, 12, 88, 88);
    disc(W - 56, 56, 34, null, "#ffffff33", 2);
    arrow(W - 56, 56, scene.wind.a, 56, "#fff");
  },
};
