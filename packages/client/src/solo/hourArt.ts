import { ARENA_MIDDLE, ELEMENT_COLORS, type Element } from "@prymoris/shared";
import { GROUND, SKETCH, floorEdge, lay, type Frame, type SoloArt } from "./art";
import { TAU, arc, at, burst, c, clamp, dice, disc, ease, faint, glow, line, mix, mixAngle, oval, rough, shape } from "./brush";

/** The Stopped Hour in its hall under the glacier (see Solo bosses in docs/DESIGN.md): older than anybody knows. */

const MID = ARENA_MIDDLE;
const BRONZE = "#8a6a35";
const DARK = "#3c2a0c";
const ICE_LINE = "#2f5469";
const LIT: Record<Element, string> = { fire: "#ff6b5e", lava: "#d0302a", earth: "#c08a4e", nature: "#66d36b", ice: "#a5e4ff", water: "#5b95ff", air: "#d5dadd" };
const BRONZE_BITS = ["#d9a63a", "#e3f3fc", "#6f8ba0"];

/** The cape shows what element he is: when that changes, `next` runs over it from his neck to the hem, `u` from 0 to 1. */
interface Cape {
  now: Element;
  next: Element;
  u: number;
}
const DYE_S = 0.7;
let worn: { element: Element; before: Element; since: number; last: number } | null = null;
function capeNow(element: Element, s: number): Cape {
  // Nothing was drawn for a while: this is another fight, not a change.
  if (!worn || s < worn.last || s - worn.last > 1) worn = { element, before: element, since: s - DYE_S, last: s };
  if (worn.element !== element) worn = { element, before: worn.element, since: s, last: s };
  worn.last = s;
  return { now: worn.before, next: element, u: clamp((s - worn.since) / DYE_S) };
}

/** The cape on his back, with a hem that waves; he looks to the right. */
function drawCape({ now, next, u }: Cape, s: number): void {
  const hem = Array.from({ length: 13 }, (_, i) => {
    const k = i / 6 - 1;
    return [-92 + k * k * 22 + Math.sin(s * 3 + i * 1.3) * 4 + (i % 2) * 7, k * 56 + Math.sin(s * 2 + i) * 2] as const;
  });
  const edge = [[8, -30], [-34, -48], ...hem, [-34, 48], [8, 30]] as const;
  shape(edge, ELEMENT_COLORS[now]);
  c.save();
  c.clip();
  if (u >= 1) disc(0, 0, 130, ELEMENT_COLORS[next]);
  else if (u > 0) disc(0, 0, 125 * ease(u), ELEMENT_COLORS[next], "#fff", 7);
  for (const i of [2, 4, 6, 8, 10]) line([[-14, (i - 6) * 5], hem[i]], "#0000002e", 5);
  c.restore();
  shape(edge, null, "#10202b", 3);
}

/** He himself: a clockwork of bronze under a cloak of ice, with a pendulum. `s`: his own time. His echo has no cape. */
function clockman(x: number, y: number, s: number, faces: number, pendulum: number, water: boolean, cape: Cape | null): void {
  oval(x + 8, y + 12, 44, 40, 0, "#0004");
  at(x, y, faces, 1, () => {
    at(0, 0, s * 0.7, 1, () => {
      for (let i = 0; i < 12; i++) at(0, 0, (i / 12) * TAU, 1, () => shape([[42, -7], [54, -5], [54, 5], [42, 7]], "#b9862e", DARK, 2));
      disc(0, 0, 45, "#d9a63a", DARK, 2.6);
      disc(0, 0, 34, "#6f8ba0", DARK, 2.4);
    });
    if (cape) drawCape(cape, s);
    oval(0, 0, 21, 36, 0, water ? "#a9cdf2" : "#e3f3fc", ICE_LINE, 2.6);
    for (const k of [-1, 1]) disc(17, k * 31, 7, water ? "#7fb2ea" : "#bfe3f5", ICE_LINE, 2);
    at(18, 31, pendulum, 1, () => {
      line([[0, 0], [58, 0]], DARK, 6);
      line([[0, 0], [58, 0]], "#d9a63a", 3);
      disc(64, 0, 12, "#d9a63a", DARK, 2.5);
    });
    disc(0, 0, 16, "#f7fcff", ICE_LINE, 2.4);
    line([[0, 0], [Math.cos(s * 0.5) * 11, Math.sin(s * 0.5) * 11]], ICE_LINE, 2.6);
    line([[0, 0], [Math.cos(s * 3) * 13, Math.sin(s * 3) * 13]], "#c62828", 1.8);
  });
}

