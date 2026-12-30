import { AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { drawMoving, drawStill } from "../../../packages/client/src/titleScene";
import { GameCanvas } from "../GameCanvas";
import { GameTitle, useTitleFont } from "../GameTitle";
import { bigText, pop, type Ctx } from "./draw";
import { drawDuel } from "./duel";
import { drawFusion } from "./fusion";
import { drawOverlay } from "./overlay";
import { AT, SHORT_SECONDS, VOICE_FILE } from "./timing";
import { drawWireFight } from "./wireFight";

/** A short about the combat styles and the elements together. Everything in it is drawn in code, with the shapes of the game. */

/** The title screen of the game, that comes closer. */
function drawCastle(ctx: Ctx, w: number, h: number, ms: number): void {
  const zoom = 1 + (0.06 * ms) / ((SHORT_SECONDS - AT.end) * 1000);
  ctx.translate(w / 2, h * 0.7);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h * 0.7);
  drawStill(ctx, w, h);
  drawMoving(ctx, w, h, ms);
}

function drawEndText(ctx: Ctx, w: number, _h: number, ms: number): void {
  const t = ms / 1000;
  bigText(ctx, "FREE IN YOUR BROWSER", w / 2, 860, 66, "#ffffff", pop(t, 1.15));
  bigText(ctx, "NO ACCOUNT NEEDED", w / 2, 960, 66, "#ffffff", pop(t, 2.3));
  bigText(ctx, "prymoris.fly.dev", w / 2, 1110, 76, "#ffe08a", pop(t, 1.5));
}

function EndCard() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  return (
    <AbsoluteFill>
      <GameCanvas draw={drawCastle} />
      <AbsoluteFill style={{ top: 660, height: 0, alignItems: "center", justifyContent: "center" }}>
        <GameTitle size={260} opacity={interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" })} scale={interpolate(enter, [0, 1], [1.4, 1])} />
      </AbsoluteFill>
      <GameCanvas draw={drawEndText} />
    </AbsoluteFill>
  );
}

export function CombatShort() {
  useTitleFont();
  const { fps } = useVideoConfig();
  const frames = (seconds: number) => Math.round(seconds * fps);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Audio src={staticFile(VOICE_FILE)} />
      <Sequence durationInFrames={frames(AT.gameplay)}><GameCanvas draw={drawFusion} /></Sequence>
      <GameCanvas draw={drawDuel} />
      <GameCanvas draw={drawWireFight} />
      <GameCanvas draw={drawOverlay} />
      <Sequence from={frames(AT.end)}><EndCard /></Sequence>
    </AbsoluteFill>
  );
}
