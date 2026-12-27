import { ALTAR_ELEMENTS, drawAltar } from "./altars";
import { SAND_COLOR, SHALLOW_WATER_COLOR, sandPainter, shallowWaterPainter } from "./beachTexture";
import { drawDecorations } from "./decorationSprites";
import { drawTrees, forestFloorPainter } from "./forestTexture";
import { drawGrassBorders, drawGrassTufts, grassPainter } from "./grassTexture";
import { drawRockDetails, drawRockRelief, rockPainter } from "./rockTexture";
import {
  SNOWY_GROUND_COLOR,
  SNOWY_MOUNTAIN_STONE_COLOR,
  SNOW_COLOR,
  drawSnowyMountainDetails,
  drawSnowyMountainRelief,
  snowPainter,
  snowyGroundPainter,
} from "./snowTexture";
import { CHALK_COLOR, chalkPainter, drawChalkCliffs } from "./chalkTexture";
import { DUNE_COLOR, SHINGLE_COLOR, drawDuneGrass, dunePainter, shinglePainter } from "./coastTexture";
import { BOG_COLOR, HEATH_COLOR, bogPainter, drawMoorPlants, heathPainter } from "./moorTexture";
import { GRAIN_COLOR, grainPainter } from "./grainTexture";
import { MARSH_COLOR, MUD_COLOR, drawMarshPlants, mudflatPainter, saltMarshPainter } from "./tidalTexture";
import { BASALT_COLOR, CINDER_COLOR, CRUST_COLOR, OBSIDIAN_COLOR, SULFUR_COLOR, basaltPainter, cinderPainter, crustPainter, drawBasalt, obsidianPainter, sulfurPainter } from "./fireTexture";
import { ICEFALL_COLOR, TUNDRA_COLOR, drawIcefallRelief, drawIcefallShadow, icefallPainter, tundraPainter } from "./frostTexture";
import { LAYERED_ROCK_COLOR, MOUNTAIN_MEADOW_COLOR, SCREE_COLOR, drawLayeredRock, drawLayeredRockDetails, layeredRockPainter, mountainMeadowPainter, screePainter } from "./mountainTexture";
import { FLOWER_MEADOW_COLOR, STEPPE_COLOR, TALL_GRASS_COLOR, steppePainter } from "./plainTexture";
import { ASH_COLOR, DUCKWEED_COLOR, FERN_COLOR, MOSS_COLOR, REED_COLOR, ashPainter, drawFloorPlants, duckweedPainter, fernPainter, meadowPainter, mossPainter, reedPainter, tallGrassPainter } from "./woodFloorTexture";
import { WOOD_COLORS, drawWoods, woodPainter } from "./woodTexture";
import { FLAGSTONE_COLOR, FURROW_COLOR, MASONRY_COLOR, drawMasonry, flagstonePainter, masonryPainter, ploughedPainter } from "./masonryTexture";
import { stonePainter } from "./stoneTexture";
import { ICE_COLOR, frozenLakePainter } from "./iceTexture";
import { drawPlaceLabels, drawWorkObject, workObjectLook } from "./workObjectSprites";
import { drawStation } from "./stationSprites";
import { drawBoard } from "./boardSprite";
import { drawFishingGear } from "./fishingGear";
import { drawLandmarks } from "./landmarkSprites";
import { drawScenery } from "./scenery";
import { drawFurniture } from "./furnitureSprites";
import { doorPainter, housePainter } from "./houseRoofs";
import { drawTownDetails, gatePainter, pierPainter, shipPainter, woodenWallPainter } from "./townTexture";
import { floorboardsPainter, innerDoorPainter, innerWallPainter } from "./interiorTexture";
import {
  ACTIVE_VOLCANO_COLOR,
  GROUND_COLOR,
  HOT_FLOOR_COLOR,
  INACTIVE_VOLCANO_COLOR,
  LAVA_COLOR,
  SUPER_HOT_FLOOR_COLOR,
  drawVolcanoDetails,
  drawVolcanoReliefs,
  groundPainter,
  hotFloorPainter,
  lavaPainter,
  superHotFloorPainter,
} from "./volcanoTexture";
import { WATER_DEEP_COLOR, drawWater } from "./waterTexture";
import {
  CHUNK_SIZE,
  CHUNK_TILES,
  cropPixels,
  hexToRgb,
  regionPixels,
  chunkOnScreen,
  chunksToKeep,
  visibleChunks,
  type ChunkPixels,
  type TilePainter,
} from "./terrainChunks";
import { cutTileCorners } from "./terrainShape";
import {
  TERRAIN_COLORS,
  TILE_SIZE,
  terrainAt,
  tileCenter,
  mapWorkObjects,
  mapStations,
  type Station,
  type WorkObject,
  type GameMap,
  type Terrain,
  type WorkState,
} from "@prymoris/shared";

