import LINES from "./times.json";

/** When every line of the voice-over starts and ends, in seconds. times.json comes from tools/draftVoice.mjs. */

export const VOICE_FILE = "voice/slop-video-draft.wav";
const byId = new Map(LINES.map((line) => [line.id, line]));

export function line(id: string) {
  const found = byId.get(id);
  if (!found) throw new Error(`No line ${id}`);
  return found;
}
/** About when `words` are said in a line: as far into it as they stand in its text. */
export function said(id: string, words: string): number {
  const { from, to, text } = line(id);
  const at = text.toLowerCase().indexOf(words.toLowerCase());
  if (at < 0) throw new Error(`"${words}" is not in ${id}`);
  return from + ((to - from) * at) / text.length;
}
export const VIDEO_SECONDS = LINES[LINES.length - 1].to + 2.4;

/** The text in short pieces, to read along. */
export const SUBTITLES = LINES.flatMap(({ id, text }) => {
  const words = text.split(" ");
  const count = Math.ceil(words.length / 11);
  const size = Math.ceil(words.length / count);
  return Array.from({ length: count }, (_, i) => {
    const before = words.slice(0, i * size).join(" ").length;
    const { from, to } = line(id);
    return { at: from + ((to - from) * before) / text.length, until: to + 0.25, text: words.slice(i * size, (i + 1) * size).join(" ") };
  });
});
