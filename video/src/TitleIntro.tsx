import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ELEMENTS } from "@prymoris/shared";
import { drawSymbolStone } from "../../packages/client/src/altars";
import { drawMoving, drawStill } from "../../packages/client/src/titleScene";
import { GameCanvas } from "./GameCanvas";
import { GameTitle, useTitleFont } from "./GameTitle";

/** The title of the game in front of the castle of its title screen, with the stones of the 7 elements. */

export const TITLE_SECONDS = 7;
/** When things come in, in seconds. */
const TITLE_AT = 1;
const STONES_AT = 2.2;
const STONE_EVERY = 0.13;
const FADE_SECONDS = 0.8;
/** How far the camera moves towards the castle. */
const ZOOM = 0.12;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number, timeMs: number): void {
  const zoom = 1 + (ZOOM * timeMs) / (TITLE_SECONDS * 1000);
  // Towards the gate of the castle, at the bottom in the middle.
  ctx.translate(width / 2, height * 0.7);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height * 0.7);
  drawStill(ctx, width, height);
  drawMoving(ctx, width, height, timeMs);
}

function drawStones(ctx: CanvasRenderingContext2D, width: number, height: number, timeMs: number): void {
  const step = Math.min(width * 0.11, height * 0.12);
  ELEMENTS.forEach((element, i) => {
    const seconds = timeMs / 1000 - STONES_AT - i * STONE_EVERY;
    if (seconds <= 0) return;
    const pop = spring({ frame: seconds * 60, fps: 60, config: { damping: 11, stiffness: 160 } });
    const x = width / 2 + (i - (ELEMENTS.length - 1) / 2) * step;
    drawSymbolStone(ctx, element, x, height * 0.62, step * 0.38 * Math.max(0.01, pop));
  });
}

export function TitleIntro() {
  useTitleFont();
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const fade = FADE_SECONDS * fps;
  const enter = spring({ frame: frame - TITLE_AT * fps, fps, config: { damping: 14, stiffness: 90 } });
  const visible = interpolate(frame, [0, fade, durationInFrames - fade, durationInFrames - 1], [0, 1, 1, 0], clamp);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={{ opacity: visible }}>
        <GameCanvas draw={drawBackground} />
        <AbsoluteFill style={{ top: height * 0.4, height: 0, alignItems: "center", justifyContent: "center" }}>
          <GameTitle
            size={Math.min(width * 0.24, height * 0.36)}
            opacity={interpolate(frame, [TITLE_AT * fps, (TITLE_AT + 0.35) * fps], [0, 1], clamp)}
            scale={interpolate(enter, [0, 1], [1.5, 1])}
          />
        </AbsoluteFill>
        <GameCanvas draw={drawStones} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
