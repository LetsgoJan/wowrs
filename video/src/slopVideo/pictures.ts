import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import type { Ctx } from "../shorts/draw";

/** The old and new pictures of the game in public/slop (see PLAN.md for where each comes from). */

export const MAP_COUNT = 64;
const FONTS = [["Anton", "Anton.ttf"], ["Permanent Marker", "PermanentMarker.ttf"]] as const;
const two = (n: number) => String(n).padStart(2, "0");
export const mapName = (n: number) => `map-${two(n)}.png`;
/** Every version of the map in order; the sketches of the big map came before version 43. */
export const MAP_STEPS: readonly { file: string; version?: number }[] = [
  ...Array.from({ length: 42 }, (_, i) => ({ file: mapName(i + 1), version: i + 1 })),
  ...Array.from({ length: 5 }, (_, i) => ({ file: `sketch-${i + 1}.png` })),
  ...Array.from({ length: MAP_COUNT - 42 }, (_, i) => ({ file: mapName(i + 43), version: i + 43 })),
];
/** What AI makes when nobody looks at it: thumbnails and pictures from Wikimedia Commons, all in the public domain (see PLAN.md). */
export const RUBBISH = [
  "cat-1.png", "veteran.png", "cat-2.png", "cat-3.png", "dragon.jpg", "cat-5.png", "fruit.png", "cat-4.png", "cat-9.png", "cat-12.png",
  "rhino.png", "cat-7.png", "caveman.png", "cat-10.png", "cat-11.png", "twocat.png", "cat-6.png", "goat.jpg", "cat-14.png", "peacock.jpg", "hand.png", "dog.jpg",
].map((name) => `ai-${name}`);
export const TOWNS = ["v1", "v2", "v3", "v3b", "v3c", "v18", "v19", "v42", "v64"].map((name) => `town-${name}.jpg`);
export const PLACES = ["nest", "crystal", "pirates", "titans", "village", "windmill"] as const;
const FILES = [
  ...MAP_STEPS.map((m) => m.file), "frelyord-01.png", "frelyord-10.png",
  ...[1, 2, 3, 4, 5].map((n) => `roof-${n}.jpg`), "game-2.jpg", "game-3.jpg", "town-1.jpg", "town-now.jpg", "square-now.jpg",
  "p-wreck.jpg", "p-wreck-old.jpg", "p-statues.jpg", ...PLACES.map((p) => `p-${p}.jpg`),
  ...RUBBISH, ...TOWNS, "half-bow.png", "half-stern.png", "diep-01.png", "diep-03.png", "diep-22.png",
];

const loaded = new Map<string, HTMLImageElement>();
export function picture(name: string): HTMLImageElement {
  const found = loaded.get(name);
  if (!found) throw new Error(`Picture ${name} is not loaded`);
  return found;
}
export function usePictures(): boolean {
  const [ready, setReady] = useState(loaded.size === FILES.length);
  const [handle] = useState(() => delayRender("The pictures of the video"));
  useEffect(() => {
    const fonts = FONTS.map(async ([family, file]) => {
      document.fonts.add(await new FontFace(family, `url(${staticFile(`fonts/${file}`)})`).load());
    });
    void Promise.all([...fonts, ...FILES.map(async (name) => {
      const image = new Image();
      image.src = staticFile(`slop/${name}`);
      await image.decode();
      loaded.set(name, image);
    })]).then(() => {
      setReady(true);
      continueRender(handle);
    });
  }, [handle]);
  return ready;
}

/** A picture over the whole screen. `zoom` in on the place (x, y), from 0 to 1 in the picture. */
export function cover(ctx: Ctx, w: number, h: number, name: string, zoom = 1, x = 0.5, y = 0.5): void {
  const image = picture(name);
  const s = Math.max(w / image.width, h / image.height) * zoom;
  const left = Math.min(0, Math.max(w - image.width * s, w / 2 - image.width * s * x));
  const top = Math.min(0, Math.max(h - image.height * s, h / 2 - image.height * s * y));
  ctx.drawImage(image, left, top, image.width * s, image.height * s);
}
/** A map with sharp tiles: tile (tileX, tileY) comes to (x, y), every tile `s` pixels. */
export function mapAt(ctx: Ctx, name: string, tileX: number, tileY: number, x: number, y: number, s: number): void {
  const image = picture(name);
  ctx.save();
  ctx.imageSmoothingEnabled = s < 1;
  ctx.drawImage(image, x - tileX * s, y - tileY * s, image.width * s, image.height * s);
  ctx.restore();
}
/** A whole map, as large as fits. */
export function wholeMap(ctx: Ctx, name: string, x: number, y: number, w: number, h: number): void {
  const image = picture(name);
  const s = Math.min(w / image.width, h / image.height);
  mapAt(ctx, name, image.width / 2, image.height / 2, x + w / 2, y + h / 2, s);
}
