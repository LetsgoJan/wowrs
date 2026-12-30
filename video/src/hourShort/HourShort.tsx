import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { GameCanvas } from "../GameCanvas";
import { useTitleFont } from "../GameTitle";
import { EndCard } from "../shorts/EndCard";
import { drawCaptions } from "./captions";
import { drawFight } from "./fight";
import { drawBending } from "./ring";
import { AT, END, SOUND_FILE } from "./timing";

/** A short about The Stopped Hour, drawn in code with the shapes of the game. */
export function HourShort() {
  useTitleFont();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Audio src={staticFile(SOUND_FILE)} />
      <GameCanvas draw={drawFight} />
      <GameCanvas draw={drawBending} />
      <GameCanvas draw={drawCaptions} />
      <Sequence from={Math.round(AT.end * fps)}><EndCard {...END} /></Sequence>
    </AbsoluteFill>
  );
}
