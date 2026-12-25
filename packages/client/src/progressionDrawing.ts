import { ELEMENT_COLORS, type Element, type ProgressionBranch, type ProgressionNode } from "@prymoris/shared";
import { mixColors } from "./figure";
import { drawProgressionIcon } from "./progressionIcons";
import { pointOnLine, type PlacedBoard, type PlacedLine, type PlacedNode } from "./progressionLayout";

/**
 * Draws the progression board (see Progression in docs/DESIGN.md): coins on a dark table, tied together with lines that
 * light up as far as the player came.
 */

/** Which part of the board is in the picture: the point in the middle, and how many pixels a unit is. */
export interface BoardView {
  x: number;
  y: number;
  zoom: number;
}

export const BRANCH_COLORS: Record<ProgressionBranch, string> = { Explorer: "#6fbf73", Disciple: "#7db4e6", Collector: "#e8c467", Gladiator: "#e0705a" };
/** Smaller than this only the branches have a picture and a name; the rest are dots. */
export const DOTS_BELOW = 0.42;

const TABLE = "#15110e";
const DARK = "#0c0907";
const FACE = "#221b15";
const LINE = "#4d4234";
const TEXT = "#f3e6c8";
const DIM = "#b0a184";
const DECOR = "#3a3024";
const MIDDLE_COLOR = "#f3e3b8";
const TITLE_FONT = '"Pirata One", "Old English Text MT", serif';
const BOOK_FONT = 'Georgia, "Times New Roman", serif';
/** A medallion is drawn 74 units wide, a bit wider than its node. */
const COIN_UNITS = 74;
const COIN_SIZE = 1.24;

export function colorOf({ node, branch, parent }: PlacedNode): string {
  if (node.element) return ELEMENT_COLORS[node.element];
  if (node.kind !== "main" && node.kind !== "sub" && parent && parent.node.kind !== "root") return colorOf(parent);
  return branch ? BRANCH_COLORS[branch] : MIDDLE_COLOR;
}

const isBranch = (n: ProgressionNode) => n.kind === "root" || n.kind === "main" || n.kind === "sub";
const reached = (n: ProgressionNode) => n.state === "done" || n.state === "busy";

/** How large the medallion of a node is on the screen, in pixels; null: only a dot. */
export function coinPixels({ node, size }: PlacedNode, zoom: number): number | null {
  if (zoom >= DOTS_BELOW) return size * zoom * COIN_SIZE;
  if (!isBranch(node)) return null;
  // The branches do not get smaller any more, but on a very small board they do.
  return size * COIN_SIZE * Math.min(DOTS_BELOW, zoom * 1.7);
}

/** The pictures, each drawn once: the board is drawn again for every step of a drag. */
const pictures = new Map<string, HTMLCanvasElement>();
const PICTURE_PIXELS = 160;
const PICTURE_UNITS = 46;

function picture(icon: string, own: Element): HTMLCanvasElement {
  const key = icon === "me" ? `me:${own}` : icon;
  let canvas = pictures.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = PICTURE_PIXELS;
    const ctx = canvas.getContext("2d")!;
    ctx.translate(PICTURE_PIXELS / 2, PICTURE_PIXELS / 2);
    ctx.scale(PICTURE_PIXELS / PICTURE_UNITS, PICTURE_PIXELS / PICTURE_UNITS);
    drawProgressionIcon(ctx, icon, own);
    pictures.set(key, canvas);
  }
  return canvas;
}

/** The small faint drawings on the table, per branch: hills, trees and waves; stars; coins; swords and palisades. */
const DECORATIONS: Record<ProgressionBranch, string[]> = {
  Explorer: ["M-26 14L-6 -20L14 14M2 0L14 -14L32 14", "M0 -20L12 4H-12ZM0 4V14M22 -10L31 8H13ZM22 8V16", "M-26 0Q-19 -8 -12 0T2 0T16 0T30 0M-14 10Q-7 2 0 10T14 10T28 10"],
  Disciple: ["M0 -20L4 -4L20 0L4 4L0 20L-4 4L-20 0L-4 -4Z", "M0 -10L2 -2L10 0L2 2L0 10L-2 2L-10 0L-2 -2Z"],
  Collector: ["M0 -18L5 -6L18 -5L8 4L11 17L0 10L-11 17L-8 4L-18 -5L-5 -6Z", "M-14 0A14 14 0 1 0 14 0A14 14 0 1 0 -14 0M-8 0A8 8 0 1 0 8 0A8 8 0 1 0 -8 0"],
  Gladiator: ["M-28 16V-10L-22 -18L-16 -10V16ZM-10 16V-10L-4 -18L2 -10V16ZM8 16V-10L14 -18L20 -10V16ZM-32 4H26", "M-16 16L14 -14M16 16L-14 -14M-16 6L-6 16M16 6L6 16"],
};

