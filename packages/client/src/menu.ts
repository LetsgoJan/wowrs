import { CREW_INFO, CREW_JOBS, DEBUG_COINS, DEBUG_DAMAGE, DEBUG_STRONG_FACTOR, type ClientMessage } from "@prymoris/shared";
import { MAX_VOLUME, SOUND_CHANNELS, type SoundChannel, type Volumes } from "./audio/volumes";
import { element } from "./dom";
import { HelpWindow } from "./helpWindow";
import { keys, type KeyAction } from "./keyBindings";
import { KeysTab } from "./keysTab";
import { touchMode } from "./touchMode";

/**
 * The menu in the top right corner (see Menu in docs/DESIGN.md): the button with three lines folds
 * out the buttons for the settings and the help, which each open a window. The game goes on behind it.
 */

type WindowName = "settings" | "help" | "leaderboard" | "map" | "admin" | "friends" | "pets" | "bounties" | "progression" | "chatSettings";
type TabName = "sound" | "game" | "keys" | "account" | "debug";

/** The debug features, each with the action of the key that does the same (if there is one). */
export const DEBUG_BUTTONS: readonly { text: string; key?: KeyAction; message: ClientMessage }[] = [
  { text: `Get ${DEBUG_COINS.toLocaleString("en-US")} coins`, message: { type: "debugCoins" } },
  { text: "Unlock all spells", message: { type: "debugSpells" } },
  { text: "Walk fast on/off", key: "debugFast", message: { type: "debugFast" } },
  { text: `${DEBUG_STRONG_FACTOR}x damage on/off`, message: { type: "debugStrong" } },
  { text: "Level up", key: "debugLevelUp", message: { type: "debugLevel", change: 1 } },
  { text: "Level down", key: "debugLevelDown", message: { type: "debugLevel", change: -1 } },
  { text: "Full health", key: "debugHeal", message: { type: "debugHeal" } },
  { text: `Take ${DEBUG_DAMAGE} damage`, key: "debugDamage", message: { type: "debugDamage" } },
];

/** Begins a crew job from anywhere, also with a helper of the server (see Crew jobs in docs/DESIGN.md). */
const CREW_BUTTONS: typeof DEBUG_BUTTONS = CREW_JOBS.flatMap((job) => [
  { text: `${CREW_INFO[job].name}: join or start`, message: { type: "crewJoin", job } },
  { text: `${CREW_INFO[job].name}: with a helper`, message: { type: "crewJoin", job, helper: true } },
]);

const CHANNEL_NAMES: Record<SoundChannel, string> = { music: "Music", effects: "Sound effects" };

export interface MenuHandlers {
  /** A slider moved. */
  onVolume(channel: SoundChannel, volume: number): void;
  /** A slider was let go: a moment to let hear how loud it is now. */
  onVolumeSet(channel: SoundChannel): void;
  /** A button was clicked. */
  onClick(): void;
  /** A debug button was clicked. */
  onDebug(message: ClientMessage): void;
  /** The keyboard goes to a window, so keys held for the game must be released. */
  onFocus(): void;
  /** The admin window was opened. */
  onAdminOpen(): void;
  /** The eye of a developer was clicked: turn the free camera on or off. */
  onFreeCamera(on: boolean): void;
  /** The leaderboard was opened. */
  onLeaderboardOpen(): void;
  /** The progression board was opened. */
  onProgressionOpen(): void;
  /** The map was opened. */
  onMapOpen(): void;
  /** The friends window was opened. */
  onFriendsOpen(): void;
  /** The friends window was closed. */
  onFriendsClose(): void;
}

export class Menu {
  private root = document.querySelector<HTMLElement>("#menu")!;
  private toggle = document.querySelector<HTMLButtonElement>("#menu-toggle")!;
  private items = document.querySelector<HTMLElement>("#menu-items")!;
  private windows: Record<WindowName, HTMLElement> = {
    settings: document.querySelector<HTMLElement>("#settings")!,
    help: document.querySelector<HTMLElement>("#help")!,
    leaderboard: document.querySelector<HTMLElement>("#leaderboard")!,
    map: document.querySelector<HTMLElement>("#world-map")!,
    admin: document.querySelector<HTMLElement>("#admin")!,
    friends: document.querySelector<HTMLElement>("#friends")!,
    pets: document.querySelector<HTMLElement>("#pets")!,
    bounties: document.querySelector<HTMLElement>("#bounties")!,
    progression: document.querySelector<HTMLElement>("#progression")!,
    chatSettings: document.querySelector<HTMLElement>("#chat-settings")!,
  };
  private adminButton = this.root.querySelector<HTMLButtonElement>('[data-window="admin"]')!;
  private freeCameraButton = this.root.querySelector<HTMLButtonElement>("#free-camera-button")!;
  private petsButton = this.root.querySelector<HTMLButtonElement>('[data-window="pets"]')!;
  private handlers: MenuHandlers;
  private keysTab: KeysTab;
  private help: HelpWindow;
  private tabs = [...this.windows.settings.querySelectorAll<HTMLButtonElement>("[data-tab]")];
  private panels = [...this.windows.settings.querySelectorAll<HTMLElement>("[data-panel]")];

