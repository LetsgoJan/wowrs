import { AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useVideoConfig } from "remotion";
import { GameCanvas, type DrawFrame } from "../GameCanvas";
import { useTitleFont } from "../GameTitle";
import { REST } from "./rest";
import { START } from "./start";
import { usePictures } from "./pictures";
import { line, SUBTITLES, VOICE_FILE } from "./times";
import { TOWN } from "./town";
import { WORK } from "./work";

/** "It's only AI slop if you stop": the first rough version of the whole video (see PLAN.md). */

const SCENES = [...START, ...TOWN, ...WORK, ...REST];

const drawScene: DrawFrame = (ctx, w, h, ms) => {
  const t = ms / 1000;
  (SCENES.findLast((s) => s.from <= t + 0.001) ?? SCENES[0]).draw(ctx, w, h, t);
};
const drawSubtitle: DrawFrame = (ctx, w, h, ms) => {
  const t = ms / 1000;
  const now = SUBTITLES.findLast((s) => s.at <= t);
  if (!now || t > now.until) return;
  ctx.font = '600 42px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(now.text).width + 50;
  ctx.fillStyle = "rgba(8, 9, 14, 0.8)";
  ctx.fillRect((w - width) / 2, h - 108, width, 68);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(now.text, w / 2, h - 73);
};

export function SlopVideo() {
  useTitleFont();
  const ready = usePictures();
  const { fps } = useVideoConfig();
  const boss = line("fun2");
  return (
    <AbsoluteFill style={{ backgroundColor: "#14161d" }}>
      <Audio src={staticFile(VOICE_FILE)} />
      <Sequence from={Math.round(boss.from * fps)} durationInFrames={Math.round((boss.to - boss.from) * fps)}>
        <OffthreadVideo src={staticFile("slop/boss.mp4")} muted style={{ width: "100%", height: "100%" }} />
      </Sequence>
      {ready && <GameCanvas draw={drawScene} />}
      {ready && <GameCanvas draw={drawSubtitle} />}
    </AbsoluteFill>
  );
}
