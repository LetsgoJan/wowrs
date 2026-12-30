import "@fontsource/pirata-one/latin-400.css";
import { useEffect, useState } from "react";
import { useDelayRender } from "remotion";

export const TITLE_FONT = "Pirata One";

/** Holds the render until the font of the title is there. */
export function useTitleFont(): void {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading the title font"));
  useEffect(() => {
    document.fonts.load(`100px "${TITLE_FONT}"`).then((fonts) => {
      if (fonts.length === 0) throw new Error(`The font ${TITLE_FONT} is missing`);
      continueRender(handle);
    }).catch(cancelRender);
  }, [handle, continueRender, cancelRender]);
}

/** The name of the game with the look of the h1 on the title screen (client/style.css), scaled to the size of the video. */
export function GameTitle({ size, opacity, scale }: { size: number; opacity: number; scale: number }) {
  return (
    <div
      style={{
        padding: "0 0.08em",
        fontFamily: `"${TITLE_FONT}"`,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: "0.03em",
        whiteSpace: "nowrap",
        background: "linear-gradient(#fff3c4 18%, #e8c467 45%, #a9741f 72%, #f0cf7a 88%)",
        backgroundClip: "text",
        color: "transparent",
        filter: "drop-shadow(0 0.015em 0 #3b250a) drop-shadow(0 0.03em 0.05em rgba(0, 0, 0, 0.9)) drop-shadow(0 0 0.14em rgba(255, 150, 40, 0.45))",
        opacity,
        transform: `scale(${scale})`,
      }}
    >
      Prymoris
    </div>
  );
}
