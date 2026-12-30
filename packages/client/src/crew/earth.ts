import { CREW_INFO, FUSE_SPEED, HOLE_RADIUS, waveTime, type CrewPoint, type RockLayer, type WavesScene } from "@prymoris/shared";
import { arc, c, clamp, disc, glow, line, rough, shape, TAU } from "../solo/brush";
import { plate, say, type CrewArt } from "./crewArt";

const { width: W, height: H } = CREW_INFO.waves;

/** The part of the field that a layer covers, as a shape. */
function covered(l: RockLayer): [number, number][] {
  const [dx, dy] = [Math.cos(l.a), Math.sin(l.a)];
  const [x, y] = [dx * l.from, dy * l.from];
  return [[x - dy * 3000, y + dx * 3000], [x + dy * 3000, y - dx * 3000], [x + dy * 3000 + dx * 3000, y - dx * 3000 + dy * 3000], [x - dy * 3000 + dx * 3000, y + dx * 3000 + dy * 3000]];
}

/** How far a wave is in this direction after so many seconds. */
function front(layers: readonly RockLayer[], from: CrewPoint, a: number, seconds: number): CrewPoint {
  let [low, high] = [0, 1400];
  const to = (r: number) => ({ x: from.x + Math.cos(a) * r, y: from.y + Math.sin(a) * r });
  for (let i = 0; i < 11; i++) {
    const r = (low + high) / 2;
    if (waveTime(layers, from, to(r)) < seconds) low = r;
    else high = r;
  }
  return to(low);
}

/** Two Waves: a floor of rock with holes, fuses and the ore. */
export const wavesArt: CrewArt<WavesScene> = {
  ground() {
    c.fillStyle = "#5b4c40";
    c.fillRect(0, 0, W, H);
    for (let y = 0; y < 17; y++) for (let x = 0; x < 24; x++) rough(x * 40, y * 38, 23, 7, x * 31 + y * 57 + 3, ["#65564a", "#5f5044", "#6b5b4e"][(x * 7 + y * 3) % 3], "#4a3d33", 2);
  },
  under({ scene, time }) {
    c.save();
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    for (const l of scene.layers) {
      const slow = l.slow > 1;
      shape(covered(l), slow ? "rgba(150,86,52,.55)" : "rgba(120,140,160,.5)", slow ? "#8a4f30" : "#a8b6c4", 4);
      const [x, y] = [Math.cos(l.a) * (l.from + 40), Math.sin(l.a) * (l.from + 40)];
      const along = (W / 2 - x) * -Math.sin(l.a) + (H / 2 - y) * Math.cos(l.a);
      say(slow ? `Clay: ${l.slow.toFixed(1)}x slower` : `Granite: ${(1 / l.slow).toFixed(1)}x faster`, Math.max(110, Math.min(W - 110, x - Math.sin(l.a) * along)), Math.max(70, Math.min(H - 30, y + Math.cos(l.a) * along)), 17, slow ? "#ffcfb0" : "#dcebf7");
    }
    scene.ore.forEach((o, i) => {
      const split = scene.result?.split[i];
      rough(o.x, o.y, split ? 7 : 9, 6, i + 2, scene.result ? (split ? "#ffe9a0" : "#7a5a2c") : "#e09a38", "#2b1a08", 2);
      if (split) line([[o.x - 11, o.y - 5], [o.x, o.y + 2], [o.x + 11, o.y - 3]], "#140c06", 3);
    });
    const lit = scene.lit === null ? null : (time - scene.lit) / 1000;
    for (const f of scene.fuses) {
      const points = Array.from({ length: f.line.length / 2 }, (_, i) => [f.line[i * 2], f.line[i * 2 + 1]] as [number, number]);
      // The fire comes from the end that was cut, back to the hole.
      let left = lit === null ? Infinity : f.seconds * FUSE_SPEED - lit * FUSE_SPEED;
      const rest: [number, number][] = [points[0]];
      for (let i = 1; i < points.length && left > 0; i++) {
        const long = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
        const part = Math.min(1, left / (long || 1));
        rest.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * part, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * part]);
        left -= long;
      }
      if (rest.length > 1) {
        line(rest, "#1a120c", 6);
        line(rest, "#efe0bd", 3);
        if (lit !== null) {
          const [x, y] = rest[rest.length - 1];
          glow(x, y, 18, "#ff8a1f");
          disc(x, y, 4, "#ffe27a");
        }
      }
    }
    if (lit !== null) {
      for (const f of scene.fuses) {
        const seconds = lit - f.seconds;
        if (seconds <= 0 || seconds > 4.5) continue;
        const wave = Array.from({ length: 48 }, (_, i) => front(scene.layers, scene.holes[f.hole], (i / 48) * TAU, seconds)).map((p) => [p.x, p.y] as [number, number]);
        shape(wave, null, `rgba(255,240,210,${clamp(1.2 - seconds / 3.5) * 0.9})`, 5);
      }
    }
    scene.holes.forEach((h, i) => {
      const loaded = scene.fuses.some((f) => f.hole === i);
      const blown = loaded && lit !== null && lit > scene.fuses.find((f) => f.hole === i)!.seconds;
      disc(h.x, h.y, HOLE_RADIUS + (blown ? 10 : 3), blown ? "#1b120c" : "#3a2d24", "#1a120c", 3);
      disc(h.x, h.y, HOLE_RADIUS - 5, loaded && !blown ? "#c23b2a" : "#0d0805", "#1a120c", 2);
    });
    c.restore();
  },
  over({ scene, time, balls }) {
    // How long every fuse is: the difference bends the split.
    for (const f of scene.fuses) {
      const p = balls.get(f.player);
      if (p && scene.lit === null) say(`${f.seconds.toFixed(2)} s${f.cut ? "" : "..."}`, p.x, p.y + 30, 17, f.cut ? "#ffd54f" : "#fff");
    }
    if (scene.lit !== null) return;
    const left = Math.max(0, scene.until - time) / 1000;
    plate(W - 86, 12, 74, 38);
    arc(W - 66, 31, 9, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left / 25), left < 6 ? "#ff5a48" : "#ffd54f", 5);
    say(String(Math.ceil(left)), W - 34, 32, 20, left < 6 ? "#ff8d7a" : "#fff");
  },
};
