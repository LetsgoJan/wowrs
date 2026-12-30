import { useMemo } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { drawMoving, drawStill } from "../../../packages/client/src/titleScene";
import { GameCanvas, type DrawFrame } from "../GameCanvas";
import { GameTitle } from "../GameTitle";
import { bigText, pop } from "./draw";

/** The end of a short: the name of the game, and that it is free, over its title screen. */

/** The title screen of the game, that comes closer. */
export const drawCastle: DrawFrame = (ctx, w, h, ms) => {
  const zoom = 1 + 0.000015 * ms;
  ctx.translate(w / 2, h * 0.7);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h * 0.7);
  drawStill(ctx, w, h);
  drawMoving(ctx, w, h, ms);
};

/** `free`, `address` and `account`: when each text comes, in seconds from the start of the card. */
export function EndCard({ free, address, account, behind = drawCastle }: { free: number; address: number; account: number; behind?: DrawFrame }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const texts = useMemo<DrawFrame>(() => (ctx, w, _h, ms) => {
    const t = ms / 1000;
    bigText(ctx, "FREE IN YOUR BROWSER", w / 2, 860, 66, "#ffffff", pop(t, free));
    bigText(ctx, "NO ACCOUNT NEEDED", w / 2, 960, 66, "#ffffff", pop(t, account));
    bigText(ctx, "prymoris.fly.dev", w / 2, 1110, 76, "#ffe08a", pop(t, address));
  }, [free, address, account]);
  return (
    <AbsoluteFill>
      <GameCanvas draw={behind} />
      <AbsoluteFill style={{ top: 660, height: 0, alignItems: "center", justifyContent: "center" }}>
        <GameTitle size={260} opacity={interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" })} scale={interpolate(enter, [0, 1], [1.4, 1])} />
      </AbsoluteFill>
      <GameCanvas draw={texts} />
    </AbsoluteFill>
  );
}
