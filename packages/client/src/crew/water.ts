import { CREW_INFO, type NetScene } from "@prymoris/shared";
import { arc, at, c, disc, dust, line, mix, mixAngle, oval, rough, shape } from "../solo/brush";
import { glide, plate, say, type CrewArt } from "./crewArt";

const { width: W, height: H } = CREW_INFO.net;
const COLORS = { silver: "#dbe9ef", gold: "#ffc247", eel: "#5d7a4a" } as const;

function fish(kind: keyof typeof COLORS, wag: number): void {
  const color = COLORS[kind];
  if (kind === "eel") {
    line([[-15, wag * 4], [-7, -wag * 3], [2, wag * 2], [11, 0]], "#152b1c", 8);
    line([[-15, wag * 4], [-7, -wag * 3], [2, wag * 2], [11, 0]], color, 5);
    return;
  }
  shape([[-7, 0], [-15, -6 + wag * 3], [-15, 6 + wag * 3]], color, "#12384a", 1.5);
  oval(0, 0, 10, 4.8, 0, color, "#12384a", 1.5);
  disc(6, -1.5, 1.2, "#12384a");
}

/** The Long Net: a bay with rocks, the fish and the net. */
export const netArt: CrewArt<NetScene> = {
  ground() {
    c.fillStyle = "#357f98";
    c.fillRect(0, 0, W, H);
    dust(34, 11, ["#2f738d", "#3a889f", "#2b6a85"], 45, 130, { x: 0, y: 0, w: W, h: H });
    dust(16, 27, ["#286381"], 30, 70, { x: 0, y: 0, w: W, h: H });
  },
  under({ s, scene, next, k }) {
    for (let i = 0; i < 40; i++) {
      const [x, y] = [(i * 197 + s * 24 * Math.cos(scene.tide) + 9000) % W, (i * 113 + s * 24 * Math.sin(scene.tide) + 9000) % H];
      line([[x, y], [x + 7, y - 3], [x + 15, y]], "#ffffff22", 2);
    }
    const after = new Map(next.fish.map((f) => [f.id, f]));
    for (const f of glide(scene.fish, next.fish, k)) {
      const a = mixAngle(f.a, after.get(f.id)?.a ?? f.a, k);
      oval(f.x + 3, f.y + 5, 9, 4, a, "#0003");
      at(f.x, f.y, a, 1.15, () => fish(f.kind, Math.sin(s * 14 + f.id)));
    }
  },
  body(ball) {
    rough(ball.x + 4, ball.y + 6, ball.radius + 3, 12, ball.x, "#0003");
    rough(ball.x, ball.y, ball.radius, 11, ball.x + 3, "#6f7a7c", "#2f3b40", 3);
    rough(ball.x - 5, ball.y - 5, ball.radius * 0.5, 8, ball.y, "#8b9698");
    arc(ball.x, ball.y, ball.radius + 6, 0.4, 2.4, "#ffffff55", 2);
  },
  over({ scene, next, k, balls }) {
    scene.nets.forEach((net, n) => {
      const to = next.nets[n] ?? net;
      const points = Array.from({ length: net.length / 2 }, (_, i) => [mix(net[i * 2], to[i * 2] ?? net[i * 2], k), mix(net[i * 2 + 1], to[i * 2 + 1] ?? net[i * 2 + 1], k)] as [number, number]);
      // The ends are in the hands of the players.
      const [a, b] = [balls.get(scene.crew[n]), balls.get(scene.crew[n + 1])];
      if (a) points[0] = [a.x, a.y];
      if (b) points[points.length - 1] = [b.x, b.y];
      line(points, "#1b2f38", 6);
      line(points, scene.tight[n] ? "#ff8a5c" : "#f0dfb4", 3);
      points.forEach(([x, y], i) => i % 2 === 1 && disc(x, y, 4, scene.tight[n] ? "#ffd54f" : "#d9542b", "#1b2f38", 1.2));
    });
    const { kind, count, without } = scene.order;
    plate(W / 2 - 190, 12, 380, 44);
    at(W / 2 - 160, 34, 0, 1.5, () => fish(kind, 0));
    say(`${count} ${kind}${without ? `, no ${without}` : ""}`, W / 2 - (without ? 25 : 0), 35, 24, "#ffe9b0");
    if (without) {
      at(W / 2 + 152, 34, 0, 1.5, () => fish(without, 0));
      line([[W / 2 + 134, 22], [W / 2 + 170, 46]], "#ff5a48", 4);
    }
    const tight = scene.tight.some(Boolean);
    say(tight ? "Tight: gold jumps out" : "Slack: eels slip out", W / 2, 72, 17, tight ? "#ffb38f" : "#cfe6d2");
  },
};
