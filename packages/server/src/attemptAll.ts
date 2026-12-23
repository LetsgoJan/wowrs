/**
 * Does every step, also when one before it fails: used to save as much as possible when the server stops.
 * A failure goes in the log.
 */
export function attemptAll(steps: readonly (() => void)[], log: (line: string) => void): void {
  for (const step of steps) {
    try {
      step();
    } catch (err) {
      log(`failed while stopping: ${String(err)}`);
    }
  }
}
