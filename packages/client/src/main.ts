import "./style.css";
import {
  CREW_INFO,
  JOIN_ERROR_TEXT,
  inscriptionNear,
  TELEPORT_HINT,
  placeNameAt,
  JOB_LEAVE_RANGE,
  SOLO_PLACES,
  parseServerMessage,
  StateReceiver,
  type ClientMessage,
  type BallState,
  type MoveInput,
  normalView,
  CHAT_MAX_LENGTH,
  deathAdvice,
  TRIANGLE_TEXT,
  BOUNTIES_DONE,
  styleLevels,
} from "@prymoris/shared";
import { ADVENTURE_TEXT } from "./adventureStart";
import { Aiming } from "./aiming";
import { ViewZoom } from "./viewZoom";
import { BonePitWindow } from "./solo/bonePitWindow";
import { SoloPicture } from "./solo/soloView";
import { LaneKeys, laneAt } from "./crew/crewControls";
import { CrewPicture } from "./crew/crewView";
import { LeaveButton } from "./crew/leaveButton";
import { InventoryScreen, inventoryLayout } from "./inventoryScreen";
import { InventoryDrag } from "./inventoryDrag";
import { ItemMenuPanel } from "./itemMenu";
import { Synth } from "./audio/synth";
import { SOUNDS } from "./audio/sounds";
import { Soundscape } from "./audio/soundscape";
import { BattlePart } from "./audio/tuneChoice";
import { loadVolumes, saveVolumes } from "./audio/volumes";
import { Menu } from "./menu";
import { WorldMapWindow } from "./worldMapWindow";
import { SoundPlayer } from "./audio/player";
import { listenToKeyboard, type InputHandlers } from "./input";
import { element } from "./dom";
import { styleTriangle } from "./helpPictures";
import { controlText } from "./controlText";
import { keys, loadKeyboardLayout } from "./keyBindings";
import { ReturnCheck } from "./returnCheck";
import { watchVisibleArea } from "./visibleArea";
import { ChatBox } from "./chatBox";
import { ChatPanel } from "./chatPanel";
import type { ActionHint } from "./actionHint";
import { nearWizard } from "./shopScreen";
import { nearBanker } from "./bankScreen";
import { nearShopkeeper } from "./storeScreen";
import { ForgeChoice, forgeView, nearForge } from "./forgeScreen";
import { TalkWindow } from "./talkWindow";
import { InspectMode } from "./inspect";
import { serverUrl } from "./serverUrl";
import { render } from "./render";
import { Session } from "./session";
import { MouseInput } from "./mouseInput";
import { TouchInput } from "./touchInput";
import { TouchButtons, hintAction, playerNear } from "./touchButtons";
import { touchMode, watchTouchMode } from "./touchMode";
import { statsPanelRect } from "./statsPanel";
import { insideRect } from "./rect";
import { Effects } from "./effects";
import { receiveMessage, type GameParts } from "./serverMessages";
import { FreeCamera } from "./freeCamera";
import { TitleScreen } from "./titleScreen";
import { GuestPanel } from "./guestPanel";
import { TutorialPanel } from "./tutorialPanel";
import { AccountTab } from "./accountTab";
import { loadGuest, movedGuest, saveGuest, type SavedGuest } from "./guestAccount";
import { DialogPanel, QuestLog } from "./questPanels";
import { FirstStartGuide } from "./firstStart";
import { BoardWindow } from "./boardWindow";
import { AdminWindow } from "./adminWindow";
import { ArenaWindow } from "./arenaWindow";
import { nearArenaBoard } from "./arenaText";
import { LeaderboardWindow } from "./leaderboardWindow";
import { PlayerMenuPanel } from "./playerMenu";
import { GoalPopups } from "./goalPopups";
import { ProgressionWindow } from "./progressionWindow";
import { FriendsWindow } from "./friendsWindow";
import { TradeWindow } from "./tradeWindow";
import { PetsWindow } from "./petsWindow";
import { BountiesWindow } from "./bountiesWindow";
import { UPDATED_TEXT, isOutdated, noteUpdate, ownClientScript, servedClientScript, takeUpdateNote, type UpdatedView } from "./clientVersion";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;

/** The guest of this browser, or null: "Play as guest" starts a new one. */
let guest: SavedGuest | null = null;

const title = new TitleScreen({
  onLogin: (name, pin) => connect({ type: "login", name, pin }),
  onRegister: (name, pin) => connect({ type: "register", name, pin }),
  onGuest: () => connect({ type: "guest", token: guest?.token ?? null }),
});

function setGuest(next: SavedGuest | null): void {
  guest = next;
  saveGuest(() => localStorage, next);
  title.setGuest(next?.name ?? null);
}
// A guest from the old address comes along, unless this browser has one here already.
setGuest(loadGuest(() => localStorage) ?? movedGuest(location.hash));
// Its secret does not stay in the address bar.
if (location.hash.startsWith("#guest=")) history.replaceState(null, "", location.pathname + location.search);

