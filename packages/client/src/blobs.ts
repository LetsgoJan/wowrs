import { hash2 } from "./grassTexture";
import { setPixel, type ChunkPixels, type Rgb } from "./terrainChunks";

/**
 * Round, slightly bumpy shapes seen from above (tree crowns, boulders), lit from the upper
 * left, with a darker rim and a shadow to the lower right.
 */

export interface Blob {
  /** World position of the center. */
  x: number;
  y: number;
  radius: number;
  color: Rgb;
  /** Phase and number of bumps of the edge. */
  bumpPhase: number;
  bumps: number;
}

export interface BlobStyle {
  /** The radius varies by up to this fraction around the edge. */
  bumpiness: number;
  /** The shadow is the shape shifted this far to the lower right (world units). */
  shadowOffset: number;
  /** Factor by which the shadow darkens what is below it. */
  shadowShade: number;
  /** Brightness difference between the lit (upper left) and the dark side: 1 +- light. */
  light: number;
  /** Factor for the rim (the outer 1.5 pixels). */
  rimShade: number;
  /** Brightness variation per pixel at world (x, y), e.g. 0.05 for +-5%. */
  noise: (x: number, y: number) => number;
}

/** The bump phase of a blob is one of this many angles, so shapes repeat and can be cached. */
export const BUMP_PHASES = 8;

/** Bump phase from a random number in [0, 1). */
export function bumpPhase(random: number): number {
  return (Math.floor(random * BUMP_PHASES) / BUMP_PHASES) * Math.PI * 2;
}

/** How far a blob reaches from its center (world units, rounded up). */
export function blobReach(radius: number, bumpiness: number): number {
  return Math.ceil(radius * (1 + bumpiness));
}

const OUTSIDE = 0;
const INSIDE = 1;
const RIM = 2;

/** The shape as a square of (2 * reach + 1) pixels around the center: outside, inside or rim. */
function computeMask(blob: Blob, bumpiness: number, reach: number): Uint8Array {
  const side = 2 * reach + 1;
  const mask = new Uint8Array(side * side);
  const sure = blob.radius * (1 - bumpiness) - 1.5; // always inside, no need for the edge
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const dist2 = dx * dx + dy * dy;
      let m = INSIDE;
      if (dist2 > sure * sure) {
        const edge = blob.radius * (1 + bumpiness * Math.sin(blob.bumps * Math.atan2(dy, dx) + blob.bumpPhase));
        m = dist2 > edge * edge ? OUTSIDE : Math.sqrt(dist2) > edge - 1.5 ? RIM : INSIDE;
      }
      mask[(dy + reach) * side + dx + reach] = m;
    }
  }
  return mask;
}

/** Masks by radius, bumpiness, number of bumps and bump phase. */
const masks = new Map<string, Uint8Array>();

function mask(blob: Blob, bumpiness: number, reach: number): Uint8Array {
  const key = `${blob.radius},${bumpiness},${blob.bumps},${blob.bumpPhase}`;
  let m = masks.get(key);
  if (!m) {
    m = computeMask(blob, bumpiness, reach);
    masks.set(key, m);
  }
  return m;
}

/** Draws one blob (first its shadow, then itself) into a chunk whose top-left corner is at world (originX, originY). */
export function drawBlob(chunk: ChunkPixels, originX: number, originY: number, blob: Blob, style: BlobStyle): void {
  const { width, height, pixels } = chunk;
  const reach = blobReach(blob.radius, style.bumpiness);
  const shape = mask(blob, style.bumpiness, reach);
  const side = 2 * reach + 1;
  // Shadow.
  for (let dy = -reach; dy <= reach; dy++) {
    const ly = blob.y + style.shadowOffset + dy - originY;
    if (ly < 0 || ly >= height) continue;
    for (let dx = -reach; dx <= reach; dx++) {
      const lx = blob.x + style.shadowOffset + dx - originX;
      if (lx < 0 || lx >= width) continue;
      if (shape[(dy + reach) * side + dx + reach] === OUTSIDE) continue;
      const i = (ly * width + lx) * 4;
      pixels[i] *= style.shadowShade;
      pixels[i + 1] *= style.shadowShade;
      pixels[i + 2] *= style.shadowShade;
    }
  }
  // The blob itself.
  const [r, g, b] = blob.color;
  for (let dy = -reach; dy <= reach; dy++) {
    const y = blob.y + dy;
    const ly = y - originY;
    if (ly < 0 || ly >= height) continue;
    for (let dx = -reach; dx <= reach; dx++) {
      const x = blob.x + dx;
      const lx = x - originX;
      if (lx < 0 || lx >= width) continue;
      const m = shape[(dy + reach) * side + dx + reach];
      if (m === OUTSIDE) continue;
      // Light from the upper left: -1 (lower right) .. 1 (upper left).
      const light = -(dx + dy) / (blob.radius * Math.SQRT2);
      let f = 1 + style.light * light;
      if (m === RIM) f *= style.rimShade;
      f *= 1 + style.noise(x, y);
      setPixel(chunk, lx, ly, r * f, g * f, b * f);
    }
  }
}

/** Noise in blocks of `block` x `block` pixels, +-`amount`. */
export function blockNoise(block: number, amount: number, seed: number): (x: number, y: number) => number {
  const shift = Math.log2(block);
  return (x, y) => (hash2(x >> shift, y >> shift, seed) - 0.5) * 2 * amount;
}
