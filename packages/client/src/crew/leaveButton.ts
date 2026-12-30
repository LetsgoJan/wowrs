/** The button to leave a crew job: it asks once more, because the others may not be able to go on. */
export class LeaveButton {
  private button = document.createElement("button");
  private sureUntil = 0;
  private onLeave: () => void;

  constructor(onLeave: () => void) {
    this.onLeave = onLeave;
    this.button.type = "button";
    this.button.id = "leave-crew";
    this.button.className = "plank small";
    this.button.hidden = true;
    this.button.addEventListener("click", () => {
      this.press(performance.now());
      this.button.blur(); // the action key and space go to the game
    });
    document.body.append(this.button);
  }

  /** The button or Escape: the second time within a few seconds the player leaves. */
  press(now: number): void {
    if (now < this.sureUntil) {
      this.sureUntil = 0;
      this.onLeave();
    } else this.sureUntil = now + 4000;
  }

  update(shown: boolean, now: number): void {
    this.button.hidden = !shown;
    if (!shown) this.sureUntil = 0;
    const text = now < this.sureUntil ? "Sure? Leave" : "Leave";
    if (this.button.textContent !== text) this.button.textContent = text;
  }
}