/** A fire spitter is drawn as a yellow ball with a dark edge. */
export const FIRE_SPITTER_COLOR = "#f1e311";
const FIRE_SPITTER_RADIUS = 8;

/**
 * Colors to draw the terrain with. The legend colors of the map image are used, except for
 * the grass, which gets calmer greens, the forest, which gets a dark green floor, and the
 * rock, which gets a light grey instead of black, and the stone ground, which gets a slightly
 * lighter grey so its joints show. The snowy biome gets softer whites and a grey-blue stone for
 * the mountains (whose snow is added by drawSnowyMountainRelief). Water is drawn by drawWater; its
 * color here is only used for the low-detail map.
 */
export const TERRAIN_DRAW_COLORS: Record<Terrain, string> = {
  ...TERRAIN_COLORS,
  darkGrass: "#2e5a2b",
  grass: "#4c8b3a",
  lightGrass: "#8cc152",
  forest: "#1f2e1a",
  rock: "#8a8580",
  stone: "#5b5852",
  water: WATER_DEEP_COLOR,
  snow: SNOW_COLOR,
  snowyGround: SNOWY_GROUND_COLOR,
  snowyMountain: SNOWY_MOUNTAIN_STONE_COLOR,
  sand: SAND_COLOR,
  shallowWater: SHALLOW_WATER_COLOR,
  dune: DUNE_COLOR,
  shingle: SHINGLE_COLOR,
  chalkCliff: CHALK_COLOR,
  heath: HEATH_COLOR,
  bog: BOG_COLOR,
  mudflat: MUD_COLOR,
  saltMarsh: MARSH_COLOR,
  grainField: GRAIN_COLOR,
  ...WOOD_COLORS,
  moss: MOSS_COLOR,
  fernField: FERN_COLOR,
  ashGround: ASH_COLOR,
  reedBed: REED_COLOR,
  duckweed: DUCKWEED_COLOR,
  tallGrass: TALL_GRASS_COLOR,
  drySteppe: STEPPE_COLOR,
  flowerMeadow: FLOWER_MEADOW_COLOR,
  basaltColumns: BASALT_COLOR,
  cinderField: CINDER_COLOR,
  sulfurGround: SULFUR_COLOR,
  lavaCrust: CRUST_COLOR,
  obsidianField: OBSIDIAN_COLOR,
  tundra: TUNDRA_COLOR,
  icefall: ICEFALL_COLOR,
  screeSlope: SCREE_COLOR,
  mountainMeadow: MOUNTAIN_MEADOW_COLOR,
  layeredRock: LAYERED_ROCK_COLOR,
  masonry: MASONRY_COLOR,
  flagstones: FLAGSTONE_COLOR,
  ploughedField: FURROW_COLOR,
  ground: GROUND_COLOR,
  hotFloor: HOT_FLOOR_COLOR,
  superHotFloor: SUPER_HOT_FLOOR_COLOR,
  lava: LAVA_COLOR,
  inactiveVolcano: INACTIVE_VOLCANO_COLOR,
  activeVolcano: ACTIVE_VOLCANO_COLOR,
  frozenLake: ICE_COLOR,
};