/** The script of this client: after a deploy the server serves another one (see clientVersion). */
const OWN_CLIENT = ownClientScript(import.meta.url);
const updatedView = takeUpdateNote(() => sessionStorage);
if (updatedView) title.show(UPDATED_TEXT, updatedView);
/** How often and how long a page that lost the server asks whether it is back with a newer client. */
const UPDATE_POLL_MS = 3000;
const UPDATE_POLL_FOR_MS = 5 * 60 * 1000;

/** Reloads the page when the server serves a newer client; true when it does. */
async function reloadIfOutdated(view: UpdatedView): Promise<boolean | undefined> {
  const served = await servedClientScript(() => fetch("/", { cache: "no-store" }));
  if (served === undefined) return undefined; // the server cannot be reached
  if (!isOutdated(OWN_CLIENT, served)) return false;
  noteUpdate(() => sessionStorage, view);
  location.reload();
  return true;
}

/** After losing the server: waits until it is back, and reloads when it came back with a newer client (a deploy). */
function waitForUpdate(view: UpdatedView): void {
  if (OWN_CLIENT === null) return;
  const until = performance.now() + UPDATE_POLL_FOR_MS;
  const poll = async () => {
    if (socket || performance.now() > until) return; // playing again, or given up
    if ((await reloadIfOutdated(view)) === undefined) setTimeout(poll, UPDATE_POLL_MS);
  };
  setTimeout(poll, UPDATE_POLL_MS);
}

/** The name and PIN of the account being played, to fill in the form to log in. */
let account = { name: "", pin: "" };
/** The PIN asked for last (saving a guest, changing the PIN): that of the account once the server agrees. */
let newPin = "";

function setAccount(name: string, pin: string): void {
  account = { name, pin };
  title.fillLogin(name, pin);
}

function claim(name: string, pin: string): void {
  newPin = pin;
  send({ type: "claim", name, pin });
}

/** The account tab of the settings. */
const accountTab = new AccountTab({
  onClaim: claim,
  onChangeName: (name) => send({ type: "changeName", name }),
  onChangePin: (pin, next) => {
    newPin = next;
    send({ type: "changePin", pin, newPin: next });
  },
});
/** Asks a guest to choose a name and a PIN. */
const guestPanel = new GuestPanel(claim, () => releaseKeys());
const tutorialPanel = new TutorialPanel(() => localStorage);

let socket: WebSocket | null = null;
/** What the client knows of the game being played. */
const session = new Session();
/** How far the camera is zoomed in, with the mouse wheel or two fingers. */
const viewZoom = new ViewZoom();
// The free camera of a developer (see Free camera in docs/DESIGN.md): while it is on, the movement keys move it.
const freeCamera = new FreeCamera();
const effects = new Effects();
// Shooting and swinging with the mouse (see Combat styles in docs/DESIGN.md).
const aiming = new Aiming();
const inventoryScreen = new InventoryScreen();
const inventoryDrag = new InventoryDrag();

// Sound effects (see Audio in docs/DESIGN.md), found by comparing each new state with the last one.
const volumes = loadVolumes(() => localStorage);
const synth = new Synth(volumes);
const sounds = new SoundPlayer(synth);
// Browsers only play sound after a click or a key: the first one, anywhere, starts the music. Later ones start it again when a phone stopped it.
for (const type of ["pointerup", "keydown"]) window.addEventListener(type, () => synth.start());
const battlePart = new BattlePart();
/** Plays the music, by where the own ball (or the free camera on another map) is and its battle. */
new Soundscape(synth, () => {
  if (session.watching && freeCamera.position) return { mapId: session.watching.mapId, ...freeCamera.position, battle: battlePart.current };
  const me = (session.crewJob && session.crewHome) || session.me() || session.fallen;
  return me && session.mapId ? { mapId: "mapId" in me ? me.mapId : session.mapId, x: me.x, y: me.y, battle: battlePart.current } : null;
});

// The menu with the settings and the help, on the title screen and in the game.
const menu = new Menu(volumes, {
  onVolume: (channel, volume) => {
    volumes[channel] = volume;
    synth.setVolume(channel, volume);
    saveVolumes(() => localStorage, volumes);
  },
  onVolumeSet: (channel) => {
    if (channel === "effects") synth.play(SOUNDS.coins);
  },
  onClick: () => {
    synth.start(); // browsers only play sound after a click
    synth.play(SOUNDS.uiClick);
  },
  onDebug: (message) => send(message),
  onFocus: () => releaseKeys(),
  onAdminOpen: () => admin.opened(),
  onFreeCamera: (on) => send({ type: "freeCamera", on }),
  onLeaderboardOpen: () => leaderboard.opened(session.myId !== null),
  onProgressionOpen: () => {
    progression.opened(session.myId !== null, boardOf);
    boardOf = null;
  },
  onMapOpen: () => worldMap.opened(session.whereabouts(performance.now()), session.quests),
  onFriendsOpen: () => friends.opened(session.myId !== null),
  onFriendsClose: () => friends.closed(),
});
// The map (in the menu).
const worldMap = new WorldMapWindow(
  () => send({ type: "mapPlayers" }),
  (watch) => {
    send({ type: "freeCamera", on: true, watch });
    menu.close();
  },
);

