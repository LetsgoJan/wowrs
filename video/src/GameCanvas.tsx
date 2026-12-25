import { useLayoutEffect, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

/** Draws one frame: everything has to follow from timeMs, because frames are rendered in any order. */
export type DrawFrame = (ctx: CanvasRenderingContext2D, width: number, height: number, timeMs: number) => void;

/** A canvas that fills the video, for the drawing functions of the game client. `draw` should be a constant function. */
export function GameCanvas({ draw }: { draw: DrawFrame }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    draw(ctx, width, height, (frame / fps) * 1000);
    ctx.restore();
  }, [draw, frame, width, height, fps]);

  return <canvas ref={ref} width={width} height={height} style={{ position: "absolute", inset: 0 }} />;
}
