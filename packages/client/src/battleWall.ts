import type { Bounds } from "@wowrs/shared";

/**
 * The wall around a private battle (see Forty Paces in docs/DESIGN.md). Nobody sees it, until the player comes near: then the
 * part next to the player shows as a haze of blue, waving water.
 */

/** The wall shows from this distance between the player and the wall (units). */
export const WALL_SIGHT = 80;
/** How far along the wall it shows, to both sides of the player. */
const WALL_REACH = 130;
const PIECE = 5;

export interface WallPiece {
  x: number;
  y: number;
  /** Does this side run from top to bottom (the left and right one)? */
  upright: boolean;
  /** 0 (not there) to 1. */
  alpha: number;
}

/** The pieces of the wall that show for a player at this place. */
export function wallPieces(player: { x: number; y: number; radius: number }, { left, top, right, bottom }: Bounds): WallPiece[] {
  const pieces: WallPiece[] = [];
  const side = (distance: number, along: number, from: number, to: number, piece: (at: number, alpha: number) => WallPiece) => {
    const near = 1 - Math.max(0, distance - player.radius) / WALL_SIGHT;
    if (near <= 0) return;
    for (let at = Math.max(from, along - WALL_REACH); at <= Math.min(to, along + WALL_REACH); at += PIECE) {
      pieces.push(piece(at, near * (1 - Math.abs(at - along) / WALL_REACH)));
    }
  };
  for (const x of [left, right]) side(Math.abs(player.x - x), player.y, top, bottom, (y, alpha) => ({ x, y, upright: true, alpha }));
  for (const y of [top, bottom]) side(Math.abs(player.y - y), player.x, left, right, (x, alpha) => ({ x, y, upright: false, alpha }));
  return pieces;
}

/** Draws the wall in world coordinates. */
export function drawBattleWall(ctx: CanvasRenderingContext2D, player: { x: number; y: number; radius: number }, bounds: Bounds, timeMs: number): void {
  ctx.save();
  for (const { x, y, upright, alpha } of wallPieces(player, bounds)) {
    const at = upright ? y : x;
    // Two bands of haze and a bright line, that wave through each other.
    for (const [width, color, speed, strength] of [[16, "#1e63d6", 700, 0.3], [9, "#3fa7d6", -450, 0.45], [2.5, "#d6f3ff", 300, 0.9]] as const) {
      const wave = Math.sin(at / 13 + timeMs / speed) * 2.5;
      ctx.globalAlpha = alpha * strength;
      ctx.fillStyle = color;
      if (upright) ctx.fillRect(x - width / 2 + wave, y, width, PIECE);
      else ctx.fillRect(x, y - width / 2 + wave, PIECE, width);
    }
  }
  ctx.restore();
}
