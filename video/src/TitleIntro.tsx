import "@fontsource/pirata-one/latin-400.css";
import { useEffect, useState } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useDelayRender, useVideoConfig } from "remotion";
import { ELEMENTS } from "@prymoris/shared";
import { drawSymbolStone } from "../../packages/client/src/altars";
import { drawMoving, drawStill } from "../../packages/client/src/titleScene";
import { GameCanvas } from "./GameCanvas";

/** The title of the game in front of the castle of its title screen, with the stones of the 7 elements. */

export const TITLE_SECONDS = 7;
/** When things come in, in seconds. */
const TITLE_AT = 1;
const STONES_AT = 2.2;
const STONE_EVERY = 0.13;
const FADE_SECONDS = 0.8;
/** How far the camera moves towards the castle. */
const ZOOM = 0.12;

const TITLE_FONT = "Pirata One";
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

/** Holds the render until the font of the title is there. */
function useTitleFont(): void {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading the title font"));
  useEffect(() => {
    document.fonts.load(`100px "${TITLE_FONT}"`).then((fonts) => {
      if (fonts.length === 0) throw new Error(`The font ${TITLE_FONT} is missing`);
      continueRender(handle);
    }).catch(cancelRender);
  }, [handle, continueRender, cancelRender]);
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
          {/* The look of the h1 on the title screen (client/style.css), scaled to the size of the video. */}
          <div
            style={{
              padding: "0 0.08em",
              fontFamily: `"${TITLE_FONT}"`,
              fontSize: Math.min(width * 0.24, height * 0.36),
              lineHeight: 1,
              letterSpacing: "0.03em",
              whiteSpace: "nowrap",
              background: "linear-gradient(#fff3c4 18%, #e8c467 45%, #a9741f 72%, #f0cf7a 88%)",
              backgroundClip: "text",
              color: "transparent",
              filter: "drop-shadow(0 0.015em 0 #3b250a) drop-shadow(0 0.03em 0.05em rgba(0, 0, 0, 0.9)) drop-shadow(0 0 0.14em rgba(255, 150, 40, 0.45))",
              opacity: interpolate(frame, [TITLE_AT * fps, (TITLE_AT + 0.35) * fps], [0, 1], clamp),
              transform: `scale(${interpolate(enter, [0, 1], [1.5, 1])})`,
            }}
          >
            Prymoris
          </div>
        </AbsoluteFill>
        <GameCanvas draw={drawStones} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