/** RGBA pixels of the map, one pixel per tile, in the terrain draw colors. */
export function terrainPixels(map: GameMap): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(new ArrayBuffer(map.width * map.height * 4));
  const rgb = Object.fromEntries(Object.entries(TERRAIN_DRAW_COLORS).map(([t, c]) => [t, hexToRgb(c)]));
  map.terrain.forEach((t, i) => {
    pixels.set(rgb[t], i * 4);
    pixels[i * 4 + 3] = 255;
  });
  return pixels;
}

/** The part of the map (in tiles) that is visible on a screen of `width` x `height` around the camera. */
export function visibleTiles(map: GameMap, camX: number, camY: number, width: number, height: number) {
  const x0 = Math.max(0, Math.floor((camX - width / 2) / TILE_SIZE));
  const y0 = Math.max(0, Math.floor((camY - height / 2) / TILE_SIZE));
  const x1 = Math.min(map.width, Math.ceil((camX + width / 2) / TILE_SIZE));
  const y1 = Math.min(map.height, Math.ceil((camY + height / 2) / TILE_SIZE));
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

let cache: { map: GameMap; canvas: HTMLCanvasElement } | null = null;

function terrainCanvas(map: GameMap): HTMLCanvasElement {
  if (cache?.map !== map) {
    const canvas = document.createElement("canvas");
    canvas.width = map.width;
    canvas.height = map.height;
    canvas.getContext("2d")!.putImageData(new ImageData(terrainPixels(map), map.width, map.height), 0, 0);
    cache = { map, canvas };
  }
  return cache.canvas;
}

/** At most this many new chunks are rendered per frame, so moving into new terrain does not stutter. */
const NEW_CHUNKS_PER_FRAME = 1;

const grassTilePainter = grassPainter(TERRAIN_DRAW_COLORS);
const forestTilePainter = forestFloorPainter(TERRAIN_DRAW_COLORS.forest);
const rockTilePainter = rockPainter(TERRAIN_DRAW_COLORS.rock);
const stoneTilePainter = stonePainter(TERRAIN_DRAW_COLORS.stone);
const snowTilePainter = snowPainter(TERRAIN_DRAW_COLORS.snow);
const snowyGroundTilePainter = snowyGroundPainter(TERRAIN_DRAW_COLORS.snowyGround);
const snowyMountainTilePainter = rockPainter(TERRAIN_DRAW_COLORS.snowyMountain);
const sandTilePainter = sandPainter(TERRAIN_DRAW_COLORS.sand);
const shallowWaterTilePainter = shallowWaterPainter(TERRAIN_DRAW_COLORS.shallowWater);
const duneTilePainter = dunePainter(TERRAIN_DRAW_COLORS.dune);
const shingleTilePainter = shinglePainter();
const chalkTilePainter = chalkPainter(TERRAIN_DRAW_COLORS.chalkCliff);
const heathTilePainter = heathPainter();
const bogTilePainter = bogPainter();
const mudflatTilePainter = mudflatPainter();
const saltMarshTilePainter = saltMarshPainter();
const grainTilePainter = grainPainter();
const birchTilePainter = woodPainter("birchWood");
const pineTilePainter = woodPainter("pineWood");
const ancientTilePainter = woodPainter("ancientWood");
const charredTilePainter = woodPainter("charredWood");
const mossTilePainter = mossPainter();
const fernTilePainter = fernPainter();
const ashTilePainter = ashPainter();
const swampTilePainter = woodPainter("swampWood");
const reedTilePainter = reedPainter();
const duckweedTilePainter = duckweedPainter();
const thornTilePainter = woodPainter("thornScrub");
const snowyPineTilePainter = woodPainter("snowyPineWood");
const tallGrassTilePainter = tallGrassPainter();
const steppeTilePainter = steppePainter();
const meadowTilePainter = meadowPainter();
const basaltTilePainter = basaltPainter();
const cinderTilePainter = cinderPainter();
const sulfurTilePainter = sulfurPainter();
const crustTilePainter = crustPainter();
const obsidianTilePainter = obsidianPainter();
const tundraTilePainter = tundraPainter();
const icefallTilePainter = icefallPainter();
const screeTilePainter = screePainter();
const mountainMeadowTilePainter = mountainMeadowPainter();
const layeredRockTilePainter = layeredRockPainter();
const flagstoneTilePainter = flagstonePainter();
const ploughedTilePainter = ploughedPainter();
const groundTilePainter = groundPainter(TERRAIN_DRAW_COLORS.ground);
const hotFloorTilePainter = hotFloorPainter(TERRAIN_DRAW_COLORS.hotFloor);
const superHotFloorTilePainter = superHotFloorPainter(TERRAIN_DRAW_COLORS.superHotFloor);
const lavaTilePainter = lavaPainter();
const inactiveVolcanoTilePainter = rockPainter(TERRAIN_DRAW_COLORS.inactiveVolcano);
const activeVolcanoTilePainter = rockPainter(TERRAIN_DRAW_COLORS.activeVolcano);
/**
 * Every terrain except the grass gets its own painter; everything else goes to the
 * grass painter (flat for non-grass).
 */
export const chunkPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const terrain = terrainAt(map, tileX, tileY);
  const painter =
    terrain === "forest" ? forestTilePainter
    : terrain === "rock" ? rockTilePainter
    : terrain === "stone" ? stoneTilePainter
    : terrain === "snow" ? snowTilePainter
    : terrain === "snowyGround" ? snowyGroundTilePainter
    : terrain === "snowyMountain" ? snowyMountainTilePainter
    : terrain === "sand" ? sandTilePainter
    : terrain === "shallowWater" ? shallowWaterTilePainter
    : terrain === "dune" ? duneTilePainter
    : terrain === "shingle" ? shingleTilePainter
    : terrain === "chalkCliff" ? chalkTilePainter
    : terrain === "heath" ? heathTilePainter
    : terrain === "bog" ? bogTilePainter
    : terrain === "mudflat" ? mudflatTilePainter
    : terrain === "saltMarsh" ? saltMarshTilePainter
    : terrain === "grainField" ? grainTilePainter
    : terrain === "birchWood" ? birchTilePainter
    : terrain === "pineWood" ? pineTilePainter
    : terrain === "ancientWood" ? ancientTilePainter
    : terrain === "charredWood" ? charredTilePainter
    : terrain === "moss" ? mossTilePainter
    : terrain === "fernField" ? fernTilePainter
    : terrain === "ashGround" ? ashTilePainter
    : terrain === "swampWood" ? swampTilePainter
    : terrain === "reedBed" ? reedTilePainter
    : terrain === "duckweed" ? duckweedTilePainter
    : terrain === "thornScrub" ? thornTilePainter
    : terrain === "snowyPineWood" ? snowyPineTilePainter
    : terrain === "tallGrass" ? tallGrassTilePainter
    : terrain === "drySteppe" ? steppeTilePainter
    : terrain === "flowerMeadow" ? meadowTilePainter
    : terrain === "basaltColumns" ? basaltTilePainter
    : terrain === "cinderField" ? cinderTilePainter
    : terrain === "sulfurGround" ? sulfurTilePainter
    : terrain === "lavaCrust" ? crustTilePainter
    : terrain === "obsidianField" ? obsidianTilePainter
    : terrain === "tundra" ? tundraTilePainter
    : terrain === "icefall" ? icefallTilePainter
    : terrain === "screeSlope" ? screeTilePainter
    : terrain === "mountainMeadow" ? mountainMeadowTilePainter
    : terrain === "layeredRock" ? layeredRockTilePainter
    : terrain === "masonry" ? masonryPainter
    : terrain === "flagstones" ? flagstoneTilePainter
    : terrain === "ploughedField" ? ploughedTilePainter
    : terrain === "ground" ? groundTilePainter
    : terrain === "hotFloor" ? hotFloorTilePainter
    : terrain === "superHotFloor" ? superHotFloorTilePainter
    : terrain === "lava" ? lavaTilePainter
    : terrain === "inactiveVolcano" ? inactiveVolcanoTilePainter
    : terrain === "activeVolcano" ? activeVolcanoTilePainter
    : terrain === "house" ? housePainter
    : terrain === "woodenWall" ? woodenWallPainter
    : terrain === "gate" ? gatePainter
    : terrain === "pier" ? pierPainter
    : terrain === "ship" ? shipPainter
    : terrain === "door" ? doorPainter
    : terrain === "frozenLake" ? frozenLakePainter
    : terrain === "floorboards" || terrain === "furniture" ? floorboardsPainter
    : terrain === "innerWall" ? innerWallPainter
    : terrain === "innerDoor" ? innerDoorPainter
    : grassTilePainter;
  painter(map, tileX, tileY, chunk, px0, py0);
};
let chunkCache: { map: GameMap; chunks: Map<string, HTMLCanvasElement> } | null = null;

