import {
  emptyStyleXp,
  isFriendReply,
  isCrewJob,
  isSoloBoss,
  styleLevels,
  unlockedPets,
  type AdminReply,
  type BoardReply,
  type MoveInput,
  type ServerMessage,
  type StateReceiver,
} from "@prymoris/shared";
import type { AdminWindow } from "./adminWindow";
import type { ArenaWindow } from "./arenaWindow";
import type { SoundPlayer } from "./audio/player";
import { ballSounds, inventorySounds, jobSounds, shopSounds, workSounds } from "./audio/soundEvents";
import type { BattlePart } from "./audio/tuneChoice";
import type { BonePitWindow } from "./solo/bonePitWindow";
import type { BoardWindow } from "./boardWindow";
import type { BountiesWindow } from "./bountiesWindow";
import type { ChatBox } from "./chatBox";
import type { ChatPanel } from "./chatPanel";
import type { Effects } from "./effects";
import type { FreeCamera } from "./freeCamera";
import type { FriendsWindow } from "./friendsWindow";
import type { InventoryScreen } from "./inventoryScreen";
import { restartsClock } from "./jobViews/common";
import { controlText } from "./controlText";
import type { LeaderboardWindow } from "./leaderboardWindow";
import type { Menu } from "./menu";
import type { PetsWindow } from "./petsWindow";
import type { GoalPopups } from "./goalPopups";
import type { ProgressionWindow } from "./progressionWindow";
import type { DialogPanel, QuestLog } from "./questPanels";
import type { Session } from "./session";
import { unlockedAtAltar } from "./spellUnlock";
import type { TalkWindow } from "./talkWindow";
import type { TradeWindow } from "./tradeWindow";
import type { TutorialPanel } from "./tutorialPanel";
import type { WorldMapWindow } from "./worldMapWindow";

type FullState = ReturnType<StateReceiver["receive"]>;
/** A message of the server, with the whole state in the state messages (see StateReceiver). */
export type ReceivedMessage = Exclude<ServerMessage, { type: "state" }> | FullState;
/** The messages about joining and the account: main.ts handles those. */
export type AccountMessage = Extract<
  ServerMessage,
  { type: "joined" | "guestPrompt" | "claimError" | "claimed" | "nameChanged" | "pinChanged" | "accountError" | "joinError" | "takenOver" }
>;

/** The parts of the client that the messages about the game change. */
export interface GameParts {
  session: Session;
  effects: Effects;
  sounds: Pick<SoundPlayer, "add">;
  battlePart: Pick<BattlePart, "update">;
  freeCamera: Pick<FreeCamera, "on" | "start" | "stop">;
  inventoryScreen: Pick<InventoryScreen, "openInventory">;
  shop: Pick<TalkWindow, "show">;
  bank: Pick<TalkWindow, "show">;
  store: Pick<TalkWindow, "show">;
  forge: Pick<TalkWindow, "show">;
  menu: Pick<Menu, "close" | "showFreeCamera" | "allowPets">;
  questLog: Pick<QuestLog, "isOpen" | "toggle" | "update">;
  dialog: Pick<DialogPanel, "show">;
  tutorialPanel: Pick<TutorialPanel, "update">;
  chatBox: Pick<ChatBox, "add" | "history">;
  chatPanel: Pick<ChatPanel, "added" | "showLines">;
  board: Pick<BoardWindow, "receive">;
  bonePit: Pick<BonePitWindow, "receive">;
  arena: Pick<ArenaWindow, "open" | "receive">;
  trade: Pick<TradeWindow, "show">;
  admin: Pick<AdminWindow, "receive">;
  friends: Pick<FriendsWindow, "receive">;
  leaderboard: Pick<LeaderboardWindow, "receive">;
  progression: Pick<ProgressionWindow, "receive">;
  goalPopups: Pick<GoalPopups, "add" | "on">;
  worldMap: Pick<WorldMapWindow, "showPlayers">;
  pets: Pick<PetsWindow, "update">;
  bounties: Pick<BountiesWindow, "update">;
  /** Forgets the balls and what belongs to them: others come in their place. */
  clearBalls(): void;
  showDeath(): void;
  hideDeath(): void;
  /** Lets go of all keys; one that is still held comes back by itself. */
  releaseKeys(): void;
}

const NO_KEYS: MoveInput = { up: false, down: false, left: false, right: false };

