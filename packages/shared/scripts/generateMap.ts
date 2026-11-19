/**
 * Converts docs/map.png (one pixel per tile) into src/mapData.ts.
 * Run with: npm run generate:map -w @wowrs/shared
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { MAP_LEGEND, encodeRle, parseMap } from "../src/map";

const input = fileURLToPath(new URL("../../../docs/map.png", import.meta.url));
const output = fileURLToPath(new URL("../src/mapData.ts", import.meta.url));

const png = PNG.sync.read(readFileSync(input));
const codeByColor = new Map(MAP_LEGEND.map((l) => [l.color.toLowerCase(), l.code]));
const hex = (v: number) => v.toString(16).padStart(2, "0");

let codes = "";
for (let y = 0; y < png.height; y++) {
  for (let x = 0; x < png.width; x++) {
    const i = (y * png.width + x) * 4;
    const color = `#${hex(png.data[i])}${hex(png.data[i + 1])}${hex(png.data[i + 2])}`;
    const code = codeByColor.get(color);
    if (!code) throw new Error(`unknown color ${color} at pixel (${x}, ${y})`);
    codes += code;
  }
}

parseMap(png.width, png.height, codes); // validates the map

const rle = encodeRle(codes);
writeFileSync(
  output,
  `// Generated from docs/map.png by scripts/generateMap.ts. Do not edit by hand.\n` +
    `export const MAP_WIDTH = ${png.width};\n` +
    `export const MAP_HEIGHT = ${png.height};\n` +
    `export const MAP_RLE =\n  ${JSON.stringify(rle)};\n`,
);
console.log(`wrote ${output} (${png.width} x ${png.height} tiles, ${rle.length} characters)`);
