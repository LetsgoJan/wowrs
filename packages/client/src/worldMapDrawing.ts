import { isExplored, type Explored } from "@prymoris/shared";
import { CELL, LANDS, exploredAt, mapNames, mapSymbols, roughMap, tabMap, type Land, type MapName, type MapSymbol, type MapTab, type RoughMap } from "./worldMap";

/** Draws the map in the menu (see World map in docs/DESIGN.md) as an old map: soft colors on parchment, with lines of ink. */

type Ctx = CanvasRenderingContext2D;

const INK = "#4a3420";
const PAPER = "#f0e0b8";
const LAND_COLORS: Record<Land, string> = {
  sea: "#9dbcc0",
  shallow: "#b9d0c8",
  sand: "#ecd594",
  dune: "#dcc983",
  shingle: "#c9bfae",
  chalk: "#f6efdc",
  grass: "#bcc583",
  meadow: "#d0d492",
  moor: "#9aa56f",
  heath: "#ada08c",
  bog: "#8c7c62",
  mud: "#b5a386",
  marsh: "#b0b27f",
  field: "#e0c276",
  forest: "#93a268",
  birch: "#b3b071",
  pines: "#7f9a80",
  oldWood: "#7f9153",
  burntWood: "#7a6c61",
  moss: "#a9ad68",
  ferns: "#9fba7c",
  swamp: "#8a9a72",
  reeds: "#bdb67c",
  straw: "#d6c47c",
  steppe: "#dcc598",
  flowers: "#cbbf8f",
  scrub: "#a3a061",
  rock: "#b5a58c",
  stone: "#d0c3a8",
  snow: "#e9e5d8",
  ice: "#c3dde2",
  road: "#a9814d",
  house: "#a35f3c",
  pier: "#8a6238",
  ash: "#8e7f72",
  lava: "#d9905a",
  cinder: "#a08a7c",
  sulfur: "#cdb873",
  basalt: "#77726f",
  glass: "#736a80",
  tundra: "#c4b596",
  whitePines: "#b3c2b6",
  scree: "#c4b7a0",
  alp: "#c5c795",
  crag: "#aa947a",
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

/**
 * The parchment over what is not explored: one pixel per cell of Explored, opaque where it is not explored. Drawn
 * stretched and blurred over the map, so the explored land fades into the parchment.
 */
function fogImage(explored: Explored): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = explored.columns;
  canvas.height = explored.rows;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(explored.columns, explored.rows);
  const paper = rgb(PAPER);
  for (let row = 0; row < explored.rows; row++) {
    for (let column = 0; column < explored.columns; column++) {
      const i = (row * explored.columns + column) * 4;
      image.data.set([...paper, isExplored(explored, column, row) ? 0 : 255], i);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** What does not depend on the size of the window, per tab; made when a tab is shown for the first time. */
const parts = new Map<MapTab, { land: HTMLCanvasElement; symbols: MapSymbol[]; names: MapName[] }>();

function partsOf(tab: MapTab): { land: HTMLCanvasElement; symbols: MapSymbol[]; names: MapName[] } {
  let made = parts.get(tab);
  if (!made) {
    const rough = roughMap(tabMap(tab));
    // Frelyord has no names: it has to be explored.
    const names = tab === "town" ? mapNames() : [];
    made = { land: landImage(rough), symbols: mapSymbols(rough, names), names };
    parts.set(tab, made);
  }
  return made;
}

/**
 * Draws the whole map of a tab on a canvas of this width (CSS pixels); the height follows from the map. On the tab of
 * Frelyord only what is `explored` (nothing: nothing) shows; the rest is bare parchment.
 */
export function drawWorldMap(canvas: HTMLCanvasElement, width: number, tab: MapTab = "town", explored: Explored | null = null): void {
  const map = tabMap(tab);
  const { land, symbols, names } = partsOf(tab);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round((width * dpr * map.height) / map.width);
  const ctx = canvas.getContext("2d")!;
  // From here on everything is in tiles.
  ctx.scale(canvas.width / map.width, canvas.height / map.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(land, 0, 0, land.width * CELL, land.height * CELL);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  const shown = tab === "town" ? symbols : symbols.filter((s) => explored !== null && exploredAt(explored, s.x, s.y));
  for (const symbol of shown) drawSymbol(ctx, symbol);
  if (tab === "frelyord") {
    ctx.save();
    if (explored) {
      // A cell is 10 tiles: the blur makes the edge of what is explored soft and round.
      ctx.filter = "blur(4px)";
      ctx.drawImage(fogImage(explored), 0, 0, map.width, map.height);
    } else {
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, map.width, map.height);
    }
    ctx.restore();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const name of names) drawName(ctx, name, map.width / width);
}
