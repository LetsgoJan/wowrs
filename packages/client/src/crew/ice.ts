import { CREW_INFO, CUT_PIECES, CUT_SPEED, type IceLine, type WhipScene } from "@prymoris/shared";
import { arc, at, c, clamp, dice, disc, dust, line, mix } from "../solo/brush";
import { dashes, plate, say, type CrewArt } from "./crewArt";

const { width: W, height: H } = CREW_INFO.whip;

/** Where the skaters just were. */
let trails = new Map<string, { x: number; y: number; at: number; fast: boolean }[]>();

function drawLine(l: IceLine): void {
  const piece = (l.to - l.from) / CUT_PIECES;
  dashes([14, 10], () => arc(l.x, l.y, l.r, l.from, l.to, "#1c4f6b", 5));
  for (let i = 0; i < CUT_PIECES; i++) {
    if (l.cut[i] !== "1") continue;
    arc(l.x, l.y, l.r, l.from + piece * i, l.from + piece * (i + 1), "#f4fcff", 16);
    arc(l.x, l.y, l.r, l.from + piece * i, l.from + piece * (i + 1), "#123b52", 7);
  }
  // Where the line is a part of: here somebody can stand to swing the other along it.
  line([[l.x - 7, l.y], [l.x + 7, l.y]], "#1c4f6b88", 3);
  line([[l.x, l.y - 7], [l.x, l.y + 7]], "#1c4f6b88", 3);
}

/** The Whip: a lake, the lines to cut and the rope between the skaters. */
export const whipArt: CrewArt<WhipScene> = {
  ground() {
    c.fillStyle = "#a9d0e0";
    c.fillRect(0, 0, W, H);
    dust(46, 12, ["#b5d9e7", "#9fc8da"], 35, 110, { x: 0, y: 0, w: W, h: H });
    const q = dice(6);
    for (let i = 0; i < 45; i++) {
      const [x, y] = [q() * W, q() * H];
      line([[x, y], [x + 26 * q(), y + 12], [x + 44 * q(), y + 34 * q()]], "#8fbdd1", 2);
    }
    // Snow along the edge.
    for (let i = 0; i < 150; i++) {
      const along = i / 150;
      const r = 12 + q() * 16;
      if (i % 2) disc(along * W, i % 4 === 1 ? 0 : H, r, "#eef6fa");
      else disc(i % 4 === 0 ? 0 : W, along * H, r, "#eef6fa");
    }
  },
  under({ scene, next, k, time }) {
    scene.lines.forEach(drawLine);
    const kept = new Map<string, NonNullable<ReturnType<typeof trails.get>>>();
    for (const s of scene.skaters) {
      const to = next.skaters.find((o) => o.player === s.player) ?? s;
      const trail = (trails.get(s.player) ?? []).filter((p) => time - p.at < 900 && p.at <= time);
      trail.push({ x: mix(s.x, to.x, k), y: mix(s.y, to.y, k), at: time, fast: s.v >= CUT_SPEED });
      kept.set(s.player, trail);
      for (let i = 1; i < trail.length; i++) line([[trail[i - 1].x, trail[i - 1].y], [trail[i].x, trail[i].y]], trail[i].fast ? "#ffffff" : "#ffffff66", trail[i].fast ? 5 : 2.5);
    }
    trails = kept;
    for (const s of scene.skaters) if (s.spikes) disc(s.x, s.y, 20, null, "#d64a3a", 4);
  },
  over({ scene, balls, s: seconds, myId }) {
    scene.ropes.forEach((rope, i) => {
      const [a, b] = [balls.get(scene.crew[i]), balls.get(scene.crew[i + 1])];
      if (!a || !b) return;
      const apart = Math.hypot(b.x - a.x, b.y - a.y);
      // A slack rope hangs through.
      const sag = Math.max(0, rope - apart) * 0.35;
      const [nx, ny] = [-(b.y - a.y) / (apart || 1), (b.x - a.x) / (apart || 1)];
      const points = Array.from({ length: 13 }, (_, j) => {
        const u = j / 12;
        const out = Math.sin(u * Math.PI) * sag;
        return [mix(a.x, b.x, u) + nx * out, mix(a.y, b.y, u) + ny * out] as [number, number];
      });
      line(points, "#3a2413", 5);
      line(points, "#d9a45a", 2.5);
    });
    for (const s of scene.skaters) {
      const b = balls.get(s.player);
      if (!b) continue;
      at(b.x, b.y, s.a, 1, () => {
        if (s.v > 30) for (const side of [-6, 6]) line([[-7, side], [10, side]], "#5a6a74", 2.5);
      });
      if (s.down) for (let i = 0; i < 3; i++) disc(b.x + Math.cos(seconds * 6 + i * 2.1) * 18, b.y - 20 + Math.sin(seconds * 6 + i * 2.1) * 5, 3.5, "#ffe27a", "#5a4308", 1);
      const cuts = s.v >= CUT_SPEED;
      if (!s.spikes) say(String(Math.round(s.v / 10) * 10), b.x, b.y + 30, cuts ? 20 : 15, cuts ? "#ffd54f" : "#fff");
    }
    const me = scene.skaters.find((o) => o.player === myId);
    plate(14, 14, 200, 40);
    c.fillStyle = "#ffffff33";
    c.fillRect(26, 29, 176, 10);
    c.fillStyle = (me?.v ?? 0) >= CUT_SPEED ? "#ffd54f" : "#7fd1ff";
    c.fillRect(26, 29, 176 * clamp((me?.v ?? 0) / 550), 10);
    c.fillStyle = "#ff5a48";
    c.fillRect(26 + (176 * CUT_SPEED) / 550, 24, 3, 20);
  },
};
