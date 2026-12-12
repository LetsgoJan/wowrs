import { MAX_VOLUME, SOUND_CHANNELS, type SoundChannel, type Volumes } from "./audio/volumes";
import { HELP_KEYS, HELP_SECTIONS } from "./helpText";

/**
 * The menu in the top right corner (see Menu in docs/DESIGN.md): the button with three lines folds
 * out the buttons for the settings and the help, which each open a window. The game goes on behind it.
 */

type WindowName = "settings" | "help";

const CHANNEL_NAMES: Record<SoundChannel, string> = { music: "Music", ambient: "Ambient", effects: "Sound effects" };

export interface MenuHandlers {
  /** A slider moved. */
  onVolume(channel: SoundChannel, volume: number): void;
  /** A slider was let go: a moment to let hear how loud it is now. */
  onVolumeSet(channel: SoundChannel): void;
  /** A button was clicked. */
  onClick(): void;
  /** The keyboard goes to a window, so keys held for the game must be released. */
  onFocus(): void;
}

export class Menu {
  private root = document.querySelector<HTMLElement>("#menu")!;
  private toggle = document.querySelector<HTMLButtonElement>("#menu-toggle")!;
  private items = document.querySelector<HTMLElement>("#menu-items")!;
  private windows: Record<WindowName, HTMLElement> = {
    settings: document.querySelector<HTMLElement>("#settings")!,
    help: document.querySelector<HTMLElement>("#help")!,
  };

  constructor(volumes: Volumes, handlers: MenuHandlers) {
    fillSettings(document.querySelector("#volumes")!, volumes, handlers);
    fillHelp(document.querySelector("#help-text")!);

    this.onClick(this.toggle, handlers, () => {
      this.items.hidden = !this.items.hidden;
      this.toggle.setAttribute("aria-expanded", String(!this.items.hidden));
    });
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-window]")) {
      const name = button.dataset.window as WindowName;
      this.onClick(button, handlers, () => this.show(this.windows[name].hidden ? name : null));
    }
    for (const el of Object.values(this.windows)) {
      this.onClick(el.querySelector<HTMLButtonElement>(".close")!, handlers, () => this.show(null));
      el.addEventListener("focusin", () => handlers.onFocus());
    }
    // Before the game sees it: Escape closes the window first, not also the shop behind it.
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !this.isOpen()) return;
        e.stopImmediatePropagation();
        this.show(null);
      },
      { capture: true },
    );
  }

  /** Closes the open window. */
  close(): void {
    this.show(null);
  }

  private isOpen(): boolean {
    return Object.values(this.windows).some((el) => !el.hidden);
  }

  /** Shows one window, or none. */
  private show(name: WindowName | null): void {
    for (const [n, el] of Object.entries(this.windows)) {
      if (n !== name && el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      el.hidden = n !== name;
    }
  }

  /** A click acts and gives the keyboard back to the game; with the keyboard the button stays selected. */
  private onClick(button: HTMLButtonElement, handlers: MenuHandlers, act: () => void): void {
    button.addEventListener("click", (e) => {
      handlers.onClick();
      act();
      if (e.detail > 0) button.blur();
    });
  }
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", className = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

/** One slider per kind of sound, with its name and its volume. */
function fillSettings(parent: Element, volumes: Volumes, handlers: MenuHandlers): void {
  for (const channel of SOUND_CHANNELS) {
    const row = element("label", "", "volume");
    const value = element("output", `${volumes[channel]}%`);
    const slider = element("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = String(MAX_VOLUME);
    slider.step = "5";
    slider.value = String(volumes[channel]);
    const filled = () => slider.style.setProperty("--filled", `${(Number(slider.value) / MAX_VOLUME) * 100}%`);
    filled();
    slider.addEventListener("input", () => {
      value.textContent = `${slider.value}%`;
      filled();
      handlers.onVolume(channel, Number(slider.value));
    });
    slider.addEventListener("change", () => handlers.onVolumeSet(channel));
    // Dragged with the mouse: the keyboard goes back to the game.
    slider.addEventListener("pointerup", () => slider.blur());
    row.append(element("span", CHANNEL_NAMES[channel]), value, slider);
    parent.append(row);
  }
}

function fillHelp(parent: Element): void {
  const keys = element("dl", "", "keys");
  for (const { keys: key, does } of HELP_KEYS) keys.append(element("dt", key), element("dd", does));
  parent.append(element("h3", "Keys"), keys);
  for (const { title, lines } of HELP_SECTIONS) {
    parent.append(element("h3", title), ...lines.map((line) => element("p", line)));
  }
}
