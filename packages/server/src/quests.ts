import { JOB_LEAVE_RANGE, MAPS, type CalledNpcType, type DialogPicture, type DialogView, type GameMap, type ProjectileEnd, type ProjectileShot, type QuestPlace, type QuestView } from "@prymoris/shared";
import type { Ball, SoloChoice, WardedHit } from "./ball";
import type { ShotCatcher } from "./attacks";
import { BoneDrops } from "./solo/boneDrops";
import { CrewPlaces } from "./crew/crewPlaces";
import type { Crews } from "./crew/crews";
import { SoloPlaces } from "./solo/soloPlaces";
import { ArenaBoard } from "./arenaBoard";
import { Banker } from "./bank";
import { Bounties, Captain } from "./captain";
import { Forge } from "./forge";
import { Shopkeeper } from "./generalStore";
import { FortyPaces } from "./fortyPaces";
import { fortyPacesView } from "./fortyPacesLog";
import { parseFortyPaces, type FortyPacesState } from "./fortyPacesState";
import { ArmourDrops } from "./armourDrops";
import { BossDrops } from "./bossDrops";
import { EldergroveBoss } from "./eldergroveBoss";
import { GiantsRing } from "./giantsRing";
import { Newcomers } from "./newcomers";
import type { KeyAction } from "./jobGames";
import { distanceToSpot, type JobEvent } from "./jobs";

/**
 * Quests (see Quests in docs/DESIGN.md): stories with steps. This part is the same for every quest:
 * what E does at the places of the quests, the dialogs and what is saved. The steps of a quest are
 * in its own file. How far a player is, is kept on its ball, so it goes along to the other map.
 */

/** How far a player is in each quest it has. */
export interface QuestStates {
  fortyPaces?: FortyPacesState;
}

/** A page of a dialog: a text and the answers to choose from. */
export interface Dialog {
  speaker: string;
  text: string;
  picture?: DialogPicture;
  options: DialogOption[];
}

export interface DialogOption {
  text: string;
  /** What the answer does; returns the next page, or nothing to close the dialog. */
  choose?: () => Dialog | null | void;
}

/** What E does for a player at a place of a quest: the dialog it opens, or nothing. */
export interface QuestAction {
  place: QuestPlace;
  hint: string;
  act: () => Dialog | null | void;
}

/** What quests can do in the world they are in. */
export interface QuestWorld {
  /** The crew jobs, where players can join them. */
  crews(): Pick<Crews, "join" | "waitingFor"> | undefined;
  random: () => number;
  tell(id: string, event: JobEvent): void;
  /** Spawns a person that cannot be fought; returns its id. */
  spawnFriendly(name: string, x: number, y: number): string;
  /** Spawns an NPC that does not come back when it is defeated; returns its id. */
  callNpc(type: CalledNpcType, x: number, y: number): string;
  /** The screen of the player gets black, and it goes on in a private copy of the village, where the sea attacks (see VillageAttack), or in the arena of a solo boss. */
  enterBattle(id: string, solo?: SoloChoice): void;
  /** Opens a dialog for a player, that closes when it walks away from the place. */
  openDialog(id: string, dialog: Dialog, place: QuestPlace): void;
  /** Is this player in a dialog? */
  talking(id: string): boolean;
  /** The ball with this id, while it is in the world. */
  ball(id: string): Ball | undefined;
  /** Damages a ball; without health left it dies. */
  damage(id: string, amount: number): void;
  /** The same for one hit (not damage over time): a player can block it. Returns whether it landed. */
  hit(id: string, amount: number): boolean;
  /** Moves a person or NPC this far towards a point, around what is in the way. */
  walk(id: string, to: { x: number; y: number }, distance: number): void;
  /** Server time (ms), at the start of the tick. */
  time(): number;
  /** Lets everybody see a projectile that the quest itself moves and lets hit; returns its id. */
  showShot(shot: Omit<ProjectileShot, "id">): number;
  /** A projectile of showShot hit a ball there. */
  endShot(end: ProjectileEnd & { x: number; y: number }): void;
  /** Lets everybody see this ball swing at a point; it does no damage by itself. */
  showSwing(id: string, at: { x: number; y: number }): void;
  /** An attack of a player that the quest itself moves lands on this ball, in this tick; `base`: its damage before the bonuses. */
  strike(playerId: string, targetId: string, hit: WardedHit, base: number): void;
  /** From now on the projectiles of players do not fly by themselves: the quest gets them (see Attacks). */
  catchShots(catcher: ShotCatcher): void;
  /** Where this NPC respawns, the same for every NPC that comes back there; null for one that does not respawn. */
  spawnOf(id: string): string | null;
  /** The player gets full XP from every NPC again (see Repeat XP in repeatXp.ts), also from those it is fighting now. */
  clearRepeatXp(player: Ball): void;
  /** Takes an NPC out of the world. */
  remove(id: string): void;
  /** The players within this distance (center to center). */
  playersNear(at: { x: number; y: number }, range: number): Ball[];
}

