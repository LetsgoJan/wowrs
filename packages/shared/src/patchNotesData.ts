import type { PatchNote } from "./patchNotes";

/**
 * The patch notes of every version, the oldest first (see News board in docs/DESIGN.md). Made by `npm run deploy`
 * (packages/shared/scripts/deploy.ts) just before every deploy: do not change them here, but on the news board.
 */
export const PATCH_NOTES: readonly PatchNote[] = [];
