import { MAX_STEPS_PER_MESSAGE, TICK_MS, encodeKeys, type ClientMessage } from "@prymoris/shared";
import type { Step } from "./prediction";

/**
 * Collects the movement steps and sends them together, at most once per tick of the server: the
 * server runs them only at its tick anyway, and one message instead of three saves traffic. The first
 * step after a pause goes right away.
 */
export class StepBatcher {
  private pending: Step[] = [];
  private sentAt = -Infinity;

  /** The steps made at `now` (client time, ms); returns the messages to send now. */
  add(steps: readonly Step[], now: number): Extract<ClientMessage, { type: "steps" }>[] {
    this.pending.push(...steps);
    if (this.pending.length === 0 || now - this.sentAt < TICK_MS) return [];
    this.sentAt = now;
    const messages: Extract<ClientMessage, { type: "steps" }>[] = [];
    for (const step of this.pending) {
      const last = messages.at(-1);
      // Steps that follow each other share a message; after a skipped number a new one starts.
      if (last && last.seq + last.keys.length === step.seq && last.keys.length < MAX_STEPS_PER_MESSAGE) last.keys.push(encodeKeys(step.input));
      else messages.push({ type: "steps", seq: step.seq, keys: [encodeKeys(step.input)] });
    }
    this.pending = [];
    return messages;
  }

  /** Forgets the steps not sent yet (the player died). */
  clear(): void {
    this.pending = [];
  }
}
