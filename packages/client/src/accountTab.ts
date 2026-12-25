import { MAX_NAME_LENGTH, MAX_PIN_LENGTH } from "@prymoris/shared";
import { repeatError } from "./guestAccount";

/** Who is playing: a guest or an account, and its name. Null on the title screen. */
export interface CurrentPlayer {
  name: string;
  guest: boolean;
}

export interface AccountHandlers {
  /** A guest chose a name and a PIN. */
  onClaim(name: string, pin: string): void;
  onChangeName(name: string): void;
  onChangePin(pin: string, newPin: string): void;
}

type FormName = "claim" | "name" | "pin";

/**
 * The account tab of the settings (see Menu in docs/DESIGN.md): a guest chooses a name and a PIN
 * here, an account changes its name or its PIN.
 */
export class AccountTab {
  private intro = document.querySelector<HTMLElement>("#account-intro")!;
  private message = document.querySelector<HTMLElement>("#account-message")!;
  private forms: Record<FormName, HTMLFormElement> = {
    claim: document.querySelector<HTMLFormElement>("#account-claim")!,
    name: document.querySelector<HTMLFormElement>("#account-name")!,
    pin: document.querySelector<HTMLFormElement>("#account-pin")!,
  };

  constructor(handlers: AccountHandlers) {
    for (const form of Object.values(this.forms)) {
      for (const input of form.querySelectorAll("input")) input.maxLength = input.type === "password" ? MAX_PIN_LENGTH : MAX_NAME_LENGTH;
    }
    this.onSubmit("claim", (value) => {
      if (this.samePins(value("pin"), value("repeat"))) handlers.onClaim(value("name"), value("pin"));
    });
    this.onSubmit("name", (value) => handlers.onChangeName(value("name")));
    this.onSubmit("pin", (value) => {
      if (this.samePins(value("newPin"), value("repeat"))) handlers.onChangePin(value("pin"), value("newPin"));
    });
    this.show(null);
  }

  /** Shows what this player can do here; forgets what was typed. */
  show(player: CurrentPlayer | null): void {
    this.intro.textContent = !player
      ? "Log in first to change your name or your PIN here."
      : player.guest
        ? `You play as ${player.name}. Choose a name and a PIN to keep this character, and play on with it on any computer.`
        : `You are logged in as ${player.name}.`;
    this.forms.claim.hidden = !player?.guest;
    this.forms.name.hidden = this.forms.pin.hidden = !player || player.guest;
    this.clear();
    this.tell("", true);
  }

  /** A change worked: says so and empties the forms. */
  done(text: string): void {
    this.clear();
    this.tell(text, true);
  }

  /** The server refused: says why. What was typed stays. */
  fail(error: string): void {
    this.setBusy(false);
    this.tell(error, false);
  }

  private clear(): void {
    this.setBusy(false);
    for (const form of Object.values(this.forms)) {
      form.reset();
      // The keyboard goes back to the game.
      if (form.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    }
  }

  private tell(text: string, good: boolean): void {
    this.message.textContent = text;
    this.message.classList.toggle("good", good);
  }

  private samePins(pin: string, repeat: string): boolean {
    const error = repeatError(pin, repeat);
    if (error) this.fail(error);
    return error === null;
  }

  private setBusy(busy: boolean): void {
    for (const form of Object.values(this.forms)) form.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled = busy;
  }

  private onSubmit(name: FormName, act: (value: (field: string) => string) => void): void {
    const form = this.forms[name];
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.tell("", true);
      this.setBusy(true); // until the server answers
      act((field) => form.querySelector<HTMLInputElement>(`input[name="${field}"]`)!.value);
    });
  }
}
