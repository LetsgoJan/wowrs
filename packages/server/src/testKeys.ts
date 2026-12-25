import { MOVE_STEP_MS, TICK_MS, type MoveInput } from "@prymoris/shared";

/** Something players move in by steps: a World or a Game. */
interface Steppable {
  setInput(id: string, input: MoveInput, seq: number): void;
  tick(dtMs: number): void;
}

interface Held {
  keys: MoveInput;
  seq: number;
  /** Time not yet covered by a whole step (ms). */
  rest: number;
}

const heldKeys = new WeakMap<Steppable, Map<string, Held>>();

/**
 * For tests: player `id` holds `keys` from now on, as a client would: before every tick of at most
 * TICK_MS, the steps for that time are sent. The first call for a world wraps its tick for that.
 */
export function holdKeys(world: Steppable, id: string, keys: MoveInput): void {
  let held = heldKeys.get(world);
  if (!held) {
    held = new Map();
    heldKeys.set(world, held);
    const tick = world.tick.bind(world);
    const all = held;
    world.tick = (dtMs: number) => {
      for (let left = dtMs; left > 0; left -= TICK_MS) {
        const dt = Math.min(TICK_MS, left);
        for (const [player, h] of all) {
          h.rest += dt;
          // A tiny margin against rounding: 50 / (50 / 3) is not exactly 3.
          while (h.rest >= MOVE_STEP_MS - 1e-6) {
            h.rest -= MOVE_STEP_MS;
            world.setInput(player, h.keys, ++h.seq);
          }
        }
        tick(dt);
      }
    };
  }
  const h = held.get(id);
  if (h) h.keys = { ...keys };
  else held.set(id, { keys: { ...keys }, seq: 0, rest: 0 });
}
