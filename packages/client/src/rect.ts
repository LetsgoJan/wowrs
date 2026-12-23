/** A rectangle on the screen (pixels). */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function insideRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
}
