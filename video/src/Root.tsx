import { Composition, Still } from "remotion";
import { CombatShort } from "./combatShort/CombatShort";
import { Thumbnail } from "./combatShort/Thumbnail";
import { SHORT_SECONDS } from "./combatShort/timing";
import { TITLE_SECONDS, TitleIntro } from "./TitleIntro";

const FPS = 60;

/** Every video that can be rendered; the same scenes in landscape (YouTube) and portrait (Shorts). */
export function Root() {
  return (
    <>
      <Composition id="Title" component={TitleIntro} durationInFrames={TITLE_SECONDS * FPS} fps={FPS} width={1920} height={1080} />
      <Composition id="TitlePortrait" component={TitleIntro} durationInFrames={TITLE_SECONDS * FPS} fps={FPS} width={1080} height={1920} />
      <Composition id="CombatShort" component={CombatShort} durationInFrames={SHORT_SECONDS * FPS} fps={FPS} width={1080} height={1920} />
      <Still id="CombatShortThumbnail" component={Thumbnail} width={1080} height={1920} />
    </>
  );
}
