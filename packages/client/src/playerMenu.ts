import { inArena, type BallState, type MapId } from "@prymoris/shared";
import { button, element } from "./dom";
import { menuPosition } from "./itemMenu";
import { PROGRESSION_ICON } from "./progressionButton";

/**
 * The menu of another player (see Clicking a player in docs/DESIGN.md): a click or a tap on a player opens it next to the
 * mouse or the finger, with a button to trade and one for the progression board of that player.
 */

const TRADE_ICON = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-9 -4H8M3 -9L8 -4L3 1M9 5H-8M-3 0L-8 5L-3 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" /></svg>';

/**
 * The other player at this point of the world, or null. Not in the arena, where players are to be hit, and not under an
 * NPC: that one is attacked. `slack`: how far next to the ball still counts (units), for a finger.
 */
export function playerAt(at: { x: number; y: number }, balls: readonly BallState[], myId: string | null, mapId: MapId, slack = 0): BallState | null {
  const distance = (b: BallState) => Math.hypot(b.x - at.x, b.y - at.y);
  if (balls.some((b) => b.isNpc && distance(b) <= b.radius)) return null;
  const under = balls.filter((b) => !b.isNpc && b.id !== myId && distance(b) <= b.radius + slack && !inArena(mapId, b.x, b.y));
  return under.sort((a, b) => distance(a) - distance(b))[0] ?? null;
}

export interface PlayerMenuHandlers {
  onTrade(id: string): void;
  onProgression(name: string): void;
}

export class PlayerMenuPanel {
  private root = document.querySelector<HTMLElement>("#player-menu")!;
  private id: string | null = null;
  private handlers: PlayerMenuHandlers;

  constructor(handlers: PlayerMenuHandlers) {
    this.handlers = handlers;
    // A press anywhere else closes it.
    window.addEventListener("pointerdown", (e) => {
      if (!this.root.contains(e.target as Node)) this.close();
    }, { capture: true });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape") this.close();
    }, { capture: true });
  }

  open({ id, name }: BallState, at: { x: number; y: number }): void {
    this.id = id;
    const choice = (icon: string, label: string, onClick: () => void) => {
      const el = button("player-choice", "", () => {
        this.close();
        onClick();
      });
      el.innerHTML = icon;
      el.append(element("span", "", label));
      return el;
    };
    this.root.replaceChildren(
      element("h3", "", name),
      element("div", "player-choices", choice(TRADE_ICON, "Trade", () => this.handlers.onTrade(id)), choice(PROGRESSION_ICON, "Progression", () => this.handlers.onProgression(name))),
    );
    this.root.hidden = false;
    const { x, y } = menuPosition({ width: window.innerWidth, height: window.innerHeight }, at, { width: this.root.offsetWidth, height: this.root.offsetHeight });
    this.root.style.left = `${x}px`;
    this.root.style.top = `${y}px`;
  }

  /** Every frame: it closes when the player is not there any more. */
  update(balls: readonly BallState[]): void {
    if (this.id !== null && !balls.some((b) => b.id === this.id)) this.close();
  }

  close(): void {
    if (this.id === null) return;
    this.id = null;
    this.root.hidden = true;
  }
}