  constructor(volumes: Volumes, handlers: MenuHandlers) {
    this.handlers = handlers;
    fillSettings(document.querySelector("#volumes")!, volumes, handlers);
    this.keysTab = new KeysTab(document.querySelector<HTMLElement>("#keys")!, keys); // before the Escape of the menu below
    this.help = new HelpWindow();
    fillDebug(document.querySelector("#debug-buttons")!, handlers);

    for (const el of [this.root, ...Object.values(this.windows)]) {
      el.addEventListener("click", (e) => {
        const button = (e.target as Element).closest("button");
        if (!button) return;
        handlers.onClick();
        // A click gives the keyboard back to the game; with the keyboard the button stays selected.
        if (e.detail > 0) button.blur();
      });
    }
    this.freeCameraButton.addEventListener("click", () => handlers.onFreeCamera(this.freeCameraButton.ariaPressed !== "true"));
    this.toggle.addEventListener("click", () => {
      this.items.hidden = !this.items.hidden;
      this.toggle.setAttribute("aria-expanded", String(!this.items.hidden));
    });
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-window]")) {
      const name = button.dataset.window as WindowName;
      button.addEventListener("click", () => this.toggleWindow(name));
    }
    for (const tab of this.tabs) tab.addEventListener("click", () => this.showTab(tab.dataset.tab as TabName));
    for (const el of Object.values(this.windows)) {
      el.querySelector(".close")!.addEventListener("click", () => this.show(null));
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

  /** Opens a window, as its button does. */
  open(name: WindowName): void {
    this.show(name);
  }

  /** Opens a window, or closes it when it is open. */
  toggleWindow(name: WindowName): void {
    this.show(this.windows[name].hidden ? name : null);
  }

  /** The player goes on with fingers, or with keys: the help tells of those, and with fingers there is no tab for the keys. */
  touchModeChanged(): void {
    this.help.showContents();
    if (touchMode.on && this.tabs.some((t) => t.dataset.tab === "keys" && t.ariaSelected === "true")) this.showTab("sound");
  }

  /** Closes the open window. */
  close(): void {
    this.show(null);
  }

  /** The progression board covers the whole screen: it closes when there is something below it to see. */
  closeProgression(): void {
    if (!this.windows.progression.hidden) this.show(null);
  }

  /** The debug tab is only there in the game, on a server that allows debug features. */
  allowDebug(allowed: boolean): void {
    const tab = this.tabs.find((t) => t.dataset.tab === "debug")!;
    tab.hidden = !allowed;
    this.keysTab.showDebug(allowed);
    if (!allowed && tab.ariaSelected === "true") this.showTab("sound");
  }

  /** The admin window is only for developers, in the game. */
  allowAdmin(allowed: boolean): void {
    this.adminButton.hidden = !allowed;
    this.freeCameraButton.hidden = !allowed;
    if (!allowed && !this.windows.admin.hidden) this.show(null);
  }

  /** Shows whether the free camera is on. */
  showFreeCamera(on: boolean): void {
    this.freeCameraButton.setAttribute("aria-pressed", String(on));
  }

  /** The pets window is only there in the game, once the player has unlocked a pet. */
  allowPets(allowed: boolean): void {
    if (this.petsButton.hidden !== allowed) return;
    this.petsButton.hidden = !allowed;
    if (!allowed && !this.windows.pets.hidden) this.show(null);
  }

  private showTab(name: TabName): void {
    for (const tab of this.tabs) tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
    for (const panel of this.panels) panel.hidden = panel.dataset.panel !== name;
  }

  private isOpen(): boolean {
    return Object.values(this.windows).some((el) => !el.hidden);
  }

  /** Shows one window, or none. */
  private show(name: WindowName | null): void {
    const friendsWereOpen = !this.windows.friends.hidden;
    // On a phone the buttons lie over the game and the window: they fold in again.
    if (touchMode.on && name !== null) {
      this.items.hidden = true;
      this.toggle.setAttribute("aria-expanded", "false");
    }
    for (const [n, el] of Object.entries(this.windows)) {
      if (n !== name && el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      el.hidden = n !== name;
    }
    if (name === "admin") this.handlers.onAdminOpen();
    if (name === "leaderboard") this.handlers.onLeaderboardOpen();
    if (name === "progression") this.handlers.onProgressionOpen();
    if (name === "map") this.handlers.onMapOpen();
    if (name === "friends") this.handlers.onFriendsOpen();
    else if (friendsWereOpen) this.handlers.onFriendsClose();
  }
}

/** One slider per kind of sound, with its name and its volume. */
function fillSettings(parent: Element, volumes: Volumes, handlers: MenuHandlers): void {
  for (const channel of SOUND_CHANNELS) {
    const row = element("label", "volume");
    const value = element("output", "", `${volumes[channel]}%`);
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
    row.append(element("span", "", CHANNEL_NAMES[channel]), value, slider);
    parent.append(row);
  }
}

function fillDebug(parent: Element, handlers: MenuHandlers): void {
  for (const { text, key, message } of [...DEBUG_BUTTONS, ...CREW_BUTTONS]) {
    const button = element("button", "plank small");
    const name = () => void (button.textContent = key ? `${text} (${keys.label(key)})` : text);
    name();
    keys.onChange(name);
    button.type = "button";
    button.addEventListener("click", () => handlers.onDebug(message));
    parent.append(button);
  }
}
