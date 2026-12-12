import { repeatError } from "./guestAccount";
import { accountFields } from "./titleScreen";

/**
 * Saving a guest (see Guests in docs/DESIGN.md): the panel that asks for a name and a PIN, and the
 * button that opens it again. The game goes on behind it, so it never takes the keyboard by itself.
 */
export class GuestPanel {
  private form = document.querySelector<HTMLFormElement>("#guest-panel")!;
  private button = document.querySelector<HTMLButtonElement>("#guest-save")!;
  private submit = this.form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  private message = this.form.querySelector<HTMLElement>(".message")!;
  private fields = accountFields(this.form);

  /** `onFocus`: the keyboard goes to the panel, so keys held for the game must be released. */
  constructor(onSave: (name: string, pin: string) => void, onFocus: () => void) {
    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      const error = repeatError(this.fields.pin.value, this.fields.repeat!.value);
      this.message.textContent = error ?? "";
      if (error) return;
      this.submit.disabled = true;
      onSave(this.fields.name.value, this.fields.pin.value);
    });
    this.form.addEventListener("focusin", onFocus);
    this.form.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.close();
    });
    document.querySelector("#guest-later")!.addEventListener("click", () => this.close());
    this.button.addEventListener("click", () => {
      this.ask();
      this.fields.name.focus();
    });
  }

  /** Opens the panel. */
  ask(): void {
    this.form.hidden = false;
    this.button.hidden = true;
    this.submit.disabled = false;
    this.message.textContent = "";
  }

  /** Closes the panel; the button to open it again stays. */
  close(): void {
    this.leaveKeyboard();
    this.form.hidden = true;
    this.button.hidden = false;
  }

  /** The server refused: tells why. */
  fail(error: string): void {
    this.submit.disabled = false;
    this.message.textContent = error;
  }

  /** Hides the panel and the button: the player is no guest (any more), or not in the game. */
  reset(): void {
    this.leaveKeyboard();
    this.form.reset();
    this.form.hidden = true;
    this.button.hidden = true;
    this.submit.disabled = false;
    this.message.textContent = "";
  }

  /** Gives the keyboard back to the game. */
  private leaveKeyboard(): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement && (this.form.contains(active) || active === this.button)) active.blur();
  }
}