/** The part of a quest that is in the world. */
export interface Quest {
  spawnNpcs(): void;
  /** What E can do for a player now, with the places where. What is first goes before others at the same place. */
  actions(player: Ball): QuestAction[];
  /** An NPC on this map was defeated by these players. */
  defeated(npc: Ball, players: readonly Ball[]): void;
  tick(dtMs: number): void;
  /** A player let go of the action key. */
  released?(player: Ball): void;
  /** The ids of the balls that are not there for this player: it does not see them, and walks through them. */
  hidden?(viewer: Viewer): string[];
}

/** Who looks at the world: a player, also a dead one. */
export type Viewer = Pick<Ball, "id" | "x" | "y" | "quests" | "tutorial">;

/** A page with only a button to go on (to the next page) or to close it. */
export function say(speaker: string, text: string, button = "Goodbye", next?: DialogOption["choose"]): Dialog {
  return { speaker, text, options: [{ text: button, choose: next }] };
}

/** The quests a player has, as its quest log shows them. */
export function questViews(player: Ball): QuestView[] {
  const state = player.quests?.fortyPaces;
  return state ? [fortyPacesView(state)] : [];
}

/** Reads saved quests defensively: what is not right is left out. Undefined when there are none. */
export function parseQuests(raw: unknown): QuestStates | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const fortyPaces = parseFortyPaces((raw as Record<string, unknown>).fortyPaces);
  return fortyPaces ? { fortyPaces } : undefined;
}

/** The quests on one map, and the dialogs the players there are in. */
export class Quests {
  private quests: Quest[];
  private dialogs = new Map<string, { dialog: Dialog; place: QuestPlace }>();

  /** `quests`: other quests than those of the map (for a private battle). */
  constructor(map: GameMap, world: QuestWorld, quests?: readonly Quest[]) {
    if (quests) {
      this.quests = [...quests];
      return;
    }
    // The places are on the real map of the town and the inside of the bank; on other maps (Frelyord, test maps) there are none.
    // Bounties are counted on every map. The Giant's Ring has no place: it comes from Baby Giants, wherever they are.
    this.quests = [...(map === MAPS.town ? [new Newcomers(world), new FortyPaces(world), new EldergroveBoss(world), new SoloPlaces(world), new CrewPlaces(world)] : []), ...(map === MAPS.bank ? [new Banker(world)] : []), ...(map === MAPS.store ? [new Shopkeeper(world)] : []), ...(map === MAPS.smithy ? [new Forge(world)] : []), ...(map === MAPS.barracks ? [new Captain(world), new ArenaBoard(world)] : []), new GiantsRing(world), new ArmourDrops(world), new BossDrops(world), new BoneDrops(world), new Bounties(world)];
  }

  spawnNpcs(): void {
    for (const quest of this.quests) quest.spawnNpcs();
  }

  /** What E can do for a player. */
  actions(player: Ball): KeyAction[] {
    return this.quests.flatMap((quest) =>
      quest.actions(player).map(({ place, hint, act }) => ({
        distance: distanceToSpot(player, place),
        hint,
        act: () => this.open(player, act() ?? null, place),
      })),
    );
  }

  /** A player let go of the action key. */
  released(player: Ball): void {
    for (const quest of this.quests) quest.released?.(player);
  }

  /** The ids of the balls that are not there for this player. */
  hidden(viewer: Viewer): string[] {
    return this.quests.flatMap((quest) => quest.hidden?.(viewer) ?? []);
  }

  dialogOf(id: string): DialogView | null {
    const open = this.dialogs.get(id);
    if (!open) return null;
    const { speaker, text, picture, options } = open.dialog;
    return { speaker, text, ...(picture ? { picture } : {}), options: options.map((o) => o.text) };
  }

  /** A player chooses an answer, or closes the dialog (null). */
  answer(player: Ball, option: number | null): void {
    const open = this.dialogs.get(player.id);
    if (!open) return;
    const chosen = option === null ? undefined : open.dialog.options[option];
    if (option !== null && !chosen) return;
    this.dialogs.delete(player.id);
    this.open(player, chosen?.choose?.() ?? null, open.place);
  }

  /** An NPC on this map was defeated by these players. */
  defeated(npc: Ball, players: readonly Ball[]): void {
    for (const quest of this.quests) quest.defeated(npc, players);
  }

  /** The quests go on. A dialog closes when its player walks away from the place, or is gone. */
  tick(balls: ReadonlyMap<string, Ball>, dtMs: number): void {
    for (const quest of this.quests) quest.tick(dtMs);
    for (const [id, { place }] of this.dialogs) {
      const player = balls.get(id);
      if (!player || distanceToSpot(player, place) > JOB_LEAVE_RANGE) this.dialogs.delete(id);
    }
  }

  /** Opens a dialog for a player, or closes the one it is in (null). */
  open(player: Ball, dialog: Dialog | null, place: QuestPlace): void {
    if (dialog) this.dialogs.set(player.id, { dialog, place });
    else this.dialogs.delete(player.id);
  }
}