/** Does what a message of the server about the game says, at `now` (performance.now()). */
export function receiveMessage(msg: Exclude<ReceivedMessage, AccountMessage>, game: GameParts, now: number): void {
  const { session, effects, sounds } = game;
  switch (msg.type) {
    case "state":
      return receiveState(msg, game, now);
    case "here":
      return; // that it arrived is enough (see returnCheck.ts)
    case "died":
      effects.screenFade.clear();
      effects.adventure.clear();
      sounds.add({ sound: "death" });
      game.showDeath();
      return;
    case "respawned":
      game.hideDeath();
      effects.potionCooldown.clear(); // a new ball has no cooldown
      session.newBall();
      game.releaseKeys();
      return;
    case "you": {
      const next = { coins: msg.coins, inventory: msg.inventory, equipment: msg.equipment, teleportUnlocked: msg.teleportUnlocked, scrollBought: msg.scrollBought, bank: msg.bank };
      sounds.add(
        ...inventorySounds(session.possessions?.inventory ?? null, msg.inventory),
        ...jobSounds(session.ownJob, msg.job, session.jobRewarded),
        ...shopSounds(session.possessions, next, session.droppedItem),
      );
      session.jobRewarded = false;
      session.droppedItem = false;
      session.possessions = next;
      if (msg.job && restartsClock(session.ownJob, msg.job)) session.ownJobStartedAt = now;
      session.ownJob = msg.job;
      session.ownBounty = msg.bounty ?? null;
      game.bounties.update(session.ownBounty);
      return;
    }
    case "jobReward":
      session.jobRewarded = true;
      return;
    case "hint":
      session.actionHint = msg.text;
      return;
    case "notice":
      effects.notice.show(controlText(msg.text), now);
      sounds.add({ sound: "buzz" });
      return;
    case "questNews":
      effects.notice.show(controlText(msg.text), now);
      sounds.add({ sound: "chime" });
      return;
    case "fade":
      effects.screenFade.start(now);
      return;
    case "potionCooldown":
      effects.potionCooldown.start(msg.ms, now);
      return;
    case "speech":
      effects.speech.show(msg.npcId, controlText(msg.text), now);
      sounds.add({ sound: "murmur" });
      return;
    case "coins":
      effects.coinPopups.add(msg.coins, now);
      sounds.add({ sound: "coins" });
      return;
    case "tutorial": {
      game.tutorialPanel.update(msg.tutorial);
      const before = session.walkingMap();
      if (session.newcomer === "road" && !msg.tutorial.newcomer) effects.adventure.spellsUnlocked();
      session.newcomer = msg.tutorial.newcomer;
      const after = session.walkingMap();
      if (after && after !== before) session.predictor.changeWall(after); // the wall of the starting zone is there, or gone
      return;
    }
    case "quests":
      session.quests = msg.quests;
      game.questLog.update(msg.quests);
      return;
    case "dialog":
      if (msg.dialog) sounds.add({ sound: "murmur" });
      else effects.adventure.talkClosed(now);
      game.dialog.show(msg.dialog);
      return;
    case "chatHistory":
      game.chatBox.history(msg.lines);
      game.chatPanel.showLines();
      return;
    case "chat": {
      const { line } = msg;
      game.chatPanel.added(line, game.chatBox.add(line));
      if (line.kind !== "player") return;
      effects.speech.show(line.senderId, line.text, now);
      if (line.senderId !== session.myId) sounds.add({ sound: "chatTick" });
      return;
    }
    case "bonePit":
      game.bonePit.receive(msg.bones, msg.open, msg.fits);
      return;
    case "shop":
    case "bank":
    case "store":
    case "forge":
      game[msg.type].show();
      game.inventoryScreen.openInventory();
      return;
    case "trade":
      if (msg.asked !== null && msg.asked !== session.askedToTrade) {
        effects.notice.show(`${msg.asked} wants to trade. ${controlText("Press {trade} to trade")}`, now);
        sounds.add({ sound: "chime" });
      }
      session.askedToTrade = msg.asked;
      game.trade.show(msg.trade, session.possessions);
      return;
    case "arenaBoard":
      makeRoom(game);
      game.arena.open();
      return;
    case "arenaInfo":
      game.arena.receive(msg, session.me()?.name ?? null);
      return;
    case "freeCamera": {
      const before = session.watching;
      session.watching = msg.on && (msg.private || msg.mapId !== session.mapId) ? { mapId: msg.mapId, private: msg.private ?? null } : null;
      // Other balls and another clock. One battle can follow on another, so also when both look the same.
      if (before || session.watching) game.clearBalls();
      if (msg.on) game.freeCamera.start(msg.x, msg.y);
      else game.freeCamera.stop();
      session.predictor.setKeys(NO_KEYS);
      game.menu.showFreeCamera(game.freeCamera.on);
      return;
    }
    case "mapPlayers":
      game.worldMap.showPlayers(msg);
      return;
    case "leaderboard":
      game.leaderboard.receive(msg);
      return;
    case "goalsDone":
      if (!game.goalPopups.on) return; // turned off in the settings
      game.goalPopups.add(msg.goals);
      sounds.add({ sound: "chime" });
      return;
    case "progression":
      game.progression.receive(msg);
      return;
  }
  if (isAdminReply(msg)) game.admin.receive(msg);
  else if (isFriendReply(msg)) game.friends.receive(msg);
  else if (isBoardReply(msg)) {
    if (msg.type === "board") makeRoom(game);
    game.board.receive(msg);
  } else msg satisfies never;
}

