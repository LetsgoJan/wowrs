/** One step of a script: wait this long (ms), or do this every tick until it says it is done. */
export type Step = number | ((dtMs: number) => boolean);

/** What a boss does, one step after the other: a generator that yields its steps. */
export class Script {
  private step: Step | null = null;

  constructor(private steps: Generator<Step, void>) {}

  /** Goes on for this long. False: there are no more steps. */
  tick(dtMs: number): boolean {
    let left = dtMs;
    // A script that yields nothing that takes time would go on forever.
    for (let i = 0; i < 50; i++) {
      if (this.step === null) {
        const { done, value } = this.steps.next();
        if (done) return false;
        this.step = value;
      }
      if (typeof this.step === "number") {
        if (this.step > left) {
          this.step -= left;
          return true;
        }
        left -= this.step;
        this.step = null;
      } else {
        if (left <= 0 || !this.step(left)) return true;
        this.step = null;
        left = 0;
      }
    }
    return true;
  }
}
