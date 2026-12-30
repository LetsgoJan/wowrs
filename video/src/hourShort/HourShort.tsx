import { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { GameCanvas } from "../GameCanvas";
import { useTitleFont } from "../GameTitle";
import { EndCard } from "../shorts/EndCard";
import { drawCaptions } from "./captions";
import { drawBehind, fightScenes } from "./fight";
import { drawBending, drawRing } from "./ring";
import { AT } from "./timing";

/**
 * A short about The Stopped Hour, drawn in code with the shapes of the game. It has two openings (far: the time stops while
 * you watch; close: it already stands still) and two endings (the castle of the title screen, or the boss that waits).
 */
export type HourShortProps = { opening: "far" | "close"; ending: "castle" | "boss"; sound: string };

export function HourShort({ opening, ending, sound }: HourShortProps) {
  useTitleFont();
  const { fps } = useVideoConfig();
  const fight = useMemo(() => fightScenes(opening === "close", drawRing), [opening]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Audio src={staticFile(sound)} />
      <GameCanvas draw={fight} />
      <GameCanvas draw={drawBending} />
      <GameCanvas draw={drawCaptions} />
      <Sequence from={Math.round(AT.end * fps)}>
        <EndCard free={1.3} address={1.95} account={3.1} {...(ending === "boss" ? { behind: drawBehind } : {})} />
      </Sequence>
    </AbsoluteFill>
  );
}
