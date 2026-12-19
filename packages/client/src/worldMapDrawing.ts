import { TOWN_MAP } from "@wowrs/shared";
import { CELL, LANDS, mapNames, mapSymbols, roughMap, type Land, type MapName, type MapSymbol, type RoughMap } from "./worldMap";

/** Draws the map in the menu (see World map in docs/DESIGN.md) as an old map: soft colors on parchment, with lines of ink. */

type Ctx = CanvasRenderingContext2D;

const INK = "#4a3420";
const PAPER = "#f0e0b8";
const LAND_COLORS: Record<Land, string> = {
  sea: "#9dbcc0",
  shallow: "#b9d0c8",
  sand: "#ecd594",
  grass: "#bcc583",
  meadow: "#d0d492",
  moor: "#9aa56f",
  forest: "#93a268",
  rock: "#b5a58c",
  stone: "#d0c3a8",
  snow: "#e9e5d8",
  ice: "#c3dde2",
  road: "#a9814d",
  house: "#a35f3c",
  pier: "#8a6238",
};
const WET: readonly Land[] = ["sea", "shallow"];

function rgb(color: string): [number, number, number] {
  const n = parseInt(color.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

/** The land as an image of one pixel per cell, with ink along the water and around the houses. */
function landImage({ width, height, cells }: RoughMap): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(width, height);
  const colors = LANDS.map((land) => rgb(LAND_COLORS[land]));
  const wet = LANDS.map((land) => WET.includes(land));
  const house = LANDS.indexOf("house");
  const ink = rgb(INK);
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const x = i % width;
    const around = [x > 0 ? i - 1 : i, x < width - 1 ? i + 1 : i, i >= width ? i - width : i, i + width < cells.length ? i + width : i];
    const edge = around.some((j) => (wet[cell] && !wet[cells[j]]) || (cell !== house && cells[j] === house));
    const color = colors[cell];
    for (let c = 0; c < 3; c++) image.data[i * 4 + c] = edge ? color[c] * 0.35 + ink[c] * 0.65 : color[c];
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function drawTree(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -8, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#6f8350";
  ctx.fill();
  ctx.stroke();
}

function drawMountain(ctx: Ctx, snowy: boolean): void {
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(0, -18);
  ctx.lineTo(12, 0);
  ctx.fillStyle = snowy ? "#f7f5ee" : "#cbbb9f";
  ctx.fill();
  ctx.beginPath(); // the side in the shade
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 0);
  ctx.lineTo(3, 0);
  ctx.lineTo(-1, -8);
  ctx.fillStyle = snowy ? "#b9bdbf" : "#8f7d64";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(0, -18);
  ctx.lineTo(12, 0);
  ctx.stroke();
}

function drawWave(ctx: Ctx): void {
  ctx.beginPath();
  ctx.arc(-6, -4, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.moveTo(11.3, -1.3);
  ctx.arc(6, -4, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.globalAlpha = 0.45;
  ctx.stroke();
}

function drawSymbol(ctx: Ctx, { kind, x, y, scale }: MapSymbol): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (kind === "tree") drawTree(ctx);
  else if (kind === "wave") drawWave(ctx);
  else drawMountain(ctx, kind === "snowyMountain");
  ctx.restore();
}

/** A name, at least readable when the map is small (`pixel`: tiles per CSS pixel). */
function drawName(ctx: Ctx, { text, x, y, size }: MapName, pixel: number): void {
  const land = size === "land";
  ctx.font = land ? `${Math.max(44, 19 * pixel)}px "Pirata One", "Old English Text MT", serif` : `italic bold ${Math.max(23, 11 * pixel)}px Georgia, "Times New Roman", serif`;
  ctx.lineWidth = land ? 9 : 6;
  ctx.strokeStyle = PAPER;
  ctx.fillStyle = "#2f1f10";
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}

/** What does not depend on the size of the window; made when the map is opened for the first time. */
let parts: { land: HTMLCanvasElement; symbols: MapSymbol[]; names: MapName[] } | null = null;

/** Draws the whole map on a canvas of this width (CSS pixels); the height follows from the map. */
export function drawWorldMap(canvas: HTMLCanvasElement, width: number): void {
  if (!parts) {
    const rough = roughMap(TOWN_MAP);
    const names = mapNames();
    parts = { land: landImage(rough), symbols: mapSymbols(rough, names), names };
  }
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round((width * dpr * TOWN_MAP.height) / TOWN_MAP.width);
  const ctx = canvas.getContext("2d")!;
  // From here on everything is in tiles.
  ctx.scale(canvas.width / TOWN_MAP.width, canvas.height / TOWN_MAP.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(parts.land, 0, 0, parts.land.width * CELL, parts.land.height * CELL);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const symbol of parts.symbols) drawSymbol(ctx, symbol);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const name of parts.names) drawName(ctx, name, TOWN_MAP.width / width);
}