/** A hand of the clock on the floor. */
function hand(angle: number, r: number, color: string): void {
  at(MID.x, MID.y, angle, 1, () => shape([[0, -5], [r - 24, -5], [r - 24, -13], [r, 0], [r - 24, 13], [r - 24, 5], [0, 5]], color, "#1f2f3c", 2.4));
}

/** Within the floor only. */
function onFloor(draw: () => void): void {
  c.save();
  c.beginPath();
  floorEdge("hour", 1.02, 80).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.clip();
  draw();
  c.restore();
}

/** Runs along with his time: it stands when he stops it, and runs back when he turns it back. */
let own = { s: 0, last: 0 };
function ownTime({ scene, s }: Frame): number {
  const step = clamp(s - own.last, 0, 0.1);
  const { stop, back } = scene.hour!;
  own = { s: own.s + step * (stop ? 0 : back ? -2 : 1), last: s };
  return own.s;
}

const midnightAngle = ({ scene, next, k }: Frame) => mixAngle(scene.hour!.midnight!.angle, next.hour?.midnight?.angle ?? scene.hour!.midnight!.angle, k);

export const hourArt: SoloArt = {
  ground() {
    lay("rock", "#0d2230");
    const roll = dice(12);
    for (let i = 0; i < 80; i++) rough(GROUND.x + roll() * GROUND.w, GROUND.y + roll() * GROUND.h, 30 + roll() * 60, 9, i + 3, ["#10293acc", "#143346cc", "#0b1c29cc"][i % 3]);
    // Walls of ice around the hall.
    floorEdge("hour", 1.24, 30).forEach(([x, y], i) => {
      const r = 58 + roll() * 34;
      rough(x, y, r, 11, i * 7 + 3, "#2a5f7a", "#0a1a26", 4, 1.3, 0.85);
      rough(x - 6, y - 8, r * 0.6, 9, i, "#3b7c99", null, 0, 1.3, 0.8);
      line([[x - 14, y - 20], [x - 4, y - 28], [x + 16, y - 22]], "#a9def255", 3);
    });
    lay("rock", "#1a4257", floorEdge("hour", 1.03), 0.9);
    faint(0.45, () => shape(floorEdge("hour", 1.03), "#2a6a86"));
    shape(floorEdge("hour", 1.03), null, "#0a1a26", 6);
    const { x, y } = MID;
    // What the ice took, each from another age: the tusks of a mammoth, a boat, a sword.
    faint(0.5, () => {
      for (const k of [-1, 1]) arc(SKETCH.x + 62 + k * 13, SKETCH.y + 70 + k * 9, 44, 0.1, 1.7, "#b9c9c4", 9);
      at(SKETCH.x + 638, SKETCH.y + 372, 0.5, 1, () => {
        shape([[-52, 0], [-30, -16], [34, -14], [56, 0], [34, 14], [-30, 16]], "#4d5a57", "#25343c", 3);
        for (const at of [-18, 6, 28]) line([[at, -13], [at, 13]], "#25343c", 3);
      });
      at(SKETCH.x + 646, SKETCH.y + 82, -0.7, 1, () => {
        line([[-40, 0], [34, 0]], "#a9bcc4", 6);
        line([[-26, -11], [-26, 11]], "#a9bcc4", 5);
      });
    });
    // The dial.
    disc(x, y, 184, "#235268cc");
    disc(x, y, 184, null, BRONZE, 7);
    disc(x, y, 172, null, "#6d5730", 2);
    disc(x, y, 96, null, "#6d573099", 3);
    disc(x, y, 88, null, "#6d573066", 2);
    // Signs that nobody can read any more.
    for (let i = 0; i < 36; i++) {
      at(x, y, (i / 36) * TAU, 1, () => {
        line([[104, -5], [112, roll() * 8 - 4], [104, 5]], `${BRONZE}99`, 2);
        if (i % 2) line([[118, -4], [118, 4]], `${BRONZE}99`, 2);
      });
    }
    for (let i = 0; i < 34; i++) {
      let [px, py] = [x - 300 + roll() * 600, y - 190 + roll() * 380];
      const crack: [number, number][] = [[px, py]];
      for (let k = 0; k < 3; k++) crack.push([(px += roll() * 50 - 25), (py += roll() * 40 - 20)]);
      line(crack, "#bfe9f733", 1.6);
    }
    for (let i = 0; i < 12; i++) {
      at(x, y, (i / 12) * TAU, 1, () => {
        const l = i % 3 ? 13 : 19;
        oval(198, 5, l * 0.8, l, 0, "#0006");
        shape([[198 - l * 0.6, -l + 3], [198 + l * 0.5, -l], [198 + l * 0.7, l - 4], [198 - l * 0.5, l]], "#5d727c", "#13242e", 3);
      });
    }
  },

  under(frame) {
    const { scene, next, k, time, s } = frame;
    const { stop, back, thaw, midnight, bell, part, shots } = scene.hour!;
    // The signs on the stones of the hours glow, one after the other.
    for (let i = 0; i < 12; i++) {
      const lit = bell ? i < bell.strokes : stop ? true : Math.floor(s * 2) % 12 === i;
      at(MID.x, MID.y, (i / 12) * TAU - Math.PI / 2, 1, () => {
        if (lit) glow(198, 0, 26, bell ? "#ff8a80aa" : "#8ff0ffaa");
        line([[194, -5], [200, 0], [194, 5]], bell && lit ? "#ffb3ab" : "#8ff0ff", 2.4);
      });
    }
    if (midnight) {
      const angle = midnightAngle(frame);
      onFloor(() => at(MID.x, MID.y, angle, 1, () => {
        c.fillStyle = "#04101ab8";
        c.fillRect(-500, -500, 1000, 500);
        if (!bell) return;
        // At the twelfth stroke this half is hit.
        const near = clamp(1 - (bell.at - time) / 6000);
        c.fillStyle = `rgba(255, 23, 68, ${0.1 + near * 0.28})`;
        c.fillRect(-500, -500, 1000, 500);
      }));
      hand(angle, 192, "#a5e4ffdd");
      hand(angle + Math.PI, 192, "#a5e4ffdd");
      disc(MID.x, MID.y, 11, "#d9a63a", DARK, 2.5);
    }
    if (thaw) {
      const r = mix(thaw.r, next.hour?.thaw?.r ?? thaw.r, k);
      rough(thaw.x, thaw.y, r * 1.06, 17, 9, "#cfefff55");
      rough(thaw.x, thaw.y, r, 17, 9, "#2f7fd0aa", "#bfe6ff", 3);
      for (let i = 0; i < 3; i++) arc(thaw.x, thaw.y, ((s * 26 + i * 32) % 96) * (r / 100), 0, TAU, "#d6f0ff77", 2);
    }
    if (back) for (let i = 0; i < 2; i++) arc(MID.x, MID.y, 188, -s * 4 + i * Math.PI, -s * 4 + i * Math.PI + 0.9, "#ffffff99", 8);
    if (!stop) return;
    // Time stands still: the light goes, and what hangs in the air shows where it will fly.
    onFloor(() => {
      c.fillStyle = `rgba(70, 110, 160, ${stop.last ? 0.38 : 0.28})`;
      c.fillRect(GROUND.x, GROUND.y, GROUND.w, GROUND.h);
      for (const shot of shots) {
        if (shot.mine) continue;
        const on = (far: number) => [shot.x + Math.cos(shot.a) * far, shot.y + Math.sin(shot.a) * far] as const;
        line([on(20), on(part === 3 ? 70 : 110)], "#ff525299", 2);
      }
    });
    hand(Math.atan2(stop.y - MID.y, stop.x - MID.x), clamp(Math.hypot(stop.x - MID.x, stop.y - MID.y), 60, 180), `${LIT[stop.element]}dd`);
    c.save();
    c.setLineDash([7, 6]);
    disc(stop.x, stop.y, 38, `${LIT[stop.element]}33`, "#fff", 3);
    c.restore();
  },

  figure(frame) {
    const { scene, next, k, s } = frame;
    const { echo } = scene.hour!;
    if (!echo) return;
    const to = next.hour?.echo ?? echo;
    const [x, y] = [mix(echo.x, to.x, k), mix(echo.y, to.y, k)];
    faint(0.42, () => clockman(x, y, s - 3, mixAngle(echo.faces, to.faces, k), Math.sin(s * 3) * 0.7, false, null));
    disc(x, y, 58, null, "#90caf9aa", 2);
  },

  body(ball, frame) {
    const { scene, faces, time, s } = frame;
    const { stop, form } = scene.hour!;
    const mine = ownTime(frame);
    // The pendulum goes over the fan when the swing lands.
    const swing = scene.marks.find((m) => m.look === "swing");
    const landed = frame.landed.find((m) => m.look === "swing" && time >= m.at);
    let pendulum = form === "pendulum" ? Math.sin(s * 3) * 0.6 : 2.4;
    if (swing) pendulum = mix(0.2, 1.3, ease((time - swing.from) / (swing.at - swing.from)));
    if (landed) pendulum = mix(1.3, -1.6, ease((time - landed.at) / 200));
    if (scene.marks.some((m) => m.look === "throw")) pendulum = 0;
    if (stop) glow(ball.x, ball.y, 90, "#8ff0ff77");
    const cape = capeNow(ball.element, s);
    // A ring in the new color, so that nobody misses the change.
    if (cape.u < 1) faint(1 - cape.u, () => disc(ball.x, ball.y, 60 + 90 * ease(cape.u), null, ELEMENT_COLORS[cape.next], 10));
    clockman(ball.x, ball.y, mine, faces, pendulum, ball.element === "water", cape);
  },

  over(frame) {
    const { scene, next, k, time } = frame;
    const { shots, stop, bell, volley } = scene.hour!;
    const after = new Map((next.hour?.shots ?? []).map((shot) => [shot.id, shot]));
    for (const shot of shots) {
      const to = after.get(shot.id) ?? shot;
      const [x, y] = [mix(shot.x, to.x, k), mix(shot.y, to.y, k)];
      if (!shot.mine) {
        at(x, y, shot.a, 1, () => shape([[-14, -5.5], [17, 0], [-14, 5.5]], shot.element === "water" ? "#90caf9" : "#e9faff", "#2b6f92", 2));
        continue;
      }
      const r = shot.style === "magic" ? 9 : 4.5;
      glow(x, y, r * 2.6, `${LIT[shot.element]}bb`);
      if (shot.style === "ranged") at(x, y, shot.a, 1, () => line([[-13, 0], [0, 0]], LIT[shot.element], 3));
      disc(x, y, r, ELEMENT_COLORS[shot.element], "#fff", 1.8);
    }
    const count = (text: string, size: number, color: string) => {
      c.font = `bold ${size}px sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineWidth = 6;
      c.strokeStyle = "#0009";
      c.strokeText(text, MID.x, MID.y - 150);
      c.fillStyle = color;
      c.fillText(text, MID.x, MID.y - 150);
    };
    if (stop) count(String(Math.max(1, Math.ceil((stop.until - time) / 1000))), 40, "#dff6ff");
    else if (bell && bell.strokes > 0) count(String(bell.strokes), 40, "#ff8a80");
    if (volley && volley.hits >= 5) {
      const he = frame.balls.find((b) => scene.quiet?.includes(b.id));
      if (he) {
        c.font = "bold 20px sans-serif";
        c.textAlign = "center";
        c.lineWidth = 5;
        c.strokeStyle = "#000b";
        c.strokeText(`${volley.hits} hits!`, he.x, he.y - 66);
        c.fillStyle = "#ffd54f";
        c.fillText(`${volley.hits} hits!`, he.x, he.y - 66);
      }
    }
    // Flakes that hang in the air; they only fall when the time goes on.
    for (let i = 0; i < 40; i++) {
      const [x, y] = [MID.x - 400 + ((i * 137 + own.s * 9) % 800), MID.y - 260 + ((i * 71 + own.s * 22 + 5200) % 520)];
      disc(x, y, 1.6 + (i % 3) * 0.6, "#e9faff99");
    }
  },

  bolt() {},

  // A grain of time.
  sting(id, s) {
    for (let i = 1; i < 5; i++) disc(-i * 5.5, Math.sin(s * 6 + id + i) * 1.6, 2.6 - i * 0.45, "#ffd98a99");
    glow(0, 0, 13, "#ffca5caa");
    at(0, 0, s * 5 + id, 1, () => shape([[-5, 0], [0, -4], [5, 0], [0, 4]], "#ffe3a1", "#6b4a16", 1.5));
  },

  landed(mark, u) {
    if (mark.look === "home") return;
    if (mark.shape === "fan") {
      const [half, k] = [mark.half, ease(u * 2.2)];
      faint(1 - u, () => {
        for (const r of [0.6, 0.8, 0.97]) arc(mark.x, mark.y, mark.r * r, mark.a + half - 2 * half * k, mark.a + half, "#ffe9b0", 6 * r);
      });
      if (mark.look === "swing" || mark.look === "echo") burst(mark.x + Math.cos(mark.a) * 90, mark.y + Math.sin(mark.a) * 90, u, BRONZE_BITS, 8, 70);
    } else if (mark.shape === "lane") {
      // Out and back, on its chain.
      const far = mark.look === "pull" ? mark.l * (1 - ease(u * 1.6)) : mark.l * ease(u * 2.4);
      at(mark.x, mark.y, mark.a, 1, () => {
        line([[30, 0], [Math.max(30, far), 0]], DARK, 6);
        line([[30, 0], [Math.max(30, far), 0]], "#d9a63a", 3);
        disc(Math.max(30, far), 0, 15, "#d9a63a", DARK, 3);
      });
    }
  },

  note({ scene }) {
    const { stop, back, bell, part } = scene.hour!;
    if (stop?.last) return "The thirteenth stroke: fill the air with shots, at the middle";
    if (stop) return "The time stands still. Shoot at where the hand points";
    if (bell) return "At the twelfth stroke the dark half is hit";
    if (back) return "The time runs back: your shots come home";
    return part === 1 ? "His echo does it all again, three seconds later" : null;
  },
};
