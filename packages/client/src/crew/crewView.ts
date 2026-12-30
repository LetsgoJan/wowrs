import { CREW_INFO, CREW_RULES_MS, MAX_TEMPO, crewCamera, type BallState, type CrewJobId, type CrewScene } from "@prymoris/shared";
import { controlText } from "../controlText";
import { INVENTORY_WIDTH } from "../solo/soloView";
import { c, clamp, disc, paintOn } from "../solo/brush";
import { touchMode } from "../touchMode";
import { lanternsArt } from "./air";
import { plate, say, type CrewArt, type CrewFrame } from "./crewArt";
import type { CrewNow } from "./crewBuffer";
import { wavesArt } from "./earth";
import { backburnArt } from "./fire";
import { whipArt } from "./ice";
import { hammersArt } from "./lava";
import { tuskerArt } from "./nature";
import { netArt } from "./water";

const ART = { net: netArt, tusker: tuskerArt, waves: wavesArt, hammers: hammersArt, backburn: backburnArt, whip: whipArt, lanterns: lanternsArt } as unknown as Record<CrewJobId, CrewArt<CrewScene>>;
const GROUND_SCALE = 1.5;
/** The bar on top (pixels). */
const BAR = 58;
const NEWS_MS = 2600;

let ground: { job: CrewJobId; canvas: HTMLCanvasElement } | null = null;
function groundOf(job: CrewJobId): HTMLCanvasElement {
  if (ground?.job === job) return ground.canvas;
  const { width, height } = CREW_INFO[job];
  const canvas = document.createElement("canvas");
  canvas.width = width * GROUND_SCALE;
  canvas.height = height * GROUND_SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(GROUND_SCALE, GROUND_SCALE);
  paintOn(ctx);
  ART[job].ground();
  ground = { job, canvas };
  return canvas;
}

/** The camera of a crew job: the whole field, below the bar on top. */
export function crewView(job: CrewJobId, screen: { width: number; height: number }): { x: number; y: number; zoom: number } {
  return crewCamera(job, screen, BAR, 8, !touchMode.on && screen.width > 1000 ? INVENTORY_WIDTH : 0);
}

/** What the XP is in an hour at this pace, or null when it is too soon to say. */
export function hourly(xp: number, ms: number): number | null {
  return ms < 30_000 ? null : Math.round((xp * 3_600_000) / ms / 1000) * 1000;
}

/** Remembers when the news came, for as long as it shows. */
let shownNews: { id: number; at: number } | null = null;

/** A frame of a crew job, for render(). */
export class CrewPicture {
  /** What stands on the field has no name and no health. */
  readonly quiet: ReadonlySet<string>;
  private frame: CrewFrame;
  private art: CrewArt<CrewScene>;
  /** How long the work goes on (ms); below 0: it still has to begin. */
  private ms: number;

  constructor(
    now: CrewNow,
    balls: readonly BallState[],
    myId: string | null,
    time: number,
  ) {
    this.ms = time - (now.scene.startsAt ?? time + CREW_RULES_MS);
    this.art = ART[now.scene.job];
    this.quiet = new Set(balls.filter((b) => b.isNpc).map((b) => b.id));
    this.frame = { ...now, time, s: time / 1000, myId, balls: new Map(balls.map((b) => [b.id, b])) };
  }

  under(ctx: CanvasRenderingContext2D): void {
    const { job } = this.frame.scene;
    const { width, height } = CREW_INFO[job];
    const canvas = groundOf(job);
    paintOn(ctx);
    ctx.drawImage(canvas, 0, 0, width, height);
    ctx.save();
    this.art.under(this.frame);
    ctx.restore();
  }

  body(ctx: CanvasRenderingContext2D, ball: BallState): boolean {
    if (!ball.isNpc) return false;
    paintOn(ctx);
    ctx.save();
    this.art.body?.(ball, this.frame);
    ctx.restore();
    return true;
  }

  over(ctx: CanvasRenderingContext2D): void {
    paintOn(ctx);
    ctx.save();
    this.art.over(this.frame);
    ctx.restore();
  }

  shots(): void {}

  /** The bar on top: the tempo, the XP and the news; and at first the rules. */
  screen(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const { scene, time } = this.frame;
    const { name, rules } = CREW_INFO[scene.job];
    paintOn(ctx);
    ctx.save();
    const small = width < 720 || height < 500;
    // The menu and the own levels are on the left, the inventory is on the right.
    const middle = crewView(scene.job, { width, height });
    const x = width / 2 + (CREW_INFO[scene.job].width / 2 - middle.x) * middle.zoom;
    const w = Math.min(width - 16, small ? 330 : 520);
    plate(x - w / 2, 6, w, BAR - 12, "#120d0be6");
    if (!small) say(name, x - w / 2 + 14, 22, 15, "#e6d9b8", "left");
    if (!small) say(`Tempo ${scene.tempo.toFixed(1)}`, x - w / 2 + 14, 40, 13, "#b9ad98", "left", 500);
    const step = small ? 15 : 19;
    for (let i = 0; i < MAX_TEMPO; i++) {
      const u = clamp(scene.tempo - i);
      const cx = x + (i - (MAX_TEMPO - 1) / 2) * step - (small ? 60 : 0);
      disc(cx, 29, step * 0.38, "#ffffff1f");
      if (u > 0) disc(cx, 29, step * 0.38 * Math.sqrt(u), i >= 7 ? "#ff7043" : i >= 4 ? "#ffd54f" : "#8fd3a4");
    }
    const rate = hourly(scene.xp, this.ms);
    say(`${scene.xp.toLocaleString("en-US")} XP`, x + w / 2 - 14, 22, 15, "#ffd54f", "right");
    say(rate === null ? "" : `${(rate / 1000).toLocaleString("en-US")}k an hour`, x + w / 2 - 14, 40, 13, "#b9ad98", "right", 500);

    const { news } = scene;
    if (news && news.id !== shownNews?.id) shownNews = { id: news.id, at: time };
    if (news && shownNews && time - shownNews.at < NEWS_MS) {
      const u = (time - shownNews.at) / NEWS_MS;
      c.globalAlpha = clamp((1 - u) * 4);
      say(news.text, x, BAR + 92 - 12 * Math.min(1, u * 8), small ? 19 : 26, news.good ? "#ffe27a" : "#ff9d8a");
      c.globalAlpha = 1;
    }
    if (this.ms < 0) {
      const size = small ? 13 : 18;
      const lines = rules.flatMap((rule) => wrap(controlText(rule), w - 36, size));
      const top = height / 2 - (lines.length * (size + 9)) / 2;
      plate(x - w / 2, top - 62, w, lines.length * (size + 9) + 74, "#120d0bf2");
      say(`${name} begins in ${Math.ceil(-this.ms / 1000)}`, x, top - 34, size + 6, "#ffd54f");
      lines.forEach((text, i) => say(text, x, top + i * (size + 9), size, "#fff", "center", 500));
    }
    ctx.restore();
  }
}

/** A text in lines of at most this width. */
function wrap(text: string, width: number, size: number): string[] {
  c.font = `500 ${size}px system-ui, sans-serif`;
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines[lines.length - 1]} ${word}`.trim();
    if (c.measureText(longer).width > width) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}