// The leaderboard (in the menu).
const leaderboard = new LeaderboardWindow((message) => send(message), (name) => viewProgression(name));

// The progression board: the own one from the menu, that of others from the friends, the leaderboard and a click on a player.
let boardOf: string | null = null;
const progression = new ProgressionWindow((name) => send(name === null ? { type: "progressionAsk" } : { type: "progressionAsk", name }));
const goalPopups = new GoalPopups(() => localStorage);
function viewProgression(name: string): void {
  boardOf = name === session.me()?.name ? null : name;
  menu.open("progression");
}

// Friends and their messages (in the menu).
const friends = new FriendsWindow({
  send: (message) => send(message),
  onProgression: viewProgression,
  onNews: () => sounds.add({ sound: "chatTick" }),
});

// The pets window (in the menu), once a pet is unlocked.
const pets = new PetsWindow((message) => send(message));
const bounties = new BountiesWindow(() => {
  menu.open("leaderboard");
  leaderboard.choose(BOUNTIES_DONE);
});

// The admin window, for developers (in the menu).
const admin = new AdminWindow((message) => send(message));
const firstStart = new FirstStartGuide(() => localStorage);

// The dev board: opened by the server (E at the board); E, Escape or its cross closes it.
const board = new BoardWindow({
  send: (message) => send(message),
  onClick: () => synth.play(SOUNDS.uiClick),
  onFocus: () => releaseKeys(),
});

// The arena board in the barracks: opened by the server (E at the board); E, Escape, its cross or walking away closes it.
const arena = new ArenaWindow({
  send: (message) => send(message),
  onClick: () => synth.play(SOUNDS.uiClick),
  onFocus: () => releaseKeys(),
});

// The Bone Pit: opened by the server (E there); E, Escape, its cross or walking away closes it.
const bonePit = new BonePitWindow({
  send: (message) => send(message),
  onClick: () => synth.play(SOUNDS.uiClick),
  onFocus: () => releaseKeys(),
});

// A trade with another player: the server opens and closes it; E, Escape or its cross stops the trade.
const trade = new TradeWindow({
  send: (message) => send(message),
  onOpen: () => {
    for (const window of talkWindows) window.reset();
    board.close();
    arena.close();
    bonePit.close();
    menu.close();
    if (questLog.isOpen()) questLog.toggle();
    inventoryDrag.cancel();
    inventoryScreen.openInventory();
    sounds.add({ sound: "uiClick" });
  },
  onClick: () => synth.play(SOUNDS.uiClick),
  onFocus: () => releaseKeys(),
});

// What shows over the game when the player died: a button to respawn.
const deathScreen = document.querySelector<HTMLElement>("#death")!;
/** Advice for a new character; who died in the battle with the Wizard of the starting zone also gets the combat triangle explained again. */
const deathAdvicePanel = document.querySelector<HTMLElement>("#death-advice")!;
const respawnButton = document.querySelector<HTMLButtonElement>("#respawn")!;
respawnButton.addEventListener("click", () => {
  respawnButton.disabled = true; // until the server answers
  synth.play(SOUNDS.uiClick);
  send({ type: "respawn" });
});

function showDeath(): void {
  session.die(performance.now());
  for (const window of talkWindows) window.reset();
  board.close();
  arena.close();
  bonePit.close();
  trade.show(null, null);
  dialog.show(null);
  menu.closeProgression();
  playerMenu.close();
  const inTrial = session.inPrivate === "trial";
  const advice = deathAdvice(session.newcomer, inTrial);
  deathAdvicePanel.hidden = advice === null;
  if (advice !== null) {
    const triangle = inTrial ? [styleTriangle(210), element("p", "", controlText(TRIANGLE_TEXT))] : [];
    deathAdvicePanel.replaceChildren(element("p", "advice", advice), ...triangle);
  }
  respawnButton.disabled = false;
  deathScreen.hidden = false;
}

function hideDeath(): void {
  session.fallen = null;
  deathScreen.hidden = true;
}

// The windows of who the player talks to: the server opens them.
const click = () => sounds.add({ sound: "uiClick" });
const shop = new TalkWindow(nearWizard, click);
const bank = new TalkWindow(nearBanker, () => {
  mouse.bankPage = 0;
  click();
});
const store = new TalkWindow(nearShopkeeper, click);
const forgeChoice = new ForgeChoice();
const forge = new TalkWindow(nearForge, () => {
  forgeChoice.clear();
  click();
});
/** The slots that are chosen at the open forge, or null. */
const forgeSlots = () => (forge.open && session.possessions ? forgeChoice.slots(session.possessions.inventory) : null);
const talkWindows = [shop, bank, store, forge];