interface Decoration {
  x: number;
  y: number;
  path: Path2D;
}

/** Strews the decorations over the parts of the table where nothing else is. */
function strewDecorations(board: PlacedBoard): Decoration[] {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const onLines = board.lines.flatMap((line) => Array.from({ length: 19 }, (_, i) => pointOnLine(line, (i + 1) / 20)));
  const paths = Object.fromEntries(Object.entries(DECORATIONS).map(([branch, list]) => [branch, list.map((d) => new Path2D(d))])) as Record<ProgressionBranch, Path2D[]>;
  const placed: Decoration[] = [];
  for (let i = 0; i < 6000 && placed.length < 220; i++) {
    const x = board.left + random() * (board.right - board.left);
    const y = board.top + random() * (board.bottom - board.top);
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < 165)) continue;
    if (board.nodes.some((n) => Math.abs(n.x - x) < 130 && y - n.y > -95 && y - n.y < 120)) continue;
    if (onLines.some(([lx, ly]) => Math.hypot(lx - x, ly - y) < 62)) continue;
    const angle = (Math.atan2(y, x) * 180) / Math.PI;
    const quarter = angle > -142 && angle < -38 ? "Disciple" : angle >= -38 && angle < 38 ? "Collector" : angle >= 38 && angle < 142 ? "Gladiator" : "Explorer";
    placed.push({ x, y, path: paths[quarter][Math.floor(random() * paths[quarter].length)] });
  }
  return placed;
}

export class BoardDrawing {
  private board: PlacedBoard;
  /** The element of the player, for the little man in the middle. */
  private own: Element;
  private decorations: Decoration[];

  constructor(board: PlacedBoard, own: Element) {
    this.board = board;
    this.own = own;
    this.decorations = strewDecorations(board);
  }

