import { SPEECH_MS } from "@prymoris/shared";

/**
 * The speech bubbles of job NPCs (see Jobs in docs/DESIGN.md): a white rounded box above the NPC
 * with dark text and a small tail pointing at it, for SPEECH_MS. One per NPC: a new one replaces it.
 */

export class SpeechBubbles {
  private bubbles = new Map<string, { text: string; shownAt: number }>();

  show(npcId: string, text: string, timeMs: number): void {
    this.bubbles.set(npcId, { text, shownAt: timeMs });
  }

  /** The bubbles to show at timeMs (older ones are forgotten). */
  visible(timeMs: number): { npcId: string; text: string }[] {
    for (const [id, b] of this.bubbles) if (timeMs - b.shownAt >= SPEECH_MS) this.bubbles.delete(id);
    return [...this.bubbles].map(([npcId, b]) => ({ npcId, text: b.text }));
  }

  clear(): void {
    this.bubbles.clear();
  }
}

/** Splits text into lines no wider than maxWidth (by `measure`); a word longer than that gets a line of its own. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && measure(candidate) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const MAX_WIDTH = 220;
const PADDING = 8;
const LINE_HEIGHT = 15;
const TAIL = 8;
const FONT = "12px system-ui, sans-serif";

/** Draws a speech bubble whose tail points down at (x, y), and returns its size, with the tail. Expects world coordinates. */
export function drawSpeechBubble(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): { width: number; height: number } {
  ctx.save();
  ctx.font = FONT;
  const lines = wrapText(text, MAX_WIDTH, (s) => ctx.measureText(s).width);
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width)) + PADDING * 2;
  const height = lines.length * LINE_HEIGHT + PADDING * 2;
  const left = x - width / 2;
  const top = y - TAIL - height;
  ctx.beginPath();
  ctx.roundRect(left, top, width, height, 8);
  ctx.moveTo(x - TAIL, top + height);
  ctx.lineTo(x, y);
  ctx.lineTo(x + TAIL, top + height);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#333";
  ctx.stroke();
  // Cover the line where the tail meets the box.
  ctx.fillRect(x - TAIL + 1, top + height - 2, TAIL * 2 - 2, 3);
  ctx.fillStyle = "#222";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  lines.forEach((l, i) => ctx.fillText(l, x, top + PADDING + i * LINE_HEIGHT));
  ctx.restore();
  return { width, height: height + TAIL };
}
