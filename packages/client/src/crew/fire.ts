import { CREW_INFO, FAN_HALF, FAN_REACH, FIELD_CELL, type BackburnScene } from "@prymoris/shared";
import { at, c, clamp, dice, disc, line, oval, shape } from "../solo/brush";
import { arrow, plate, say, type CrewArt } from "./crewArt";

const { width: W, height: H } = CREW_INFO.backburn;
const COLS = W / FIELD_CELL;
const COLORS: Record<string, readonly string[]> = {
  y: ["#8f9a55", "#98a25b", "#87934f"],
  d: ["#b9a052", "#c2a959", "#b0974b"],
  r: ["#d9a53f", "#e0b04a", "#cf9a37"],
  f: ["#5a3420", "#643a22", "#4f2e1c"],
  b: ["#38302c", "#423934", "#332b28"],
  n: ["#8d7a5c", "#95825f", "#867357"],
};

/** The field as it was drawn last: only the pieces that changed are drawn again. */
let drawn = "";
let canvas: HTMLCanvasElement | null = null;
function fieldOf(field: string): HTMLCanvasElement {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
  }
  if (field === drawn) return canvas;
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < field.length; i++) {
    if (field[i] === drawn[i]) continue;
    const [x, y] = [(i % COLS) * FIELD_CELL, Math.floor(i / COLS) * FIELD_CELL];
    const colors = COLORS[field[i]];
    const q = dice(i * 31 + 7);
    ctx.fillStyle = colors[i % 3];
    ctx.fillRect(x, y, FIELD_CELL, FIELD_CELL);
    // Blades of grass, or ash.
    for (let j = 0; j < 5; j++) {
      ctx.fillStyle = colors[Math.floor(q() * 3)];
      ctx.fillRect(x + q() * (FIELD_CELL - 4), y + q() * (FIELD_CELL - 9), field[i] === "r" ? 3 : 4, field[i] === "b" || field[i] === "n" ? 4 : 9);
    }
  }
  drawn = field;
  return canvas;
}

/** The Backburn: the grass, the fire, the huts and the wind. */
export const backburnArt: CrewArt<BackburnScene> = {
  ground() {
    c.fillStyle = COLORS.n[0];
    c.fillRect(0, 0, W, H);
  },
  under({ scene, s }) {
    c.drawImage(fieldOf(scene.field), 0, 0);
    for (let i = 0; i < scene.field.length; i++) {
      if (scene.field[i] !== "f") continue;
      const j = (i * 29) % 7;
      const k = 1 + Math.sin(s * 13 + j) * 0.18;
      const [x, y] = [((i % COLS) + 0.5) * FIELD_CELL + j - 3, (Math.floor(i / COLS) + 0.5) * FIELD_CELL];
      disc(x, y, 14 * k, "#ff7a1a66");
      shape([[x - 7 * k, y + 7], [x - 3, y - 6 * k], [x + 1, y - 14 * k], [x + 5, y - 4 * k], [x + 8 * k, y + 7]], "#ff8f2a");
      shape([[x - 3, y + 6], [x + 1, y - 6 * k], [x + 4, y + 6]], "#ffe27a");
    }
  },
  body(ball, { scene }) {
    const hut = scene.huts.find((h) => Math.hypot(h.x - ball.x, h.y - ball.y) < 2);
    const { x, y } = ball;
    oval(x + 4, y + 5, 23, 22, 0, "#0004");
    disc(x, y, 21, hut?.burnt ? "#2b2320" : "#efe0bd", hut?.burnt ? "#120c0a" : "#3b2a18", 3);
    for (let i = 0; i < 7; i++) line([[x, y], [x + Math.cos(i * 0.9) * 20, y + Math.sin(i * 0.9) * 20]], hut?.burnt ? "#120c0a" : "#8c5a35", 2.5);
    if (!hut || hut.burnt || hut.heat <= 0) return;
    plate(x - 22, y - 36, 44, 9);
    c.fillStyle = hut.heat > 0.6 ? "#ff4a36" : "#ffb03a";
    c.fillRect(x - 20, y - 34, 40 * clamp(hut.heat), 5);
  },
  over({ scene, s, time, balls }) {
    for (const f of scene.fans) {
      const p = balls.get(f.player);
      if (!p) continue;
      for (let i = 0; i < 3; i++) {
        const u = (s * 2.2 + i / 3) % 1;
        c.beginPath();
        c.arc(p.x, p.y, 20 + (FAN_REACH - 20) * u, f.a - FAN_HALF, f.a + FAN_HALF);
        c.lineWidth = 4;
        c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - u)})`;
        c.stroke();
      }
      at(p.x, p.y, f.a, 1, () => shape([[10, 0], [26, -12], [30, 0], [26, 12]], "#e9d9a8", "#3b2a18", 2));
    }
    const torch = scene.torch ? balls.get(scene.torch) : undefined;
    if (torch) {
      line([[torch.x + 9, torch.y + 8], [torch.x + 17, torch.y - 6]], "#6d4524", 4);
      disc(torch.x + 18, torch.y - 10, 9 + Math.sin(s * 15), "#ff7a1a88");
      disc(torch.x + 18, torch.y - 10, 5, "#ffe27a");
    }
    plate(W - 128, 14, 114, 100);
    arrow(W - 71, 54, scene.wind, 56, "#fff");
    say("wind", W - 71, 98, 18);
    if (scene.nextWind) {
      arrow(W - 71, 54, scene.nextWind.a, 56, Math.sin(s * 8) > 0 ? "#ff8d3a" : "#ff8d3a66");
      say(String(Math.max(0, Math.ceil((scene.nextWind.at - time) / 1000))), W - 30, 30, 20, "#ff8d3a");
    }
    const seconds = scene.since ? ((scene.done?.at ?? time) - scene.since) / 1000 : 0;
    const lost = scene.huts.filter((h) => h.burnt).length;
    const pay = scene.done?.pay ?? Math.min(1.5, 2 ** ((60 - seconds) / 30)) * 0.5 ** lost;
    plate(14, 14, 190, 70);
    say(`${Math.floor(seconds)} s`, 58, 38, 28, seconds > 60 ? "#ff8d7a" : "#fff");
    say(`pays ${Math.round(pay * 100)}%`, 138, 39, 20, pay >= 1 ? "#ffd54f" : "#fff");
    const [grass, all] = [[...scene.field].filter((v) => v === "y" || v === "d" || v === "r").length, [...scene.field].filter((v) => v !== "n").length];
    say(`${Math.round((100 * grass) / (all || 1))}% grass left`, 108, 69, 17, "#e6d9b8");
  },
};