// Quests: the conversation the player is in (the server decides), and the quest log (Q).
const dialog = new DialogPanel((option) => {
  send({ type: "answer", option });
  sounds.add({ sound: "uiClick" });
});
const questLog = new QuestLog(() => sounds.add({ sound: "uiClick" }));

// The global chat: the box with the lines, and the line to type a message in (opened with Enter).
const chatBox = new ChatBox(() => localStorage);
// The bar also works while the player is dead.
const chatPanel = new ChatPanel(chatBox, () => {
  chatBox.setCollapsed(!chatBox.collapsed);
  chatPanel.update();
  sounds.add({ sound: "uiClick" });
}, () => {
  menu.toggleWindow("chatSettings");
  sounds.add({ sound: "uiClick" });
});
const chatInput = chatPanel.input;
chatInput.maxLength = CHAT_MAX_LENGTH;

function openChat(): void {
  chatBox.setCollapsed(false);
  chatPanel.update();
  chatInput.hidden = false;
  chatInput.focus();
}

function closeChat(): void {
  chatInput.value = "";
  chatInput.hidden = true;
  chatInput.blur();
}

chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const text = chatInput.value.trim();
    if (text) {
      send({ type: "chat", text });
      chatPanel.toNewest(); // to see the own message
    }
    closeChat();
  } else if (e.key === "Escape") {
    closeChat();
  }
});
chatInput.addEventListener("blur", () => closeChat());
// With a finger the line opens by a tap on it.
chatInput.addEventListener("focus", () => releaseKeys());

// Inspect mode (hold I): shows all levels and stats. Leaving it dismisses
// XP bars and level up popups.
const inspect = new InspectMode();
inspect.onExit(() => {
  effects.xpBars.dismiss();
  effects.levelUps.dismiss();
});

function send(msg: ClientMessage): void {
  if (socket?.readyState === WebSocket.OPEN && session.myId) socket.send(JSON.stringify(msg));
}

/** The size of the game on the page (CSS pixels). */
const screenSize = () => ({ width: canvas.clientWidth, height: canvas.clientHeight });

/** Tells the server how much of the world is on the screen: it sends only what is near it. */
function sendView(): void {
  if (canvas.clientWidth > 0 && canvas.clientHeight > 0) send({ type: "view", ...normalView(screenSize()) });
}
window.addEventListener("resize", sendView);

/** Forgets the balls and everything that flies, swings or pops up: others come in their place (another map, a private battle, the title screen). */
function clearBalls(): void {
  session.lastBalls = null;
  effects.clearBalls();
  mouse.stopShooting();
  touch.stopAttacking();
}

/** Back to the title screen, with a message; on the view it was on or another one. */
function showTitle(message: string, view?: "menu" | "login"): void {
  socket = null;
  touch.cancel();
  session.reset();
  clearBalls();
  effects.clear();
  inspect.reset();
  inventoryScreen.reset();
  inventoryDrag.cancel();
  chatBox.clear();
  chatPanel.showLines();
  for (const window of talkWindows) window.reset();
  board.reset();
  arena.close();
  bonePit.close();
  trade.show(null, null);
  admin.reset();
  friends.reset();
  worldMap.reset();
  progression.reset();
  goalPopups.clear();
  playerMenu.close();
  dialog.show(null);
  questLog.reset();
  closeChat();
  canvas.style.cursor = "";
  bounties.update(null);
  hideDeath();
  guestPanel.reset();
  tutorialPanel.reset();
  accountTab.show(null);
  menu.allowDebug(false);
  menu.allowAdmin(false);
  freeCamera.stop();
  menu.showFreeCamera(false);
  menu.allowPets(false);
  menu.close();
  firstStart.stop();
  canvas.hidden = true;
  title.show(message, view);
}

/** What the messages of the server change. */
const game: GameParts = {
  session,
  effects,
  sounds,
  battlePart,
  freeCamera,
  inventoryScreen,
  shop,
  bank,
  store,
  forge,
  menu,
  questLog,
  dialog,
  tutorialPanel,
  chatBox,
  chatPanel,
  board,
  arena,
  bonePit,
  trade,
  admin,
  friends,
  leaderboard,
  progression,
  goalPopups,
  worldMap,
  pets,
  bounties,
  clearBalls,
  showDeath,
  hideDeath,
  releaseKeys: () => releaseKeys(),
};

/** Ends the game when the connection turns out to be gone after the player was away; set while there is a connection. */
let connectionLost = () => {};
const returnCheck = new ReturnCheck(() => send({ type: "areYouThere" }), () => connectionLost());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    returnCheck.stop();
    releaseKeys();
    // A phone would go on playing music in a pocket; on a computer the game can be heard behind another tab.
    if (touchMode.on) synth.pause();
  } else {
    synth.resume();
    if (session.myId) returnCheck.returned();
  }
});

