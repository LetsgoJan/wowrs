import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { GameCanvas } from "../GameCanvas";
import { useTitleFont } from "../GameTitle";
import { EndCard } from "../shorts/EndCard";
import { drawDuel } from "./duel";
import { drawFusion } from "./fusion";
import { drawOverlay } from "./overlay";
import { AT, VOICE_FILE } from "./timing";
import { drawWireFight } from "./wireFight";

/** A short about the combat styles and the elements together. Everything in it is drawn in code, with the shapes of the game. */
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
      <Sequence from={frames(AT.end)}><EndCard free={1.15} address={1.5} account={2.3} /></Sequence>
    </AbsoluteFill>
  );
}
