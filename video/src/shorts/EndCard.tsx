import { useMemo, type CSSProperties } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { drawMoving, drawStill } from "../../../packages/client/src/titleScene";
import { GameCanvas, type DrawFrame } from "../GameCanvas";
import { GameTitle, TITLE_FONT } from "../GameTitle";
import { bigText, clamp01, mix, pop, ramp } from "./draw";
import { clickAt, type EndTimes } from "./endTimes";

/** The end of every video: the title screen of the game, where somebody clicks on "Play as guest". */

/** The title screen of the game, that comes closer. */
const drawCastle: DrawFrame = (ctx, w, h, ms) => {
  const zoom = 1 + 0.000015 * ms;
  ctx.translate(w / 2, h * 0.7);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h * 0.7);
  drawStill(ctx, w, h);
  drawMoving(ctx, w, h, ms);
};

const NAIL = "radial-gradient(circle at 45% 40%, #c9c4bb 0 1px, #6b665e 2px 3px, transparent 3.5px)";
/** A button of the title screen: .plank in client/style.css, and what it looks like under the mouse. */
const PLANK: CSSProperties = {
  boxSizing: "border-box",
  width: 300,
  padding: "10px 20px 12px",
  border: "3px solid #24211f",
  borderRadius: 5,
  background: [
    `${NAIL} 2px 2px / 12px 12px no-repeat`,
    `${NAIL} calc(100% - 2px) 2px / 12px 12px no-repeat`,
    `${NAIL} 2px calc(100% - 2px) / 12px 12px no-repeat`,
    `${NAIL} calc(100% - 2px) calc(100% - 2px) / 12px 12px no-repeat`,
    "repeating-linear-gradient(178deg, rgba(0, 0, 0, 0.16) 0 1px, transparent 1px 6px, rgba(255, 220, 160, 0.05) 6px 7px, transparent 7px 11px)",
    "linear-gradient(#6d4525, #4a2c15 55%, #38200e)",
  ].join(", "),
  boxShadow: "inset 0 0 0 1px rgba(255, 214, 140, 0.25), 0 0 0 1px #57504a, 0 5px 12px rgba(0, 0, 0, 0.7)",
  color: "#e8c467",
  font: `400 28px/1.1 "${TITLE_FONT}"`,
  letterSpacing: "0.04em",
  textAlign: "center",
  textShadow: "0 2px 2px #000",
};
const HOVER: CSSProperties = { filter: "brightness(1.28)", outline: "2px solid #e8c467", outlineOffset: 2 };

/** The buttons are this many times bigger than in the game; the middle of each of them. */
const SCALE = 2.6;
const LOGIN_Y = 1085;
const GUEST_Y = 1270;

function Plank({ text, y, shown, over = false, pressed = 0 }: { text: string; y: number; shown: number; over?: boolean; pressed?: number }) {
  return (
    <div style={{ position: "absolute", left: "50%", top: y, opacity: clamp01(shown * 2), transform: `translate(-50%, -50%) scale(${SCALE * (0.8 + 0.2 * shown) * (1 - 0.06 * pressed)}) translateY(${3 * pressed}px)` }}>
      <div style={{ ...PLANK, ...(over ? HOVER : {}) }}>{text}</div>
    </div>
  );
}

export function EndCard({ free, address, account }: EndTimes) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const click = clickAt({ free, address, account });
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const pressed = ramp(t, click - 0.07, click) * (1 - ramp(t, click + 0.1, click + 0.25));
  const over = useMemo<DrawFrame>(() => (ctx, w, _h, ms) => {
    const now = ms / 1000;
    bigText(ctx, "FREE IN YOUR BROWSER", w / 2, 690, 66, "#ffffff", pop(now, free));
    bigText(ctx, "NO ACCOUNT NEEDED", w / 2, 790, 66, "#ffffff", pop(now, account));
    bigText(ctx, "prymoris.fly.dev", w / 2, 910, 76, "#ffe08a", pop(now, address));

    const spot = { x: w / 2 + 235, y: GUEST_Y + 12 };
    const rings = (now - click) / 0.6;
    if (rings > 0 && rings < 1) {
      ctx.strokeStyle = `rgba(255, 240, 190, ${1 - rings})`;
      for (const [reach, width] of [[170, 12], [105, 7]]) {
        ctx.lineWidth = width * (1 - rings) + 1;
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, reach * (1 - (1 - rings) ** 3), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // The mouse comes from the lower right, in a bow, and is there just before the click.
    const way = ramp(now, click - 1.15, click - 0.3);
    if (now < click - 1.15) return;
    const down = ramp(now, click - 0.07, click) * (1 - ramp(now, click + 0.1, click + 0.25));
    ctx.translate(mix(w + 40, spot.x, way), mix(1620, spot.y, way) - Math.sin(way * Math.PI) * 60);
    ctx.scale(5.4 * (1 - 0.14 * down), 5.4 * (1 - 0.14 * down));
    ctx.beginPath();
    for (const [x, y] of [[0, 0], [0, 17], [4, 13.2], [6.8, 19.6], [9.6, 18.4], [6.9, 12.2], [12.4, 12.2]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 1.4;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0b0d16";
    ctx.stroke();
  }, [free, address, account, click]);
  return (
    <AbsoluteFill>
      <GameCanvas draw={drawCastle} />
      <AbsoluteFill style={{ top: 490, height: 0, alignItems: "center", justifyContent: "center" }}>
        <GameTitle size={260} opacity={interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" })} scale={interpolate(enter, [0, 1], [1.4, 1])} />
      </AbsoluteFill>
      <Plank text="Log in" y={LOGIN_Y} shown={pop(t, 0.35)} />
      <Plank text="Play as guest" y={GUEST_Y} shown={pop(t, 0.5)} over={t >= click - 0.42} pressed={pressed} />
      <GameCanvas draw={over} />
    </AbsoluteFill>
  );
}
