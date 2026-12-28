import type { BossScene } from "@prymoris/shared";
import type { Quest } from "./quests";

/** What happens in a private battle: a copy of a part of a map, with one player (see Game). */
export interface Battle extends Quest {
  /** The player is in the copy; its screen is still black. */
  prepare(): void;
  /** The player sees everything: the fight begins. */
  start(): void;
  /** Is it going on? Once it is not, the player goes back to the shared map. */
  isOn(): boolean;
  /** What the player sees besides the balls (only with a solo boss). */
  scene?(): BossScene;
}
