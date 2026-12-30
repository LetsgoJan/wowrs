import type { ComponentType } from "react";
import { AbsoluteFill, Freeze, Sequence } from "remotion";

/** Moments of a video next to each other, five in a row, to look at (see tools/stills.mjs): in one page, so what is painted once is painted once. */
export interface SheetProps extends Record<string, unknown> {
  id: string;
  frames: number[];
}
export interface Shown {
  component: ComponentType<any>;
  props: Record<string, unknown>;
  width: number;
  height: number;
}
const PER_ROW = 5;
const WIDTH = 360;

export const sheetSize = (shown: Shown, count: number) => ({
  width: Math.min(PER_ROW, count) * WIDTH,
  height: Math.ceil(count / PER_ROW) * Math.round((WIDTH * shown.height) / shown.width),
});

export function Sheet({ shown, frames }: { shown: Shown; frames: readonly number[] }) {
  const scale = WIDTH / shown.width;
  const Video = shown.component;
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff" }}>
      {frames.map((frame, i) => (
        <div key={i} style={{ position: "absolute", left: (i % PER_ROW) * WIDTH, top: Math.floor(i / PER_ROW) * Math.round(shown.height * scale), width: shown.width, height: shown.height, transform: `scale(${scale * 0.995})`, transformOrigin: "0 0", overflow: "hidden" }}>
          <Sequence width={shown.width} height={shown.height} layout="none"><Freeze frame={frame}><Video {...shown.props} /></Freeze></Sequence>
        </div>
      ))}
    </AbsoluteFill>
  );
}
