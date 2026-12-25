import {
  COMBAT_STYLES,
  NEWCOMER_WIZARD_PLACE,
  TRIAL_ELEMENT,
  WIZARD_NAME,
  perElement,
  xpForLevel,
  type CalledNpcType,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import type { Battle } from "./battle";
import { say, type QuestWorld } from "./quests";

/**
 * The battle with the Wizard in the starting zone (see Start of the game in docs/DESIGN.md): a private battle, that a new
 * character has to win before it can leave. The Wizard goes on to the next combat style every STYLE_MS.
 */

/** How long the Wizard fights in one combat style (ms). */
export const STYLE_MS = 6000;
/** The player begins this far north of the Wizard (units): further than anyone can shoot. */
export const TRIAL_DISTANCE = 350;
/** He gives this many times the XP of another NPC. */
export const TRIAL_XP = 3;

/** Level 10 (in fire, the number in his label). The level is only an indication. He is a real test for a new character: who stands still loses, who dodges his projectiles, and runs from him while he fights in melee, can win. */
export const TRIAL_WIZARD: CalledNpcType = {
  name: WIZARD_NAME,
  radius: NEWCOMER_WIZARD_PLACE.radius,
  element: TRIAL_ELEMENT,
  stats: { maxHealth: 500, regenPercent: 0, armour: 0, attack: 5, elementXp: { ...perElement(0), [TRIAL_ELEMENT]: xpForLevel(10) } },
  speed: 150,
  // The whole clearing: there is no running away from him.
  aggroRange: 3000,
  leashRange: 3000,
  style: COMBAT_STYLES[0],
};

export class WizardTrial implements Battle {
  private stage: "none" | "fight" | "won" = "none";
  /** The Wizard: a friendly one before and after the fight, and the one that fights. */
  private wizardId: string | null = null;
  private styleMs = 0;

  constructor(
    private world: QuestWorld,
    private playerId: string,
  ) {}

  spawnNpcs(): void {}
  actions(): [] {
    return [];
  }

  isOn(): boolean {
    return this.stage !== "none";
  }

  prepare(): void {
    const player = this.world.ball(this.playerId);
    if (player) Object.assign(player, { x: NEWCOMER_WIZARD_PLACE.x, y: NEWCOMER_WIZARD_PLACE.y - TRIAL_DISTANCE });
    this.wizardId = this.world.spawnFriendly(WIZARD_NAME, NEWCOMER_WIZARD_PLACE.x, NEWCOMER_WIZARD_PLACE.y);
  }

  start(): void {
    if (this.isOn()) return;
    if (this.wizardId !== null) this.world.remove(this.wizardId);
    this.wizardId = this.world.callNpc(TRIAL_WIZARD, NEWCOMER_WIZARD_PLACE.x, NEWCOMER_WIZARD_PLACE.y);
    const wizard = this.world.ball(this.wizardId);
    if (wizard) wizard.xpGiven = TRIAL_XP;
    if (wizard?.brain) Object.assign(wizard.brain, { mode: "chasing", targetId: this.playerId });
    this.stage = "fight";
    this.styleMs = 0;
  }

  tick(dtMs: number): void {
    if (this.stage === "fight") this.changeStyle(dtMs);
    // He is done talking when the player closes the last page.
    else if (this.stage === "won" && !this.world.talking(this.playerId)) this.stage = "none";
  }

  private changeStyle(dtMs: number): void {
    this.styleMs += dtMs;
    if (this.styleMs < STYLE_MS) return;
    this.styleMs -= STYLE_MS;
    const wizard = this.wizardId === null ? undefined : this.world.ball(this.wizardId);
    if (!wizard?.brain) return;
    const next = COMBAT_STYLES[(COMBAT_STYLES.indexOf(wizard.style) + 1) % COMBAT_STYLES.length];
    wizard.style = next;
    wizard.brain.style = next;
  }

  defeated(npc: Ball): void {
    if (this.stage !== "fight" || npc.id !== this.wizardId) return;
    this.stage = "won";
    const player = this.world.ball(this.playerId);
    if (!player) return;
    (player.tutorial ??= {}).newcomer = "road";
    player.health = player.maxHealth; // what he shot last does not kill it anymore
    this.wizardId = this.world.spawnFriendly(WIZARD_NAME, npc.x, npc.y);
    // Wherever the player walks: he is heard in the whole clearing.
    this.world.openDialog(
      this.playerId,
      say(WIZARD_NAME, "Ha! Enough, enough! Well fought. You can stand on your own two feet after all.", "What now?", () =>
        say(WIZARD_NAME, "The way out is open. Follow the road, and it will bring you to the town of Driftmoor. I will be on the square there. Come and talk to me again!", "See you in Driftmoor"),
      ),
      { x: npc.x, y: npc.y, radius: TRIAL_WIZARD.leashRange },
    );
  }
}
