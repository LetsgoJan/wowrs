import { CREW_INFO, SHOUT_CLOSE, SHOUT_FAR, type TuskerScene } from "@prymoris/shared";
import { at, c, clamp, dice, disc, dust, line, mix, mixAngle, oval, rough, shape, TAU } from "../solo/brush";
import { dashes, plate, say, type CrewArt } from "./crewArt";

const { width: W, height: H } = CREW_INFO.tusker;

/** Tusker: a forest, the boar and what falls. */
export const tuskerArt: CrewArt<TuskerScene> = {
  ground() {
    c.fillStyle = "#5d6440";
    c.fillRect(0, 0, W, H);
    dust(90, 23, ["#666d47", "#545b39", "#6d6a45"], 14, 55, { x: 0, y: 0, w: W, h: H });
    const q = dice(5);
    for (let i = 0; i < 260; i++) oval(q() * W, q() * H, 4, 2, q() * TAU, ["#8a7440", "#77693c", "#4d5533"][i % 3]);
  },
  under({ scene, next, k, s, balls }) {
    for (const m of scene.mud) {
      rough(m.x, m.y, m.r + 4, 16, 12, "#4a3826", "#33261a", 3, 1.05, 0.95);
      rough(m.x - 4, m.y - 3, m.r * 0.62, 12, 8, "#5b4630");
      for (let i = 0; i < 3; i++) disc(m.x + Math.cos(i * 2.2) * 22, m.y + Math.sin(i * 2.2) * 18, 3 + 2 * Math.sin(s * 2 + i), "#6d5539");
    }
    for (const t of scene.fallen) {
      const [dx, dy] = [Math.cos(t.a), Math.sin(t.a)];
      line([[t.x, t.y], [t.x + dx * 58, t.y + dy * 58]], "#2a211a", 14);
      line([[t.x, t.y], [t.x + dx * 58, t.y + dy * 58]], "#9a8b7a", 8);
    }
    const prey = scene.prey ? balls.get(scene.prey) : undefined;
    const [x, y] = [mix(scene.boar.x, next.boar.x, k), mix(scene.boar.y, next.boar.y, k)];
    if (prey) {
      // How much the next shout is worth: the line gets thicker and redder when the boar is close.
      const nerve = clamp((SHOUT_FAR - Math.hypot(prey.x - x, prey.y - y)) / (SHOUT_FAR - SHOUT_CLOSE));
      dashes([4, 10], () => line([[x, y], [prey.x, prey.y]], `rgba(255,${Math.round(210 - 130 * nerve)},${Math.round(120 - 60 * nerve)},.8)`, 2 + 5 * nerve));
      disc(prey.x, prey.y, 19, null, "#ff6b57", 3);
    }
    for (const id of scene.ready) {
      const b = balls.get(id);
      if (b) disc(b.x, b.y, 15, null, "#ffffffaa", 2);
    }
    const run = scene.boar.state === "charge" ? Math.sin(s * 26) * 5 : 0;
    oval(x + 4, y + 7, 28, 19, scene.boar.a, "#0005");
    at(x, y, mixAngle(scene.boar.a, next.boar.a, k), 0.9, () => {
      for (const [lx, ly, side] of [[17, 13, 1], [17, -13, -1], [-15, 13, -1], [-15, -13, 1]]) oval(lx + run * side, ly, 6, 4, 0, "#2a1c14", "#140c08", 1.5);
      oval(-4, 0, 29, 18, 0, "#5a3f2e", "#1d120b", 3);
      shape([[-28, 0], [-16, -3], [16, 0], [-16, 3]], "#33221a");
      oval(22, 0, 12, 10, 0, "#6b4b37", "#1d120b", 2.5);
      oval(32, 0, 5, 6, 0, "#a87a68", "#1d120b", 1.5);
      for (const side of [-1, 1]) {
        line([[27, 6 * side], [35, 11 * side], [40, 8 * side]], "#f3ead2", 3.5);
        disc(22, 5 * side, 1.8, scene.boar.state === "charge" ? "#ff4a36" : "#120a06");
      }
    });
    if (scene.boar.state === "dazed") for (let i = 0; i < 4; i++) disc(x + Math.cos(s * 6 + i * 1.57) * 22, y - 26 + Math.sin(s * 6 + i * 1.57) * 6, 3.5, "#ffe27a", "#5a4308", 1);
  },
  body(ball) {
    if (ball.name === "Living Tree") {
      rough(ball.x + 5, ball.y + 7, 27, 12, ball.x, "#0004");
      rough(ball.x, ball.y, 27, 12, ball.x, "#2e8038", "#143a19", 3);
      rough(ball.x - 5, ball.y - 5, 14, 9, ball.y, "#4ba352");
    } else if (ball.name === "Dead Tree") {
      const q = dice(ball.x * 7 + ball.y);
      oval(ball.x + 4, ball.y + 5, 14, 12, 0, "#0004");
      for (let i = 0; i < 6; i++) {
        const [a, l] = [i * 1.05 + q() * 0.6, 17 + q() * 10];
        line([[ball.x, ball.y], [ball.x + Math.cos(a) * l, ball.y + Math.sin(a) * l]], "#2a211a", 6);
        line([[ball.x, ball.y], [ball.x + Math.cos(a) * l, ball.y + Math.sin(a) * l]], "#b0a08c", 3);
      }
      disc(ball.x, ball.y, 10, "#9a8b7a", "#2a211a", 2.5);
    } else disc(ball.x, ball.y, ball.radius, "#c9a878", "#2a211a", 2.5);
  },
  over({ scene, time, myId }) {
    for (const o of scene.shouts) {
      const u = clamp((time - o.at) / 600);
      for (let i = 0; i < 3; i++) disc(o.x, o.y, 18 + 60 * u + i * 9, null, `rgba(255,255,255,${0.85 * (1 - u)})`, 3);
    }
    plate(W / 2 - 170, 12, 340, 40);
    say(`${scene.trees} ${scene.trees === 1 ? "tree" : "trees"} in this charge`, W / 2, 33, 21, scene.trees > 0 ? "#ffd54f" : "#fff");
    if (scene.boar.state !== "mud" && scene.boar.state !== "dazed") say(myId && scene.ready.includes(myId) ? "You can shout" : "Wait for another shout", W / 2, 68, 17, myId && scene.ready.includes(myId) ? "#fff" : "#c9c1b4");
  },
};
