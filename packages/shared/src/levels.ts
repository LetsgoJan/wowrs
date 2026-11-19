/** Highest element level. XP keeps counting beyond it, the level does not. */
export const MAX_LEVEL = 99;

/**
 * XP_TABLE[L] = total XP needed for level L (RuneScape formula):
 *   floor( 1/4 * sum_{n=1}^{L-1} floor(n + 300 * 2^(n/7)) )
 */
const XP_TABLE: readonly number[] = (() => {
  const table = [0, 0]; // index 0 unused, level 1 = 0 XP
  let points = 0;
  for (let n = 1; n < MAX_LEVEL; n++) {
    points += Math.floor(n + 300 * 2 ** (n / 7));
    table.push(Math.floor(points / 4));
  }
  return table;
})();

/** Total XP needed to reach `level` (1..MAX_LEVEL). */
export function xpForLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) {
    throw new RangeError(`level must be an integer from 1 to ${MAX_LEVEL}, got ${level}`);
  }
  return XP_TABLE[level];
}

/** Level that belongs to an amount of XP (1..MAX_LEVEL). */
export function levelForXp(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= XP_TABLE[level + 1]) level++;
  return level;
}
