import "@fontsource/pirata-one/latin-400.css";
import { ELEMENTS, GUEST_PROMPT_MS, MAX_NAME_LENGTH, MAX_PIN_LENGTH, gameVersion } from "@prymoris/shared";
import { drawSymbolStone } from "./altars";
import { repeatError } from "./guestAccount";
import { TitleScene } from "./titleScene";

/** The title screen (see Start of the game in docs/DESIGN.md): the menu, and the forms to log in and create an account. */

export type TitleView = "menu" | "login" | "register";

export interface TitleHandlers {
  onLogin(name: string, pin: string): void;
  onRegister(name: string, pin: string): void;
  onGuest(): void;
}

/** The text inputs of a form with a name, a PIN and (for a new PIN) the PIN again. */
export function accountFields(form: HTMLFormElement): { name: HTMLInputElement; pin: HTMLInputElement; repeat: HTMLInputElement | null } {
  const field = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  const fields = { name: field("name")!, pin: field("pin")!, repeat: field("repeat") };
  fields.name.maxLength = MAX_NAME_LENGTH;
  fields.pin.maxLength = MAX_PIN_LENGTH;
  if (fields.repeat) fields.repeat.maxLength = MAX_PIN_LENGTH;
  return fields;
}

export class TitleScreen {
  private root = document.querySelector<HTMLElement>("#title")!;
  private message = document.querySelector<HTMLElement>("#title-message")!;
  private note = document.querySelector<HTMLElement>("#guest-note")!;
  private loginForm = document.querySelector<HTMLFormElement>("#login")!;
  private registerForm = document.querySelector<HTMLFormElement>("#register")!;
  private login = accountFields(this.loginForm);
  private register = accountFields(this.registerForm);
  private scene = new TitleScene(document.querySelector<HTMLCanvasElement>("#title-scene")!);
  private view: TitleView = "menu";

  constructor(handlers: TitleHandlers) {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-show]")) {
      button.addEventListener("click", () => this.go(button.dataset.show as TitleView));
    }
    document.querySelector("#play-guest")!.addEventListener("click", () => handlers.onGuest());
    this.loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handlers.onLogin(this.login.name.value, this.login.pin.value);
    });
    this.registerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const error = repeatError(this.register.pin.value, this.register.repeat!.value);
      if (error) this.tell(error);
      else handlers.onRegister(this.register.name.value, this.register.pin.value);
    });
    this.root.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.view !== "menu") this.go("menu");
    });
    drawEmblems(document.querySelector<HTMLCanvasElement>("#title-emblems")!);
    // The version of the game (see News board in docs/DESIGN.md); none before the first patch notes.
    const version = gameVersion();
    document.querySelector<HTMLElement>("#game-version")!.textContent = version ? `Version ${version}` : "";
    this.scene.start();
  }

  /** Shows the title screen with a message, on the view it was on or another one. */
  show(message: string, view: TitleView = this.view): void {
    this.root.hidden = false;
    this.setBusy(false);
    this.go(view);
    this.tell(message);
    this.scene.start();
  }

  hide(): void {
    this.root.hidden = true;
    this.registerForm.reset();
    this.scene.stop();
  }

  /** While connecting, nothing can be clicked. */
  setBusy(busy: boolean): void {
    for (const button of this.root.querySelectorAll("button")) button.disabled = busy;
    this.tell("");
  }

  /** Fills in the form to log in, to play again quickly with the same account. */
  fillLogin(name: string, pin: string): void {
    this.login.name.value = name;
    this.login.pin.value = pin;
  }

  /** Tells what "Play as guest" does: go on as the guest of this browser (its name), or start as a new one (null). */
  setGuest(name: string | null): void {
    this.note.textContent = name
      ? `Guests go on where they left off: you are ${name}.`
      : `A guest needs no name or PIN. After ${GUEST_PROMPT_MS / 60_000} minutes you can choose them to keep your character.`;
  }

  private tell(message: string): void {
    this.message.textContent = message;
  }

  private go(view: TitleView): void {
    this.view = view;
    this.tell("");
    for (const el of this.root.querySelectorAll<HTMLElement>("[data-view]")) el.hidden = el.dataset.view !== view;
    if (view === "login") (this.login.name.value ? this.login.pin : this.login.name).focus();
    if (view === "register") this.register.name.focus();
  }
}

/** The symbols of the seven elements in a row below the title. */
function drawEmblems(canvas: HTMLCanvasElement): void {
  const dpr = window.devicePixelRatio || 1;
  const size = 44;
  canvas.width = size * ELEMENTS.length * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ELEMENTS.forEach((element, i) => drawSymbolStone(ctx, element, size * (i + 0.5), size / 2, 17));
}
