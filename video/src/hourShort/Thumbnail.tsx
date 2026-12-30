import { GameCanvas } from "../GameCanvas";
import { bigText, glow, random, type Ctx, type Point } from "../shorts/draw";
import { edges } from "./fight";
import { along, angleTo } from "./flight";
import { drawStage } from "./hall";

/** The thumbnail of the short: he leans over the player, and everything he threw hangs in the air. All that counts is in the middle 4:5. */

const YOU: Point = { x: 0, y: 74 };
const SPLINTERS = Array.from({ length: 26 }, (_, id) => {
  const place = along(YOU, -0.35 + (id / 25) * (Math.PI + 0.7), 58 + random(id) * 34);
  return { id, ...place, a: angleTo(place, YOU), mine: false, element: "ice" as const, v: 0 };
});

function drawThumbnail(ctx: Ctx, w: number, h: number): void {
  drawStage(ctx, w, h, {
    t: 1, camera: [0, 7, 6.3],
    boss: { x: 0, y: -40, faces: Math.PI / 2, form: "pendulum" },
    you: { ...YOU, angle: -Math.PI / 2, look: { element: "fire", style: "ranged" }, size: 2.4 },
    shots: SPLINTERS,
    floor: (c, under) => {
      under({ stop: undefined });
      glow(c, 0, -40, 150, "#8ff0ff", 0.9);
      glow(c, YOU.x, YOU.y, 90, "#ff5a3c", 0.75);
      c.strokeStyle = "rgba(255, 70, 70, 0.75)";
      c.lineWidth = 1.6;
      for (const s of SPLINTERS) {
        c.beginPath();
        c.moveTo(s.x, s.y);
        c.lineTo(YOU.x, YOU.y);
        c.stroke();
      }
    },
  });
  edges(ctx, w, h, "0, 6, 18", 0.7);
  bigText(ctx, "HE STOPS", w / 2, 375, 158, "#ffffff");
  bigText(ctx, "TIME", w / 2, 1545, 250, "#ffd54f");
}

export function Thumbnail() {
  return <GameCanvas draw={drawThumbnail} />;
}