/** A board opens: the menu and the quest log make room for it. */
function makeRoom({ menu, questLog, sounds }: GameParts): void {
  menu.close();
  if (questLog.isOpen()) questLog.toggle();
  sounds.add({ sound: "uiClick" });
}

/** The state of the world after a tick of the server. */
function receiveState(msg: FullState, game: GameParts, now: number): void {
  const { session, effects, sounds } = game;
  const inPrivate = msg.private ?? null;
  // Who died in the arena of a solo boss goes on seeing it: outside, the place where it lies is somewhere else.
  if (session.fallen && isSoloBoss(session.inPrivate) && !session.watching && inPrivate !== session.inPrivate) return;
  if (isCrewJob(inPrivate) && !session.crewJob) session.crewHome = session.whereabouts(now);
  if (session.watching) {
    // Not where the own ball is: that stays as it was.
  } else if (msg.mapId !== session.mapId) {
    // Joined or teleported: start fresh on the new map.
    if (session.mapId !== null) sounds.add({ sound: "teleport" });
    // To or from a crew job, from the other map: the screen was black.
    if (isCrewJob(inPrivate) || session.crewJob) effects.screenFade.arrive(now);
    game.clearBalls();
    session.mapId = msg.mapId;
    session.inPrivate = inPrivate;
    session.predictor.changeMap(session.walkingMap()!);
  } else if (session.inPrivate !== inPrivate) {
    // Into or out of a private battle: the same place, but other balls, another clock and a wall around it.
    effects.screenFade.arrive(now);
    session.inPrivate = inPrivate;
    session.predictor.changeMap(session.walkingMap()!);
    game.clearBalls();
  }
  const me = msg.balls.find((b) => b.id === session.myId);
  game.battlePart.update(inPrivate, msg.balls, session.shownMapId === "town" ? (me ?? session.fallen) : null);
  effects.snapshots.push(msg.time, msg.balls, now);
  if (msg.scene) effects.scenes.push(msg.time, msg.scene);
  if (msg.crew) effects.crew.push(msg.time, msg.crew);
  if (msg.scene?.hermit) session.predictor.setSea(msg.scene.hermit.tide, msg.time, now);
  if (me) {
    session.predictor.serverState(me, msg.balls, now, session.possessions?.equipment);
    const levels = styleLevels(me.styleXp ?? emptyStyleXp());
    game.menu.allowPets(unlockedPets(levels).length > 0);
    game.pets.update(levels, me.pet ?? null);
  }
  effects.bullets.receive(msg.time, msg.shots, msg.hits);
  effects.projectiles.receive(msg.time, msg.projectiles, msg.projectileEnds);
  effects.swings.receive(now, msg.swings);
  effects.damagePopups.receive(msg.damage);
  effects.spellUnlocks.serverState(me, now);
  const before = session.lastBalls;
  for (const element of unlockedAtAltar(before, msg.balls, session.myId)) effects.spellUnlocks.start(element, now);
  sounds.add(
    ...ballSounds(before, msg.balls, session.myId),
    ...workSounds(before ? session.work : null, msg.work),
    ...effects.bulletSounds.receive(msg.shots, msg.hits),
  );
  session.lastBalls = msg.balls;
  session.work = msg.work;
}

function isBoardReply(msg: { type: string }): msg is BoardReply {
  return msg.type.startsWith("board");
}

function isAdminReply(msg: { type: string }): msg is AdminReply {
  return msg.type.startsWith("admin");
}
