/** When each text of the end card comes, in seconds from the start of the card. */
export interface EndTimes {
  free: number;
  address: number;
  account: number;
}
/** The click on "Play as guest" comes while the voice says that no account is needed. Also for its sound (see hourShort/sound.ts). */
export const clickAt = ({ account }: EndTimes) => account + 0.45;