/** Connects and joins: logs in, creates an account or plays as a guest. */
function connect(join: Extract<ClientMessage, { type: "login" | "register" | "guest" }>): void {
  synth.start(); // browsers only play sound after a click
  if (socket || checkingClient) return; // already connecting
  title.setBusy(true);
  /** Where to go back to after playing: a guest to the menu, an account to the form to log in. */
  const backTo: UpdatedView = join.type === "guest" ? "menu" : "login";
  checkingClient = true;
  // A page opened before a deploy would join with an old client: it reloads first.
  void reloadIfOutdated(backTo).then((reloading) => {
    checkingClient = false;
    if (!reloading) openSocket(join, backTo);
  });
}

/** Whether connect is asking the server for its client before connecting. */
let checkingClient = false;

function openSocket(join: Extract<ClientMessage, { type: "login" | "register" | "guest" }>, from: UpdatedView): void {
  let backTo = from;
  const ws = new WebSocket(serverUrl(location));
  socket = ws;
  ws.addEventListener("open", () => {
    ws.send(JSON.stringify(join));
  });
  const states = new StateReceiver();
  ws.addEventListener("message", (event) => {
    if (socket !== ws) return; // given up (see connectionLost)
    returnCheck.stop();
    const received = parseServerMessage(String(event.data));
    if (!received) return;
    const msg = received.type === "state" ? states.receive(received) : received;
    if (msg.type === "joined") {
      session.myId = msg.id;
      session.newBall();
      if (msg.guest) {
        setGuest({ name: msg.name, token: msg.guest.token });
        if (msg.guest.prompted) guestPanel.close(); // asked before: only the button
      }
      if (join.type !== "guest") setAccount(msg.name, join.pin);
      accountTab.show({ name: msg.name, guest: msg.guest !== undefined });
      menu.allowDebug(msg.debug ?? false);
      menu.allowAdmin(msg.admin ?? false);
      title.hide();
      menu.close();
      canvas.hidden = false;
      sendView();
      if (join.type !== "login") firstStart.start();
    } else if (msg.type === "guestPrompt") {
      guestPanel.ask();
    } else if (msg.type === "claimError") {
      // It was asked in the panel or in the settings.
      guestPanel.fail(JOIN_ERROR_TEXT[msg.error]);
      accountTab.fail(JOIN_ERROR_TEXT[msg.error]);
    } else if (msg.type === "claimed") {
      setAccount(msg.name, newPin);
      backTo = "login";
      setGuest(null);
      guestPanel.reset();
      accountTab.show({ name: msg.name, guest: false });
      accountTab.done("Your progress is saved.");
      board.reload(); // it can vote and write now
      effects.notice.show(`Your progress is saved, ${msg.name}.`, performance.now());
    } else if (msg.type === "nameChanged") {
      setAccount(msg.name, account.pin);
      accountTab.show({ name: msg.name, guest: false });
      accountTab.done("Your name is changed. Use it the next time you log in.");
    } else if (msg.type === "pinChanged") {
      setAccount(account.name, newPin);
      accountTab.done("Your PIN is changed.");
    } else if (msg.type === "accountError") {
      accountTab.fail(JOIN_ERROR_TEXT[msg.error]);
    } else if (msg.type === "joinError") {
      ws.close();
      showTitle(JOIN_ERROR_TEXT[msg.error]);
    } else if (msg.type === "takenOver") {
      ws.close();
      showTitle("You are playing on another tab or device now.", backTo);
      waitForUpdate(backTo);
    } else {
      receiveMessage(msg, game, performance.now());
    }
  });
  const closed = () => {
    if (socket !== ws) return;
    returnCheck.stop();
    if (session.myId) showTitle("Lost connection to the server.", backTo);
    else showTitle("Cannot reach the server.");
    waitForUpdate(backTo);
  };
  ws.addEventListener("close", closed);
  connectionLost = () => {
    ws.close();
    closed(); // the browser itself can take long to notice it
  };
}

/** The keys of Two Hammers, that strike instead of walk. */
const laneKeys = new LaneKeys();
/** The time of the server that is on the screen now. */
const crewTime = () => effects.snapshots.timeAt(performance.now()) ?? 0;
const leaveCrew = new LeaveButton(() => send({ type: "crewLeave" }));

/** Walks with these keys, or moves the free camera. */
function walk(input: MoveInput): void {
  if (session.crewJob === "hammers") for (const blow of laneKeys.press(input, crewTime())) send(blow);
  if (freeCamera.on) freeCamera.setKeys(input);
  else session.predictor.setKeys(input);
}