/**
 * Renders one chunk. It is drawn with a margin of one tile, so the cut corners of the tiles
 * at its edge can take pixels from beyond it (see terrainShape), and cropped afterwards. First
 * everything that lies within its own tiles (textures, reliefs), then the cut corners, then
 * everything that follows the drawn shape of the terrain or crosses tile edges.
 */
export function renderChunkPixels(map: GameMap, cx: number, cy: number): ChunkPixels {
  const tilesX = Math.max(0, Math.min(CHUNK_TILES, map.width - cx * CHUNK_TILES));
  const tilesY = Math.max(0, Math.min(CHUNK_TILES, map.height - cy * CHUNK_TILES));
  const chunk = regionPixels(map, cx * CHUNK_TILES - 1, cy * CHUNK_TILES - 1, tilesX + 2, tilesY + 2, chunkPainter);
  const x0 = cx * CHUNK_SIZE - TILE_SIZE;
  const y0 = cy * CHUNK_SIZE - TILE_SIZE;
  drawRockRelief(map, chunk, x0, y0);
  drawSnowyMountainRelief(map, chunk, x0, y0);
  drawIcefallRelief(map, chunk, x0, y0);
  drawLayeredRock(map, chunk, x0, y0);
  drawVolcanoReliefs(map, chunk, x0, y0);
  cutTileCorners(map, chunk, x0, y0);
  drawWater(map, chunk, x0, y0);
  drawGrassTufts(map, chunk, x0, y0);
  drawGrassBorders(map, chunk, x0, y0);
  drawChalkCliffs(map, chunk, x0, y0);
  drawDuneGrass(map, chunk, x0, y0);
  drawMoorPlants(map, chunk, x0, y0);
  drawMarshPlants(map, chunk, x0, y0);
  drawFloorPlants(map, chunk, x0, y0);
  drawMasonry(map, chunk, x0, y0);
  drawRockDetails(map, chunk, x0, y0, TERRAIN_DRAW_COLORS.rock);
  drawIcefallShadow(map, chunk, x0, y0);
  drawLayeredRockDetails(map, chunk, x0, y0);
  drawSnowyMountainDetails(map, chunk, x0, y0);
  drawVolcanoDetails(map, chunk, x0, y0);
  drawBasalt(map, chunk, x0, y0);
  drawTrees(map, chunk, x0, y0);
  drawWoods(map, chunk, x0, y0);
  return cropPixels(chunk, TILE_SIZE, TILE_SIZE, tilesX * TILE_SIZE, tilesY * TILE_SIZE);
}