  /** Draws the board on a canvas of this size (CSS pixels), with a ring around the chosen node. */
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, view: BoardView, selected: PlacedNode | null): void {
    ctx.fillStyle = TABLE;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 - view.x * view.zoom, height / 2 - view.y * view.zoom);
    ctx.scale(view.zoom, view.zoom);
    const halfWidth = width / 2 / view.zoom;
    const halfHeight = height / 2 / view.zoom;
    const near = (x: number, y: number, room: number) => Math.abs(x - view.x) < halfWidth + room && Math.abs(y - view.y) < halfHeight + room;
    this.drawTable(ctx, near);
    this.drawLines(ctx, view.zoom, near);
    const shown = this.board.nodes.filter((n) => near(n.x, n.y, 220));
    for (const n of shown) this.drawNode(ctx, n, view.zoom, n === selected);
    ctx.restore();
  }

  /** Rings like those of an astrolabe, the borders of the four quarters, and the decorations. */
  private drawTable(ctx: CanvasRenderingContext2D, near: (x: number, y: number, room: number) => boolean): void {
    ctx.strokeStyle = "#33291f";
    ctx.lineWidth = 2;
    for (const [r, dots] of [[250, false], [262, false], [560, true], [900, false], [912, false], [1300, true], [1700, false], [1712, false]] as const) {
      ctx.setLineDash(dots ? [2, 14] : []);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.beginPath();
    for (let i = 0; i < 144; i++) {
      const a = (i / 144) * Math.PI * 2;
      const to = i % 12 ? 924 : 944;
      ctx.moveTo(Math.cos(a) * 912, Math.sin(a) * 912);
      ctx.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    }
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = DECOR;
    for (const { x, y, path } of this.decorations) {
      if (!near(x, y, 50)) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.25, 1.25);
      ctx.stroke(path);
      ctx.restore();
    }
  }

  /** The lines: a wide dark bed, and on it the line in the color of its branch as far as the player came. */
  private drawLines(ctx: CanvasRenderingContext2D, zoom: number, near: (x: number, y: number, room: number) => boolean): void {
    const shown = this.board.lines.filter(({ from, to }) => near((from.x + to.x) / 2, (from.y + to.y) / 2, Math.max(Math.abs(from.x - to.x), Math.abs(from.y - to.y))));
    const widthOf = ({ to }: PlacedLine) => Math.max(to.node.kind === "main" ? 14 : to.node.kind === "sub" ? 8 : 5, 1.3 / zoom);
    const trace = ({ from, to, bend: [a, b] }: PlacedLine) => {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.bezierCurveTo(...a, ...b, to.x, to.y);
      ctx.stroke();
    };
    ctx.lineCap = "round";
    ctx.strokeStyle = DARK;
    for (const line of shown) {
      ctx.lineWidth = widthOf(line) + 4;
      trace(line);
    }
    for (const line of shown) {
      ctx.lineWidth = widthOf(line);
      ctx.strokeStyle = reached(line.to.node) ? colorOf(line.to) : LINE;
      ctx.setLineDash(line.to.node.state === "secret" ? [4, 12] : []);
      trace(line);
    }
    ctx.setLineDash([]);
  }

  private drawNode(ctx: CanvasRenderingContext2D, placed: PlacedNode, zoom: number, selected: boolean): void {
    const { node, x, y } = placed;
    const color = colorOf(placed);
    const pixels = coinPixels(placed, zoom);
    ctx.save();
    ctx.translate(x, y);
    if (pixels === null) {
      const r = (node.kind === "step" ? 2.6 : 3.8) / Math.min(1, zoom / 0.27) / zoom;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(r, 26), 0, Math.PI * 2);
      ctx.fillStyle = node.state === "done" ? color : TABLE;
      ctx.fill();
      ctx.lineWidth = Math.min(1.8 / zoom, 10);
      ctx.strokeStyle = selected ? "#fff4d8" : node.state === "locked" || node.state === "secret" ? "#6a5c48" : color;
      ctx.stroke();
    } else {
      // From here on a unit is one of the medallion.
      const scale = pixels / COIN_UNITS / zoom;
      ctx.scale(scale, scale);
      this.drawCoin(ctx, node, color, selected);
      ctx.scale(1 / scale, 1 / scale);
      this.drawName(ctx, placed, color, pixels / zoom, zoom);
    }
    ctx.restore();
  }

  /** A coin with a ring that fills up, and the picture or the number on it. */
  private drawCoin(ctx: CanvasRenderingContext2D, node: ProgressionNode, color: string, selected: boolean): void {
    const { kind, state } = node;
    const off = state === "locked" || state === "secret";
    const metal = off ? "#5a4d3b" : state === "open" ? "#c2a565" : color;
    const outline = (points: number, outer: number, inner: number, turn: number, fill: string, width: number) => {
      ctx.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const a = (i * Math.PI) / points + turn;
        ctx.lineTo(Math.cos(a) * (i % 2 ? inner : outer), Math.sin(a) * (i % 2 ? inner : outer));
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = metal;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const ring = (r: number, width: number, stroke: string, part = 1) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part);
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    };
    ctx.lineJoin = "round";
    ctx.lineCap = "butt";
    if (selected) ring(37, 2.4, "#fff4d8");
    if (kind === "main" || kind === "root") outline(16, 36, 31, -Math.PI / 2, DARK, 1.2);
    if (kind === "special") outline(8, 36, 28, -Math.PI / 2, off ? "#2a221a" : mixColors(color, "#1b1511", 0.7), 1.4);
    if (kind === "sub") outline(4, 34, 34, Math.PI / 8, DARK, 1.6);
    const r = kind === "main" || kind === "root" ? 27.5 : kind === "special" ? 24.5 : kind === "sub" ? 28 : 30;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = state === "done" || kind === "main" || kind === "root" ? mixColors(color, "#1b1511", 0.62) : FACE;
    ctx.fill();
    // A goal that is being worked on: the ring is as full as it is far.
    const counting = state === "busy" && !isBranch(node) && node.goal > 0;
    if (state === "secret") ctx.setLineDash([4, 4]);
    ring(r, 3.4, counting ? "#4a3f31" : metal);
    ctx.setLineDash([]);
    if (counting) ring(r, 3.8, color, node.now / node.goal);
    if (node.icon) {
      const size = PICTURE_UNITS * (kind === "special" ? 0.92 : isBranch(node) ? 1.04 : 1.14);
      ctx.globalAlpha = state === "locked" ? 0.38 : state === "secret" ? 0.8 : 1;
      ctx.drawImage(picture(node.icon, this.own), -size / 2, -size / 2, size, size);
      ctx.globalAlpha = 1;
    } else this.drawStep(ctx, node.name, off ? DIM : TEXT);
    if (state === "done" && !isBranch(node) && node.icon) {
      ctx.beginPath();
      ctx.arc(21, -21, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = DARK;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(17.4, -20.8);
      ctx.lineTo(20, -18.1);
      ctx.lineTo(24.8, -23.8);
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  private drawStep(ctx: CanvasRenderingContext2D, text: string, color: string): void {
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (text.startsWith("Top ")) {
      ctx.font = `italic 13px ${BOOK_FONT}`;
      ctx.fillText("Top", 0, -10);
      ctx.font = `bold 19px ${BOOK_FONT}`;
      ctx.fillText(text.slice(4), 0, 7);
      return;
    }
    ctx.font = `bold ${text.length > 5 ? 15 : text.length > 4 ? 18 : text.length > 2 ? 20 : 24}px ${BOOK_FONT}`;
    ctx.fillText(text, 0, 1);
  }

  /** The name below a medallion that is `wide` units, in units of the board. */
  private drawName(ctx: CanvasRenderingContext2D, { node, nameWidth }: PlacedNode, color: string, wide: number, zoom: number): void {
    if (node.name === "" || node.kind === "step") return;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    if (isBranch(node)) {
      const main = node.kind === "main";
      // Far away the names stay as large as can be read.
      const size = zoom >= DOTS_BELOW ? (main ? 62 : 32) : Math.min((main ? 24 : 15) / zoom, main ? 110 : 66);
      const height = size * 1.25;
      ctx.font = `400 ${size}px ${TITLE_FONT}`;
      const width = ctx.measureText(node.name).width + size * 0.9;
      const top = wide * (main ? 0.4 : 0.38);
      ctx.beginPath();
      ctx.roundRect(-width / 2, top, width, height, height * 0.2);
      ctx.fillStyle = "#1f1812";
      ctx.fill();
      ctx.lineWidth = main ? 3 : 2;
      ctx.strokeStyle = main ? color : mixColors(color, "#1f1812", 0.45);
      ctx.stroke();
      ctx.fillStyle = main ? color : TEXT;
      ctx.fillText(node.name, 0, top + height * 0.53);
      return;
    }
    const special = node.kind === "special";
    const size = special ? 26 : 15;
    const off = node.state === "locked" || node.state === "secret";
    ctx.font = special ? `400 ${size}px ${TITLE_FONT}` : `bold ${size}px ${BOOK_FONT}`;
    const write = (text: string, y: number, fill: string) => {
      ctx.strokeStyle = TABLE;
      ctx.lineWidth = 6;
      ctx.strokeText(text, 0, y);
      ctx.fillStyle = fill;
      ctx.fillText(text, 0, y);
    };
    let y = wide / 2 + size * 0.55;
    for (const line of wrapText(node.name, special ? 200 : nameWidth, (t) => ctx.measureText(t).width)) {
      write(line, y, off ? DIM : TEXT);
      y += size * 1.2;
    }
    if (node.goal <= 1 || node.state === "done") return;
    ctx.font = `italic 14px ${BOOK_FONT}`;
    write(`${node.now} / ${node.goal}`, y, node.state === "busy" ? mixColors(color, "#ffffff", 0.25) : DIM);
  }
}

/** Splits a text into lines of at most `width`; a word that is wider gets a line of its own. */
export function wrapText(text: string, width: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && measure(`${last} ${word}`) <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