/** What the keys do, and the buttons on a touch screen. */
const controls: InputHandlers = {
  onMove: walk,
  onElement: (element) => send({ type: "setElement", element }),
  onStyle: (style) => send({ type: "setStyle", style }),
  onTeleport: () => send({ type: "teleport" }),
  onRecall: () => send({ type: "recall" }),
  onTrade: () => send({ type: "tradeAsk" }),
  onDrinkPotion: () => send({ type: "drinkPotion" }),
  onDebugDamage: () => send({ type: "debugDamage" }),
  onDebugHeal: () => send({ type: "debugHeal" }),
  onDebugFast: () => send({ type: "debugFast" }),
  onDebugLevel: (change) => send({ type: "debugLevel", change }),
  onJobKey: (pressed) => {
    // E closes the dev board or the open shop instead of acting in the game.
    if (pressed && board.isOpen()) {
      board.close();
      sounds.add({ sound: "uiClick" });
      return;
    }
    if (pressed && arena.isOpen()) {
      arena.close();
      sounds.add({ sound: "uiClick" });
      return;
    }
    if (pressed && bonePit.isOpen()) {
      bonePit.close();
      sounds.add({ sound: "uiClick" });
      return;
    }
    if (pressed && trade.isOpen()) {
      trade.cancel();
      return;
    }
    if (pressed && talkWindows.some((window) => window.close())) return;
    // In a dialog E goes on when there is nothing to choose.
    if (pressed && dialog.isOpen()) {
      dialog.goOn();
      return;
    }
    send({ type: "jobKey", pressed });
  },
  onEscape: () => {
    if (dialog.isOpen()) dialog.choose(null);
    else if (questLog.isOpen()) questLog.toggle();
    else if (session.crewJob) leaveCrew.press(performance.now());
    else for (const window of talkWindows) window.close();
  },
  onQuestLog: () => questLog.toggle(),
  onMap: () => {
    menu.toggleWindow("map");
    sounds.add({ sound: "uiClick" });
  },
  onAnswer: (number) => dialog.isOpen() && dialog.choose(number - 1),
  onInventory: () => {
    inventoryScreen.toggle();
    sounds.add({ sound: "uiClick" });
  },
  onInspectStart: () => inspect.press(performance.now()),
  onInspectEnd: () => inspect.release(performance.now()),
  onChatOpen: () => openChat(),
};
const releaseHeldKeys = listenToKeyboard(controls, keys, () => session.myId !== null && !firstStart.isActive());

void loadKeyboardLayout();

/** The balls as the last frame drew them. */
let shownBalls: readonly BallState[] = [];
const playerMenu = new PlayerMenuPanel({ onTrade: (to) => send({ type: "tradeAsk", to }), onProgression: viewProgression });
const onPlayer = (player: BallState, at: { x: number; y: number }) => playerMenu.open(player, at);
const mouse = new MouseInput({ canvas, session, send, sounds, viewZoom, freeCamera, aiming, inventoryScreen, inventoryDrag, shop, bank, store, forge, forgeChoice, trade, shownBalls: () => shownBalls, onPlayer });
mouse.listen();
const itemMenu = new ItemMenuPanel((message) => mouse.choose(message));
const touch = new TouchInput({
  canvas,
  session,
  send,
  onMove: walk,
  onTap: (at) => {
    if (session.crewJob !== "hammers") return false;
    send({ type: "crewHit", lane: laneAt(at.x, canvas.clientWidth), at: crewTime() });
    return true;
  },
  freeCamera,
  mouse,
  viewZoom,
  onStatsPanel: ({ x, y }) => {
    const me = session.me();
    return me !== undefined && insideRect(statsPanelRect(me, inspect.active, session.ownBounty), x, y);
  },
  onStatsTap: () => (inspect.active ? controls.onInspectEnd() : controls.onInspectStart()),
  onPlayer,
  openMenu: (menu, at) => {
    // Gone when something else is there: the item was used, or the window closed.
    const same = JSON.stringify(menu);
    itemMenu.open(menu, at, () => JSON.stringify(mouse.menuAt(at.x, at.y)) === same);
  },
});
touch.listen();
const touchButtons = new TouchButtons({
  onInventory: controls.onInventory,
  onQuestLog: controls.onQuestLog,
  onChat: () => {
    if (chatPanel.typing) closeChat();
    chatBox.setCollapsed(!chatBox.collapsed);
    chatPanel.update();
    sounds.add({ sound: "uiClick" });
  },
  onDrinkPotion: controls.onDrinkPotion,
  onTeleport: controls.onTeleport,
  onTrade: controls.onTrade,
  onAction: controls.onJobKey,
});
watchTouchMode((on) => {
  menu.touchModeChanged();
  if (!on || session.myId) return;
  // The chat and the inventory begin closed: they take the room of the thumbs.
  chatBox.setCollapsed(true);
  chatPanel.update();
  inventoryScreen.reset();
});

watchVisibleArea();