function renderChunk(map: GameMap, cx: number, cy: number): HTMLCanvasElement {
  const { width, height, pixels } = renderChunkPixels(map, cx, cy);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.putImageData(new ImageData(pixels, width, height), 0, 0);
  drawDecorations(ctx, map, cx * CHUNK_SIZE, cy * CHUNK_SIZE, width, height);
  return canvas;
}

/**
 * Draws the visible terrain, the masts of the ships, the altars and
 * the fire spitters, in world coordinates.
 */
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  map: GameMap,
  camX: number,
  camY: number,
  width: number,
  height: number,
  /** What everybody sees of the jobs: stumps, the cracks of ore rocks, ... */
  work: WorkState | null = null,
): void {
  // Low-detail map first, for chunks that are not rendered yet.
  const v = visibleTiles(map, camX, camY, width, height);
  if (v.width > 0 && v.height > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      terrainCanvas(map),
      v.x, v.y, v.width, v.height,
      v.x * TILE_SIZE, v.y * TILE_SIZE, v.width * TILE_SIZE, v.height * TILE_SIZE,
    );
  }

  if (chunkCache?.map !== map) chunkCache = { map, chunks: new Map() };
  const chunks = chunkCache.chunks;
  let rendered = 0;
  const visible = visibleChunks(map, camX, camY, width, height);
  const view = ctx.getTransform();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = view.a < 1; // drawn smaller, leaving pixels out would make the ground flicker while walking
  for (const { cx, cy } of visible) {
    const key = `${cx},${cy}`;
    let chunk = chunks.get(key);
    if (!chunk) {
      if (rendered >= NEW_CHUNKS_PER_FRAME) continue;
      chunk = renderChunk(map, cx, cy);
      rendered++;
    }
    chunks.delete(key); // re-insert: most recently drawn last
    chunks.set(key, chunk);
    const at = chunkOnScreen(view, cx, cy, chunk);
    ctx.drawImage(chunk, at.x, at.y, at.width, at.height);
  }
  ctx.restore();
  // The least recently drawn chunks are dropped.
  const kept = chunksToKeep(visible.length);
  while (chunks.size > kept) chunks.delete(chunks.keys().next().value!);

  drawTownDetails(ctx, map);

  drawFurniture(ctx, map);
  for (const o of workObjectsOf(map)) drawWorkObject(ctx, o, workObjectLook(o, work));
  for (const s of stationsOf(map)) drawStation(ctx, s);
  drawBoard(ctx, map);
  drawFishingGear(ctx, map, camX, camY, width, height);
  drawScenery(ctx, map, camX, camY, width, height);
  drawLandmarks(ctx, map);
  for (const m of map.markers) {
    const x = tileCenter(m.tileX);
    const y = tileCenter(m.tileY);
    const altar = ALTAR_ELEMENTS[m.type];
    if (altar) {
      drawAltar(ctx, altar, x, y);
    } else if (m.type === "fireSpitter") {
      ctx.beginPath();
      ctx.arc(x, y, FIRE_SPITTER_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = FIRE_SPITTER_COLOR;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#5d1a00";
      ctx.stroke();
    }
  }
  drawPlaceLabels(ctx, map);
}

const stationCache = new WeakMap<GameMap, Station[]>();

function stationsOf(map: GameMap): Station[] {
  let stations = stationCache.get(map);
  if (!stations) {
    stations = mapStations(map);
    stationCache.set(map, stations);
  }
  return stations;
}

const workObjectCache = new WeakMap<GameMap, WorkObject[]>();

function workObjectsOf(map: GameMap): WorkObject[] {
  let objects = workObjectCache.get(map);
  if (!objects) {
    objects = mapWorkObjects(map);
    workObjectCache.set(map, objects);
  }
  return objects;
}
