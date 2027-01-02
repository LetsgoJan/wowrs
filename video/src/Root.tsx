import { Composition, Still } from "remotion";
import { CombatShort } from "./combatShort/CombatShort";
import { Thumbnail } from "./combatShort/Thumbnail";
import { SHORT_SECONDS } from "./combatShort/timing";
import { HourShort } from "./hourShort/HourShort";
import { Thumbnail as HourThumbnail } from "./hourShort/Thumbnail";
import { SHORT_SECONDS as HOUR_SECONDS } from "./hourShort/timing";
import { SlopBored, SlopVideo } from "./slopVideo/SlopVideo";
import { VIDEO_SECONDS as SLOP_SECONDS } from "./slopVideo/times";
import { Sheet, sheetSize, type SheetProps, type Shown } from "./Sheet";
import { TITLE_SECONDS, TitleIntro } from "./TitleIntro";

const FPS = 60;

interface Video extends Shown {
  seconds: number;
}
const LANDSCAPE = { width: 1920, height: 1080 };
const PORTRAIT = { width: 1080, height: 1920 };
/** Every video that can be rendered; the same scenes in landscape (YouTube) and portrait (Shorts). */
const VIDEOS: Record<string, Video> = {
  Title: { component: TitleIntro, props: {}, seconds: TITLE_SECONDS, ...LANDSCAPE },
  TitlePortrait: { component: TitleIntro, props: {}, seconds: TITLE_SECONDS, ...PORTRAIT },
  CombatShort: { component: CombatShort, props: {}, seconds: SHORT_SECONDS, ...PORTRAIT },
  HourShort: { component: HourShort, props: {}, seconds: HOUR_SECONDS, ...PORTRAIT },
  SlopVideo: { component: SlopVideo, props: {}, seconds: SLOP_SECONDS, ...LANDSCAPE },
  SlopBored: { component: SlopBored, props: {}, seconds: 6, ...LANDSCAPE },
};

const SheetOf = ({ id, frames }: SheetProps) => <Sheet shown={VIDEOS[id]} frames={frames} />;

export function Root() {
  return (
    <>
      {Object.entries(VIDEOS).map(([id, { component, props, seconds, width, height }]) => (
        <Composition key={id} id={id} component={component} defaultProps={props} durationInFrames={Math.round(seconds * FPS)} fps={FPS} width={width} height={height} />
      ))}
      <Still id="CombatShortThumbnail" component={Thumbnail} width={1080} height={1920} />
      <Still id="HourShortThumbnail" component={HourThumbnail} width={1080} height={1920} />
      <Composition
        id="Sheet" component={SheetOf} defaultProps={{ id: "Title", frames: [0] }} durationInFrames={100_000} fps={FPS} width={1080} height={1080}
        calculateMetadata={({ props }) => sheetSize(VIDEOS[props.id], props.frames.length)}
      />
    </>
  );
}