/** Shows the buttons of a touch screen for what the player can do now. */
function updateTouchButtons(me: BallState, balls: readonly BallState[], now: number): void {
  const talking = talkWindows.some((window) => window.open);
  const nearTeleport = nearWizard(me, balls) && !session.newcomer;
  touchButtons.update({
    busy: talking || session.fallen !== null || freeCamera.on || dialog.isOpen() || board.isOpen() || arena.isOpen() || bonePit.isOpen() || trade.isOpen(),
    actionHint: session.actionHint,
    // Mining goes without the action key.
    working: (session.crewJob !== null && session.crewJob !== "hammers") || (session.ownJob !== null && session.ownJob.job !== "mining"),
    teleport: nearTeleport ? { locked: !session.possessions?.teleportUnlocked } : null,
    askedToTrade: session.askedToTrade,
    playerNear: playerNear(me, balls),
  }, chatBox.unread, session.possessions?.inventory ?? null, effects.potionCooldown.visible(now));
  document.body.classList.toggle("bag-open", inventoryScreen.open);
  document.body.classList.toggle("talking", talking || trade.isOpen());
  document.body.style.setProperty("--bag-left", `${inventoryLayout(canvas.clientWidth, canvas.clientHeight).panel.x}px`);
  const stats = statsPanelRect(me, inspect.active, session.ownBounty);
  document.body.style.setProperty("--stats-bottom", `${stats.y + stats.height}px`);
}

/** Lets go of every held key and of the sticks on a touch screen. */
function releaseKeys(): void {
  releaseHeldKeys();
  touch.cancel();
  touchButtons.release();
}

const adventureScreen = document.querySelector<HTMLElement>("#adventure")!;
const adventureText = adventureScreen.querySelector("p")!;
adventureText.textContent = ADVENTURE_TEXT;
/** "Choose your own adventure" after the first talk with the Wizard in Driftmoor; the progression board opens behind the black. */
function showAdventure(now: number): void {
  const shown = effects.adventure.visible(now);
  if (shown && adventureScreen.hidden) releaseKeys();
  adventureScreen.hidden = shown === null;
  if (shown) {
    adventureScreen.style.opacity = String(shown.black);
    adventureText.style.opacity = String(shown.text);
  }
  if (effects.adventure.boardOpens(now)) menu.open("progression");
}

/** Whether a screen of the game (shop, bank, inventory) lies over the chat box: then the box does not show. */
function chatCovered(): boolean {
  if (touchMode.on) return false; // there the player just opened it
  const rect = chatPanel.rect();
  if (!rect || rect.width === 0) return false;
  const xs = [rect.left + 1, rect.left + rect.width / 2, rect.right - 1];
  const ys = [rect.top + 1, rect.top + rect.height / 2, rect.bottom - 1];
  return xs.some((x) => ys.some((y) => mouse.coveredByPanel(x, y)));
}

/** A hint with the key it is about, or without on a touch screen: there a button does it. */
const hintText = (hint: string) => (touchMode.on ? hintAction(hint) : keys.text(hint));

/** What E (from the server), T and G do here. T teleports near a Wizard, once that is unlocked. */
function actionHints(me: BallState, balls: readonly BallState[]): ActionHint[] {
  const hints: ActionHint[] = session.actionHint ? [{ text: hintText(session.actionHint) }] : [];
  if (nearWizard(me, balls) && !session.newcomer && !dialog.isOpen()) hints.push({ text: hintText(TELEPORT_HINT), locked: !session.possessions?.teleportUnlocked });
  if (session.askedToTrade !== null) hints.push({ text: hintText(`Press {trade} to trade with ${session.askedToTrade}`) });
  // The worn letters of an old stone: the first line goes on top.
  const inscription = inscriptionNear(session.drawnMap!, me.x, me.y);
  for (const text of [...(inscription ?? [])].reverse()) hints.push({ text });
  return hints;
}

