import { CREW_INFO, HAMMER_LANES, HAMMER_PERFECT_MS, type HammerNote, type HammersScene } from "@prymoris/shared";
import { c, clamp, disc, glow, line, oval, rough, shape } from "../solo/brush";
import { say, type CrewArt } from "./crewArt";
import { keys } from "../keyBindings";

const { width: W, height: H } = CREW_INFO.hammers;
export const LANE_COLORS = ["#ff7043", "#ffca3a", "#7fd1ff", "#b6e36a"];
/** Where the notes have to be struck, and how fast they come down (units per ms). */
const LINE_Y = H - 105;
const FALL = 0.19;
const LANE = 48;

/** The keys of the lanes, from left to right. */
export const LANE_KEYS = ["left", "down", "up", "right"] as const;

/** The middle of a lane of a smith. */
const laneX = (smith: number, lane: number, smiths: number) => (W * (smith + 0.5)) / smiths + (lane - (HAMMER_LANES - 1) / 2) * Math.min(LANE, W / smiths / 4.6);

function note(x: number, y: number, n: HammerNote, alpha: number): void {
  c.save();
  c.globalAlpha *= alpha;
  oval(x, y, 18, 10, 0, n.spoiled || n.done === "miss" ? "#6d605b" : LANE_COLORS[n.lane], "#160b08", 2.5);
  oval(x, y - 2, 8, 3.5, 0, "#ffffff99");
  c.restore();
}

/** Two Hammers: the lanes of all smiths next to each other, their anvils and the blade. */
export const hammersArt: CrewArt<HammersScene> = {
  ground() {
    c.fillStyle = "#4b3a36";
    c.fillRect(0, 0, W, H);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 14; x++) rough(x * 60 + (y % 2) * 30, y * 56, 34, 8, x * 13 + y * 7 + 2, ["#57443f", "#524039", "#5d4943"][(x + y * 2) % 3], "#3a2c28", 2);
  },
  under({ scene, time, myId }) {
    const smiths = scene.crew.length;
    for (let i = 0; i < smiths; i++) {
      const mine = scene.crew[i] === myId;
      const left = laneX(i, 0, smiths) - 30;
      const width = laneX(i, HAMMER_LANES - 1, smiths) + 30 - left;
      c.fillStyle = mine ? "#160d0bf2" : "#160d0b99";
      c.fillRect(left, 0, width, LINE_Y + 34);
      if (mine) {
        c.strokeStyle = "#ffb37a";
        c.lineWidth = 3;
        c.strokeRect(left, 0, width, LINE_Y + 34);
      }
      c.fillStyle = "#ffffff1c";
      for (let lane = 0; lane < HAMMER_LANES; lane++) c.fillRect(laneX(i, lane, smiths) - 1, 0, 2, LINE_Y);
      for (const bar of scene.bars) {
        for (let beat = 0; beat < 4; beat++) {
          const y = LINE_Y - (bar.at + i * bar.ms + (beat * bar.ms) / 4 - time) * FALL;
          if (y > 0 && y < LINE_Y) line([[left, y], [left + width, y]], beat === 0 ? "#ffffff66" : "#ffffff22", beat === 0 ? 2.5 : 1);
        }
      }
      line([[left, LINE_Y], [left + width, LINE_Y]], "#ffe27a", 4);
      for (let lane = 0; lane < HAMMER_LANES; lane++) {
        const x = laneX(i, lane, smiths);
        disc(x, LINE_Y, 15, "#0008", LANE_COLORS[lane], 3);
        if (mine) say(keys.label(LANE_KEYS[lane]), x, LINE_Y + 1, 13);
      }
    }
  },
  over({ scene, time, myId }) {
    const smiths = scene.crew.length;
    for (const n of scene.notes) {
      const x = laneX(n.smith, n.lane, smiths);
      const y = LINE_Y - (n.beat - time) * FALL;
      if (y < -20) continue;
      if (n.done === "hit") {
        glow(x, LINE_Y, 34, LANE_COLORS[n.lane]);
        for (let i = 0; i < 6; i++) line([[x + Math.cos(i) * 12, LINE_Y + Math.sin(i) * 12], [x + Math.cos(i) * 24, LINE_Y + Math.sin(i) * 24]], "#ffe9b0", 2.5);
        continue;
      }
      if (y > LINE_Y + 60) continue;
      // The note as it was struck, a bit before or behind the true beat: a mark shows where that is.
      const struck = LINE_Y - (n.at - time) * FALL;
      note(x, struck, n, y > LINE_Y + 12 ? 0.35 : scene.crew[n.smith] === myId ? 1 : 0.6);
      if (Math.abs(n.at - n.beat) > HAMMER_PERFECT_MS / 2) line([[x - 21, y], [x + 21, y]], "#ffffffcc", 2);
    }
    // The blade, between the smiths.
    const u = clamp(scene.blade);
    const [x, y] = [smiths === 2 ? W / 2 : W - 26, 210];
    shape([[x - 13, y + 95], [x - 13, y + 80 - 170 * u], [x, y + 60 - 170 * u], [x + 13, y + 80 - 170 * u], [x + 13, y + 95]], "#ff8a3d", "#2a120a", 3);
    line([[x, y + 88], [x, y + 72 - 170 * u]], "#ffd9a0", 3);
    c.fillStyle = "#3a2a22";
    c.fillRect(x - 22, y + 95, 44, 10);
    if (smiths === 2) {
      say("in a row", W / 2, 350, 16);
      say(String(scene.row), W / 2, 378, 32, scene.row >= 25 ? "#ffd54f" : "#fff");
    } else say(`${scene.row} in a row`, W / 2, 20, 20, "#ffd54f");
    scene.crew.forEach((id, i) => say(id === myId ? (i === 0 ? "You begin" : "You follow") : i === 0 ? "First" : `Smith ${i + 1}`, laneX(i, 1.5, smiths), 18, 17, id === myId ? "#ffb37a" : "#d8cbc4"));
  },
};