function frame() {
  showAdventure(performance.now());
  goalPopups.update(performance.now());
  // The chat box is on the page, over the canvas: only in the game, and not under a screen of the game.
  chatPanel.place(canvas.clientWidth, canvas.clientHeight);
  chatPanel.show(session.myId !== null, chatCovered());
  if (session.myId && session.mapId && session.shownMapId) {
    const now = performance.now();
    const shownMap = session.drawnMap!;
    document.body.classList.toggle("in-solo-arena", session.shownArena !== null || session.crewJob !== null);
    leaveCrew.update(session.crewJob !== null, now);
    const arenaView = session.stillCamera(screenSize());
    viewZoom.fit(screenSize());
    viewZoom.update(now);
    // Movement steps up to now, with the keys held: moved here right away and sent to the server.
    if (session.fallen) session.stepBatcher.clear();
    else for (const msg of session.stepBatcher.add(session.predictor.update(now), now)) send(msg);
    const cameraAt = freeCamera.update(now, shownMap);
    if (cameraAt) send({ type: "camera", ...cameraAt });
    // Other balls are drawn a bit in the past (smooth); the own ball where it is predicted now.
    // In some crew jobs the server moves it: then it is drawn like the others.
    const predicted = session.crewJob && CREW_INFO[session.crewJob].driven ? null : session.predictor.position(now);
    const shownTime = effects.snapshots.timeAt(now) ?? 0;
    const balls = effects.snapshots
      .sample(shownTime)
      .map((b) => (b.id === session.myId && predicted ? { ...b, ...predicted } : b));
    // Bullets are drawn at the same time as the balls, so a bullet reaches a player on screen.
    const bulletPositions = effects.bullets.positions(shownTime);
    const flying = effects.projectiles.visible(shownTime);
    shownBalls = balls;
    mouse.update(now);
    touch.update(now);
    itemMenu.update();
    playerMenu.update(balls);
    effects.healthBars.update(now, balls);
    const me = balls.find((p) => p.id === session.myId) ?? session.fallen;
    const dragged = mouse.dragged();
    canvas.style.cursor = mouse.cursor(me !== null);
    // Sounds are heard around the middle of the screen: the own ball, or the free camera.
    const heardFrom = freeCamera.position ?? me;
    if (heardFrom) sounds.flush({ x: heardFrom.x, y: heardFrom.y, ...normalView(screenSize()) }, now);
    // Also when the free camera is far from the own ball.
    worldMap.update(session.whereabouts(now), session.quests);
    if (me) {
      effects.xpBars.update(now, me.elementXp);
      effects.xpPopup.update(now, me.elementXp);
      if (me.styleXp) effects.levelUps.update(now, styleLevels(me.styleXp));
      const { x, y } = session.shownArena ? SOLO_PLACES[session.shownArena] : (session.crewJob && session.crewHome) || me;
      effects.zoneTitle.update(now, placeNameAt(session.mapId, x, y));
      for (const window of talkWindows) window.update(me, balls);
      if (touchMode.on) updateTouchButtons(me, balls, now);
      if (arena.isOpen() && !nearArenaBoard(session.mapId, me)) arena.close();
      if (bonePit.isOpen() && (session.shownArena || Math.hypot(me.x - SOLO_PLACES.bones.x, me.y - SOLO_PLACES.bones.y) > SOLO_PLACES.bones.radius + JOB_LEAVE_RANGE)) bonePit.close();
    }
    const scene = session.shownArena && effects.scenes.at(shownTime);
    const crew = session.crewJob && effects.crew.at(shownTime);
    if (crew) sounds.add(...effects.crewSounds.update(crew.scene, session.myId));
    sounds.add(...effects.hiddenTick.update(shownMap, me ?? null, now));
    if (scene) sounds.add(...effects.soloSounds.update(scene, shownTime));
    render(
      canvas,
      shownMap,
      arenaView ? arenaView.zoom : viewZoom.on(shownMap),
      balls,
      bulletPositions,
      session.myId,
      (id) => effects.healthBars.alpha(id, now),
      (element) => effects.xpBars.alpha(element, now),
      effects.levelUps.visible(now),
      inspect.active,
      now,
      session.predictor.facing(),
      {
        inventory:
          inventoryScreen.open && session.possessions
            ? { view: inventoryScreen.view, possessions: session.possessions, xp: me?.styleXp ?? null, active: me ? { element: me.element, style: me.style } : null, dragged, offered: trade.offered(), chosen: forgeSlots() }
            : null,
        solo: crew ? new CrewPicture(crew, balls, session.myId, shownTime) : scene ? new SoloPicture(scene, balls, me ?? null, shownTime) : null,
        projectiles: flying,
        shooters: effects.projectiles.shooters(shownTime),
        sticks: touch.visible(),
        swings: effects.swings.visible(now, shownTime, session.myId),
        potionCooldown: effects.potionCooldown.visible(now),
        zoneTitle: session.crewJob ? null : effects.zoneTitle.visible(now),
        quest: session.quests.find((q) => q.id === "fortyPaces") ?? null,
        wall: session.shownMap()?.bounds ?? null,
        noSpells: session.newcomer !== undefined || session.crewJob !== null,
        noStyles: session.crewJob !== null,
        black: effects.screenFade.alpha(now),
        notice: effects.notice.visible(now),
        coinPopups: effects.coinPopups.visible(now),
        damage: effects.damagePopups.visible(shownTime, balls),
        xpPopup: effects.xpPopup.visible(now),
        // With the shop open E closes it, and while typing E and T are letters.
        hints: freeCamera.on || talkWindows.some((window) => window.open) || board.isOpen() || arena.isOpen() || bonePit.isOpen() || trade.isOpen() || chatPanel.typing || session.fallen || !me ? [] : actionHints(me, balls),
        speech: effects.speech.visible(now),
        shop: shop.open ? session.possessions : null,
        bank: mouse.openBank(),
        bankPage: mouse.bankPage,
        dragged,
        store: store.open,
        forge: forge.open && session.possessions ? forgeView(session.possessions.inventory, forgeSlots()!) : null,
        // No tooltip while dragging an item, or on a touch screen: there an item has a menu.
        mouse: dragged || touchMode.on ? null : mouse.at,
        fallen: session.fallen,
        camera: arenaView ?? freeCamera.position,
        unlocking: (element) => effects.spellUnlocks.phase(element, now),
        work: session.work,
        job: session.ownJob,
        bounty: session.ownBounty,
        jobStartedAt: session.ownJobStartedAt,
      },
    );
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
