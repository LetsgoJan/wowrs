import "./style.css";
import {
  JOIN_ERROR_TEXT,
  MAPS,
  TELEPORT_HINT,
  placeNameAt,
  type MapId,
  parseServerMessage,
  StateReceiver,
  isFriendReply,
  type ClientMessage,
  type MoveInput,
  type PlayerPossessions,
  type BallState,
  CHAT_MAX_LENGTH,
  BATTLE_MAP,
  STARTING_ZONE_MAP,
  TRIAL_DEATH_TEXT,
  TRIANGLE_TEXT,
  mapForNewcomer,
  type GameMap,
  type NewcomerStep,
  type PrivateBattle,
  isUsable,
  moveItem,
  type ItemType,
  notForSale,
  BOUNTIES_DONE,
  type Bounty,
  type JobView,
  type QuestView,
  type WorkState,
  type BoardReply,
  type AdminReply,
  unlockedPets,
  styleLevels,
  emptyStyleXp,
} from "@wowrs/shared";
import { Aiming, screenToWorld } from "./aiming";
import { ProjectileView } from "./projectiles";
import { SwingView } from "./swings";
import { ViewZoom } from "./viewZoom";
import { spellAt, styleButtonAt } from "./elementBar";
import { restartsClock } from "./jobViews/common";
import { InventoryScreen, equipmentSlotAt, insideInventory, slotAt, tabAt } from "./inventoryScreen";
import { InventoryDrag, type ItemPlace, type ItemSlots } from "./inventoryDrag";
import { PotionCooldown } from "./potionCooldown";
import { ScreenFade } from "./screenFade";
import { DamagePopups, XpPopup } from "./hitPopups";
import { CoinPopups, Notice } from "./jobFeedback";
import { SpeechBubbles } from "./speechBubbles";
import { Synth } from "./audio/synth";
import { SOUNDS } from "./audio/sounds";
import { Soundscape } from "./audio/soundscape";
import { BattlePart } from "./audio/tuneChoice";
import { loadVolumes, saveVolumes } from "./audio/volumes";
import { Menu } from "./menu";
import type { Whereabouts } from "./worldMap";
import { WorldMapWindow } from "./worldMapWindow";
import { SoundPlayer } from "./audio/player";
import { BulletSounds, ballSounds, inventorySounds, jobSounds, shopSounds, workSounds } from "./audio/soundEvents";
import { listenToKeyboard } from "./input";
import { element } from "./dom";
import { styleTriangle } from "./helpPictures";
import { keys, loadKeyboardLayout } from "./keyBindings";
import { ChatBox } from "./chatBox";
import { ChatPanel } from "./chatPanel";
import { SpellUnlocks, unlockedAtAltar } from "./spellUnlock";
import type { ActionHint } from "./actionHint";
import { ShopScreen, articleAt, insideShop, nearWizard } from "./shopScreen";
import { BankScreen, bankTarget, nearBanker } from "./bankScreen";
import { StoreScreen, nearShopkeeper, storeTarget } from "./storeScreen";
import { HealthBarFader } from "./healthBar";
import { XpBarFader } from "./xpBar";
import { LevelUpPopups } from "./levelUpPopups";
import { InspectMode } from "./inspect";
import { serverUrl } from "./serverUrl";
import { ZoneTitle } from "./zoneTitle";
import { SnapshotBuffer } from "./interpolation";
import { render } from "./render";
import { BulletView } from "./bullets";
import { Predictor } from "./prediction";
import { FreeCamera } from "./freeCamera";
import { StepBatcher } from "./stepBatcher";
import { TitleScreen } from "./titleScreen";
import { GuestPanel } from "./guestPanel";
import { TutorialPanel } from "./tutorialPanel";
import { AccountTab } from "./accountTab";
import { loadGuest, saveGuest, type SavedGuest } from "./guestAccount";
import { DialogPanel, QuestLog } from "./questPanels";
import { FirstStartGuide } from "./firstStart";
import { BoardWindow } from "./boardWindow";
import { AdminWindow } from "./adminWindow";
import { ArenaWindow } from "./arenaWindow";
import { nearArenaBoard } from "./arenaText";
import { LeaderboardWindow } from "./leaderboardWindow";
import { FriendsWindow } from "./friendsWindow";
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
setGuest(loadGuest(() => localStorage));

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
let myId: string | null = null;
/** The map the player is on (from the server's state). */
let mapId: MapId | null = null;
/** How far the camera is zoomed in, with the mouse wheel. */
const viewZoom = new ViewZoom();
/** The private battle the own player is in, or null. */
let inPrivate: PrivateBattle | null = null;
/** The first steps a new character is in (see Start of the game in docs/DESIGN.md); undefined once they are done. */
let newcomer: NewcomerStep | undefined;

/** The map the own player walks on, with a wall around what it cannot leave: a private battle, or the starting zone. */
function walkingMap(): GameMap | null {
  if (inPrivate) return inPrivate === "trial" ? STARTING_ZONE_MAP : BATTLE_MAP;
  return mapId && mapForNewcomer(MAPS[mapId], newcomer);
}

/** Predicts the own ball, so moving responds right away (new for every connection). */
let predictor = new Predictor();
// The free camera of a developer (see Free camera in docs/DESIGN.md): while it is on, the movement keys move it.
const freeCamera = new FreeCamera();
const NO_KEYS: MoveInput = { up: false, down: false, left: false, right: false };
let stepBatcher = new StepBatcher();
const snapshots = new SnapshotBuffer();
const healthBars = new HealthBarFader();
const xpBars = new XpBarFader();
const levelUps = new LevelUpPopups();
const spellUnlocks = new SpellUnlocks();
const zoneTitle = new ZoneTitle();
const bullets = new BulletView();
// Projectiles of ranged and magic, and shooting them with the mouse (see Combat styles in docs/DESIGN.md).
const projectiles = new ProjectileView();
const swings = new SwingView();
const aiming = new Aiming();
const inventoryScreen = new InventoryScreen();
const inventoryDrag = new InventoryDrag();
const potionCooldown = new PotionCooldown();
const notice = new Notice();
const screenFade = new ScreenFade();
const coinPopups = new CoinPopups();
const damagePopups = new DamagePopups();
const xpPopup = new XpPopup();
const speech = new SpeechBubbles();
/** The own coins and inventory (from the server; null until it told us). */
let possessions: PlayerPossessions | null = null;
/** The job the own player is doing (from the server), and what everybody sees of the jobs on this map. */
let ownJob: JobView | null = null;
let ownBounty: Bounty | null = null;
/** The quests of the own player (from the server). */
let quests: QuestView[] = [];
/** When (performance.now()) the own job started. */
let ownJobStartedAt = 0;
let work: WorkState | null = null;
/** What the action key does here (from the server), e.g. "Press {action} to talk", or null. */
let actionHint: string | null = null;

// Sound effects (see Audio in docs/DESIGN.md), found by comparing each new state with the last one.
const volumes = loadVolumes(() => localStorage);
const synth = new Synth(volumes);
const sounds = new SoundPlayer(synth);
// Browsers only play sound after a click or a key: the first one, anywhere, starts the music.
for (const type of ["pointerup", "keydown"]) window.addEventListener(type, () => synth.start(), { once: true });
/** The own ball as it was when the player died, until it respawns: the view stays there. */
let fallen: BallState | null = null;
const battlePart = new BattlePart();
/** Plays the music, by where the own ball is and its battle. */
new Soundscape(synth, () => {
  const me = lastBalls?.find((b) => b.id === myId) ?? fallen;
  return me && mapId ? { mapId, x: me.x, y: me.y, battle: battlePart.current } : null;
});
const bulletSounds = new BulletSounds();
let lastBalls: BallState[] | null = null;
/** The server said the own job attempt succeeded (it says so just before the job ends). */
let jobRewarded = false;
/** A dropped item since the last "you" message (so dropping a potion makes no gulp). */
let droppedItem = false;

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
  onLeaderboardOpen: () => leaderboard.opened(myId !== null),
  onMapOpen: () => worldMap.opened(whereabouts(), quests),
  onFriendsOpen: () => friends.opened(myId !== null),
  onFriendsClose: () => friends.closed(),
});
// The map (in the menu).
const worldMap = new WorldMapWindow(() => send({ type: "mapPlayers" }));

// The leaderboard (in the menu).
const leaderboard = new LeaderboardWindow((message) => send(message));

// Friends and their messages (in the menu).
const friends = new FriendsWindow({
  send: (message) => send(message),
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

// What shows over the game when the player died: a button to respawn.
const deathScreen = document.querySelector<HTMLElement>("#death")!;
/** Who died in the battle with the Wizard of the starting zone also gets the combat triangle explained again. */
const trialDeath = document.querySelector<HTMLElement>("#trial-death")!;
const respawnButton = document.querySelector<HTMLButtonElement>("#respawn")!;
respawnButton.addEventListener("click", () => {
  respawnButton.disabled = true; // until the server answers
  synth.play(SOUNDS.uiClick);
  send({ type: "respawn" });
});

function showDeath(): void {
  const me = lastBalls?.find((b) => b.id === myId);
  fallen = me ? { ...me, ...predictor.position(performance.now()), health: 0, recall: undefined } : null;
  shop.open = false;
  bank.open = false;
  store.open = false;
  board.close();
  arena.close();
  dialog.show(null);
  ownJob = null;
  actionHint = null;
  trialDeath.hidden = inPrivate !== "trial";
  if (!trialDeath.hidden) {
    trialDeath.replaceChildren(element("p", "advice", TRIAL_DEATH_TEXT), styleTriangle(210), element("p", "", keys.text(TRIANGLE_TEXT)));
  }
  respawnButton.disabled = false;
  deathScreen.hidden = false;
}

function hideDeath(): void {
  fallen = null;
  deathScreen.hidden = true;
}

// The Wizard's shop: opened by the server (E at a Wizard); E, Escape or walking away closes it.
const shop = new ShopScreen();

function closeShop(): void {
  if (!shop.open) return;
  shop.open = false;
  sounds.add({ sound: "uiClick" });
}

// The bank: opened by the server (the Banker); E, Escape or walking away closes it.
const bank = new BankScreen();

function closeBank(): void {
  if (!bank.open) return;
  bank.open = false;
  sounds.add({ sound: "uiClick" });
}

// The General Store: opened by the server (the Shopkeeper); E, Escape or walking away closes it.
const store = new StoreScreen();

function closeStore(): void {
  if (!store.open) return;
  store.open = false;
  sounds.add({ sound: "uiClick" });
}

/** The bank of the own player while its window is open, or null. */
const openBank = () => (bank.open ? (possessions?.bank ?? null) : null);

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

// Inspect mode (hold I): shows all levels and stats. Leaving it dismisses
// XP bars and level up popups.
const inspect = new InspectMode();
inspect.onExit(() => {
  xpBars.dismiss();
  levelUps.dismiss();
});

function send(msg: ClientMessage): void {
  if (socket?.readyState === WebSocket.OPEN && myId) socket.send(JSON.stringify(msg));
}

/** Tells the server how large the screen is: it sends only what is near it. */
function sendView(): void {
  if (canvas.clientWidth > 0 && canvas.clientHeight > 0) send({ type: "view", width: canvas.clientWidth, height: canvas.clientHeight });
}
window.addEventListener("resize", sendView);

/** Back to the title screen, with a message; on the view it was on or another one. */
function showTitle(message: string, view?: "menu" | "login"): void {
  socket = null;
  myId = null;
  snapshots.clear();
  healthBars.clear();
  xpBars.clear();
  levelUps.clear();
  zoneTitle.clear();
  spellUnlocks.clear();
  bullets.clear();
  projectiles.clear();
  swings.clear();
  damagePopups.clear();
  stopShooting();
  inspect.reset();
  inventoryScreen.reset();
  inventoryDrag.cancel();
  potionCooldown.clear();
  screenFade.clear();
  notice.clear();
  coinPopups.clear();
  xpPopup.clear();
  speech.clear();
  chatBox.clear();
  chatPanel.showLines();
  shop.reset();
  bank.reset();
  store.reset();
  board.reset();
  arena.close();
  admin.reset();
  friends.reset();
  dialog.show(null);
  questLog.reset();
  quests = [];
  droppedItem = false;
  closeChat();
  possessions = null;
  canvas.style.cursor = "";
  ownJob = null;
  ownBounty = null;
  bounties.update(null);
  actionHint = null;
  work = null;
  lastBalls = null;
  jobRewarded = false;
  bulletSounds.clear();
  hideDeath();
  guestPanel.reset();
  tutorialPanel.reset();
  newcomer = undefined;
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
    const received = parseServerMessage(String(event.data));
    if (!received) return;
    const msg = received.type === "state" ? states.receive(received) : received;
    if (msg.type === "joined") {
      myId = msg.id;
      mapId = null;
      predictor = new Predictor(); // a new ball on the server: its steps start at 1
      stepBatcher = new StepBatcher();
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
      notice.show(`Your progress is saved, ${msg.name}.`, performance.now());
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
    } else if (msg.type === "died") {
      screenFade.clear();
      sounds.add({ sound: "death" });
      showDeath();
    } else if (msg.type === "respawned") {
      hideDeath();
      potionCooldown.clear(); // a new ball has no cooldown
      mapId = null; // start fresh, also on the same map
      predictor = new Predictor(); // a new ball on the server: its steps start at 1
      stepBatcher = new StepBatcher();
      releaseKeys(); // a key that is still held comes back by itself
    } else if (msg.type === "you") {
      const next = { coins: msg.coins, inventory: msg.inventory, equipment: msg.equipment, teleportUnlocked: msg.teleportUnlocked, scrollBought: msg.scrollBought, bank: msg.bank };
      sounds.add(
        ...inventorySounds(possessions?.inventory ?? null, msg.inventory),
        ...jobSounds(ownJob, msg.job, jobRewarded),
        ...shopSounds(possessions, next, droppedItem),
      );
      jobRewarded = false;
      droppedItem = false;
      possessions = next;
      if (msg.job && restartsClock(ownJob, msg.job)) ownJobStartedAt = performance.now();
      ownJob = msg.job;
      ownBounty = msg.bounty ?? null;
      bounties.update(ownBounty);
    } else if (msg.type === "hint") {
      actionHint = msg.text;
    } else if (msg.type === "notice") {
      notice.show(msg.text, performance.now());
      sounds.add({ sound: "buzz" });
    } else if (msg.type === "fade") {
      screenFade.start(performance.now());
    } else if (msg.type === "potionCooldown") {
      potionCooldown.start(msg.ms, performance.now());
    } else if (msg.type === "speech") {
      speech.show(msg.npcId, keys.text(msg.text), performance.now());
      sounds.add({ sound: "murmur" });
    } else if (msg.type === "questNews") {
      notice.show(msg.text, performance.now());
      sounds.add({ sound: "chime" });
    } else if (msg.type === "tutorial") {
      tutorialPanel.update(msg.tutorial);
      const before = walkingMap();
      newcomer = msg.tutorial.newcomer;
      const after = walkingMap();
      if (after && after !== before) predictor.changeWall(after); // the wall of the starting zone is there, or gone
    } else if (msg.type === "quests") {
      quests = msg.quests;
      tutorialPanel.setQuestStarted(quests.length > 0);
      questLog.update(quests);
    } else if (msg.type === "dialog") {
      if (msg.dialog) sounds.add({ sound: "murmur" });
      dialog.show(msg.dialog);
    } else if (msg.type === "coins") {
      coinPopups.add(msg.coins, performance.now());
      sounds.add({ sound: "coins" });
    } else if (msg.type === "chatHistory") {
      chatBox.history(msg.lines);
      chatPanel.showLines();
    } else if (msg.type === "chat") {
      const { line } = msg;
      chatPanel.added(line, chatBox.add(line));
      if (line.kind === "player") {
        speech.show(line.senderId, line.text, performance.now());
        if (line.senderId !== myId) sounds.add({ sound: "chatTick" });
      }
    } else if (msg.type === "bank") {
      bank.open = true;
      inventoryScreen.openInventory();
      sounds.add({ sound: "uiClick" });
    } else if (msg.type === "arenaBoard") {
      menu.close();
      if (questLog.isOpen()) questLog.toggle();
      arena.open();
      sounds.add({ sound: "uiClick" });
    } else if (msg.type === "arenaInfo") {
      arena.receive(msg, lastBalls?.find((b) => b.id === myId)?.name ?? null);
    } else if (msg.type === "store") {
      store.open = true;
      inventoryScreen.openInventory();
      sounds.add({ sound: "uiClick" });
    } else if (msg.type === "shop") {
      shop.open = true;
      inventoryScreen.openInventory();
      sounds.add({ sound: "uiClick" });
    } else if (isAdminReply(msg)) {
      admin.receive(msg);
    } else if (msg.type === "freeCamera") {
      const at = predictor.position(performance.now()) ?? lastBalls?.find((b) => b.id === myId);
      if (msg.on && at) freeCamera.start(at.x, at.y);
      else freeCamera.stop();
      predictor.setKeys(NO_KEYS);
      menu.showFreeCamera(freeCamera.on);
    } else if (msg.type === "mapPlayers") {
      worldMap.showPlayers(msg);
    } else if (msg.type === "leaderboard") {
      leaderboard.receive(msg);
    } else if (isFriendReply(msg)) {
      friends.receive(msg);
    } else if (isBoardReply(msg)) {
      if (msg.type === "board") {
        menu.close();
        if (questLog.isOpen()) questLog.toggle();
        sounds.add({ sound: "uiClick" });
      }
      board.receive(msg);
    } else if (msg.type === "jobReward") {
      jobRewarded = true;
    } else if (msg.type === "state") {
      const now = performance.now();
      if (msg.mapId !== mapId) {
        // Joined or teleported: start fresh on the new map.
        if (mapId !== null) sounds.add({ sound: "teleport" });
        lastBalls = null;
        bulletSounds.clear();
        mapId = msg.mapId;
        snapshots.clear();
        bullets.clear();
  projectiles.clear();
  swings.clear();
  damagePopups.clear();
  stopShooting();
        inPrivate = msg.private ?? null;
        predictor.changeMap(walkingMap()!);
      } else if (inPrivate !== (msg.private ?? null)) {
        // Into or out of a private battle: the same place, but other balls, another clock and a wall around it.
        screenFade.arrive(now);
        inPrivate = msg.private ?? null;
        predictor.changeMap(walkingMap()!);
        lastBalls = null;
        bulletSounds.clear();
        snapshots.clear();
        bullets.clear();
  projectiles.clear();
  swings.clear();
  damagePopups.clear();
  stopShooting();
      }
      const me = msg.balls.find((b) => b.id === myId);
      battlePart.update(inPrivate, msg.balls, mapId === "town" ? (me ?? fallen) : null);
      snapshots.push(msg.time, msg.balls, now);
      if (me) predictor.serverState(me, msg.balls, now, possessions?.equipment);
      if (me) {
        const levels = styleLevels(me.styleXp ?? emptyStyleXp());
        menu.allowPets(unlockedPets(levels).length > 0);
        pets.update(levels, me.pet ?? null);
      }
      bullets.receive(msg.time, msg.shots, msg.hits);
      projectiles.receive(msg.time, msg.projectiles, msg.projectileEnds);
      swings.receive(now, msg.swings);
      damagePopups.receive(msg.damage);
      spellUnlocks.serverState(me, now);
      for (const element of unlockedAtAltar(lastBalls, msg.balls, myId)) spellUnlocks.start(element, now);
      sounds.add(...ballSounds(lastBalls, msg.balls, myId), ...workSounds(lastBalls ? work : null, msg.work), ...bulletSounds.receive(msg.shots, msg.hits));
      lastBalls = msg.balls;
      work = msg.work;
    }
  });
  ws.addEventListener("close", () => {
    if (socket !== ws) return;
    if (myId) showTitle("Lost connection to the server.", backTo);
    else showTitle("Cannot reach the server.");
    waitForUpdate(backTo);
  });
}

const releaseKeys = listenToKeyboard({
  onMove: (input) => (freeCamera.on ? freeCamera.setKeys(input) : predictor.setKeys(input)),
  onElement: (element) => send({ type: "setElement", element }),
  onStyle: (style) => send({ type: "setStyle", style }),
  onTeleport: () => send({ type: "teleport" }),
  onRecall: () => send({ type: "recall" }),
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
    if (pressed && shop.open) {
      closeShop();
      return;
    }
    if (pressed && bank.open) {
      closeBank();
      return;
    }
    if (pressed && store.open) {
      closeStore();
      return;
    }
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
    else {
      closeShop();
      closeBank();
      closeStore();
    }
  },
  onQuestLog: () => questLog.toggle(),
  onAnswer: (number) => dialog.isOpen() && dialog.choose(number - 1),
  onInventory: () => {
    inventoryScreen.toggle();
    sounds.add({ sound: "uiClick" });
  },
  onInspectStart: () => inspect.press(performance.now()),
  onInspectEnd: () => inspect.release(performance.now()),
  onChatOpen: () => openChat(),
}, keys, () => myId !== null && !firstStart.isActive());

void loadKeyboardLayout();

// Where the mouse is over the game, for the tooltips of items.
let mouse: { x: number; y: number } | null = null;
canvas.addEventListener("mousemove", (e) => {
  mouse = { x: e.offsetX, y: e.offsetY };
  inventoryDrag.move(mouse);
});
canvas.addEventListener("mouseleave", () => {
  mouse = null;
});
// The wheel over the game zooms; over the chat and the windows it scrolls those. With Ctrl it is the browser's own zoom.
canvas.addEventListener("wheel", (e) => {
  if (e.ctrlKey || !mapId) return;
  e.preventDefault();
  viewZoom.wheel(MAPS[mapId], e.deltaY, e.deltaMode);
}, { passive: false });

/** Is the open shop, bank or inventory screen at this point of the screen? They lie over the spells and the chat. */
function coveredByPanel(x: number, y: number): boolean {
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const own = openBank();
  return (shop.open && insideShop(w, h, x, y)) || (own !== null && bankTarget(w, h, own, x, y) !== null) || (store.open && storeTarget(w, h, x, y) !== null) || (inventoryScreen.open && insideInventory(w, h, x, y));
}

/** Whether a screen of the game (shop, bank, inventory) lies over the chat box: then the box does not show. */
function chatCovered(): boolean {
  const rect = chatPanel.rect();
  if (!rect || rect.width === 0) return false;
  const xs = [rect.left + 1, rect.left + rect.width / 2, rect.right - 1];
  const ys = [rect.top + 1, rect.top + rect.height / 2, rect.bottom - 1];
  return xs.some((x) => ys.some((y) => coveredByPanel(x, y)));
}

/** The point of the world under a point of the screen (the camera follows the own ball), or null. */
function worldPoint(x: number, y: number, now: number): { x: number; y: number } | null {
  const me = predictor.position(now);
  if (!me || !mapId) return null;
  return screenToWorld({ x, y }, { width: canvas.clientWidth, height: canvas.clientHeight }, me, viewZoom.on(MAPS[mapId]));
}

/** Lets go of the mouse button for shooting or swinging, if it was held. */
function stopShooting(): void {
  const msg = aiming.release();
  if (msg) send(msg);
}
window.addEventListener("mouseup", (e) => {
  if (e.button === 0) stopShooting();
  releaseItem(e.button, e.target === canvas ? { x: e.offsetX, y: e.offsetY } : null, e.shiftKey);
});
window.addEventListener("blur", () => {
  stopShooting();
  inventoryDrag.cancel();
});

/** The spell at a point of the screen that a click casts, or null. */
function clickableSpell(x: number, y: number): ReturnType<typeof spellAt> {
  if (!possessions || fallen || newcomer || coveredByPanel(x, y)) return null;
  return spellAt(canvas.clientWidth, canvas.clientHeight, x, y);
}

// A click on a spell does the same as its key. A click on a shop article buys one; a press on an inventory or bank
// slot starts a click or a drag (see releaseItem), Shift + click in the inventory drops its item; a click on a worn item takes it off.
canvas.addEventListener("mousedown", (e) => {
  if (!possessions || fallen) return;
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  if (shop.open && insideShop(w, h, e.offsetX, e.offsetY)) {
    const article = articleAt(w, h, e.offsetX, e.offsetY);
    if (article && !notForSale(article.item, { ...possessions, questDone: quests.some((q) => q.id === "fortyPaces" && q.done) })) send({ type: "buy", item: article.item });
    return;
  }
  const ownBank = openBank();
  const inBank = ownBank ? bankTarget(w, h, ownBank, e.offsetX, e.offsetY) : null;
  if (ownBank && inBank) {
    if (inBank === "depositAll") send({ type: "bankDepositAll" });
    else if (inBank !== "panel") {
      const stack = ownBank[inBank.slot];
      if (stack) inventoryDrag.press({ in: "bank", slot: inBank.slot }, stack.item, { x: e.offsetX, y: e.offsetY }, e.button);
    }
    return;
  }
  const inStore = store.open ? storeTarget(w, h, e.offsetX, e.offsetY) : null;
  if (inStore) {
    if (inStore === "sellAll") send({ type: "storeSellAll" });
    return;
  }
  const spell = e.button === 0 ? clickableSpell(e.offsetX, e.offsetY) : null;
  if (spell) {
    send(spell === "recall" ? { type: "recall" } : { type: "setElement", element: spell });
    return;
  }
  const style = e.button === 0 && !coveredByPanel(e.offsetX, e.offsetY) ? styleButtonAt(w, h, e.offsetX, e.offsetY) : null;
  if (style) {
    send({ type: "setStyle", style });
    return;
  }
  // Anywhere else on the game: hold the button to shoot or swing there.
  if (e.button === 0 && !coveredByPanel(e.offsetX, e.offsetY) && !freeCamera.on) {
    const at = worldPoint(e.offsetX, e.offsetY, performance.now());
    if (at) send(aiming.press(performance.now(), at));
    return;
  }
  if (!inventoryScreen.open) return;
  const tab = tabAt(w, h, e.offsetX, e.offsetY);
  if (tab) {
    inventoryScreen.view = tab;
    sounds.add({ sound: "uiClick" });
    return;
  }
  if (inventoryScreen.view === "equipment") {
    const worn = equipmentSlotAt(w, h, e.offsetX, e.offsetY);
    if (worn && possessions.equipment[worn]) send({ type: "unequip", slot: worn });
    return;
  }
  if (inventoryScreen.view !== "inventory") return;
  const slot = slotAt(w, h, e.offsetX, e.offsetY);
  const item = slot === null ? null : possessions.inventory[slot];
  if (slot === null || !item) return;
  if (e.shiftKey) {
    send({ type: "dropItem", slot });
    droppedItem = true;
    sounds.add({ sound: "thud" });
  } else {
    // What it does is decided when the button is let go: a click, or dragging the item to another slot.
    inventoryDrag.press({ in: "inventory", slot }, item, { x: e.offsetX, y: e.offsetY }, e.button);
  }
});

/** The slots that items can be dragged from now: the open bank, and the inventory while it shows. */
const itemSlots = (): ItemSlots | null => (possessions ? { inventory: inventoryShown() ? possessions.inventory : [], bank: openBank() } : null);
const inventoryShown = () => inventoryScreen.open && inventoryScreen.view === "inventory";

/** The slot of the open bank or inventory at this point of the game, or null. The bank lies on top. */
function itemPlaceAt(x: number, y: number): ItemPlace | null {
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const own = openBank();
  const inBank = own && bankTarget(w, h, own, x, y);
  if (inBank) return typeof inBank === "object" ? { in: "bank", slot: inBank.slot } : null;
  const slot = inventoryShown() ? slotAt(w, h, x, y) : null;
  return slot === null ? null : { in: "inventory", slot };
}

/** Lets go of an item of the inventory or the bank, at this point of the game (null: outside it): a click on it, or it was dragged to another slot. */
function releaseItem(button: number, at: { x: number; y: number } | null, shift: boolean): void {
  const slots = itemSlots();
  if (!possessions || !slots || fallen) {
    inventoryDrag.cancel();
    return;
  }
  if (at) inventoryDrag.move(at);
  const result = inventoryDrag.release(slots, at && itemPlaceAt(at.x, at.y), button);
  if (!result) return;
  if (result.type === "click") {
    if (result.at.in === "bank") send({ type: "bankWithdraw", slot: result.at.slot, all: shift });
    else clickItem(result.at.slot, possessions.inventory[result.at.slot]);
    return;
  }
  const { from, to } = result;
  if (from.in !== to.in) {
    if (to.in === "bank") send({ type: "bankDeposit", slot: from.slot, to: to.slot });
    else send({ type: "bankWithdraw", slot: from.slot, to: to.slot, all: shift });
    return;
  }
  // Shown right away; the server does the same and sends its inventory and bank.
  if (from.in === "bank") {
    const moved = [...(possessions.bank ?? [])];
    if (!moveItem(moved, from.slot, to.slot)) return;
    possessions = { ...possessions, bank: moved };
    send({ type: "bankMove", from: from.slot, to: to.slot });
    return;
  }
  const inventory = [...possessions.inventory];
  if (!moveItem(inventory, from.slot, to.slot)) return;
  possessions = { ...possessions, inventory };
  send({ type: "moveItem", from: from.slot, to: to.slot });
}

/** A click on an item in the inventory (without Shift). */
function clickItem(slot: number, item: ItemType | null): void {
  // With the store open it sells the item, with the bank open it goes into the bank (the server says so when it cannot).
  if (store.open) send({ type: "storeSell", slot });
  else if (openBank()) send({ type: "bankDeposit", slot });
  else if (item && isUsable(item)) send({ type: "useItem", slot });
}

/** What E (from the server) and T do here. T teleports near a Wizard, once that is unlocked. */
function actionHints(me: BallState, balls: readonly BallState[]): ActionHint[] {
  const hints: ActionHint[] = actionHint ? [{ text: keys.text(actionHint) }] : [];
  if (nearWizard(me, balls) && !newcomer && !dialog.isOpen()) hints.push({ text: keys.text(TELEPORT_HINT), locked: !possessions?.teleportUnlocked });
  return hints;
}

/** Where the player is (dead: where it died), or null outside the game. */
function whereabouts(): Whereabouts | null {
  const at = fallen ?? predictor.position(performance.now()) ?? lastBalls?.find((b) => b.id === myId);
  return myId && mapId && at ? { mapId, x: at.x, y: at.y } : null;
}

function frame() {
  // The chat box is on the page, over the canvas: only in the game, and not under a screen of the game.
  chatPanel.place(canvas.clientWidth, canvas.clientHeight);
  chatPanel.show(myId !== null, chatCovered());
  if (myId && mapId) {
    const now = performance.now();
    viewZoom.update(now);
    // Movement steps up to now, with the keys held: moved here right away and sent to the server.
    if (fallen) stepBatcher.clear();
    else for (const msg of stepBatcher.add(predictor.update(now), now)) send(msg);
    const cameraAt = freeCamera.update(now, MAPS[mapId]);
    if (cameraAt) send({ type: "camera", ...cameraAt });
    // Other balls are drawn a bit in the past (smooth); the own ball where it is predicted now.
    const predicted = predictor.position(now);
    const shownTime = snapshots.timeAt(now) ?? 0;
    const balls = snapshots
      .sample(shownTime)
      .map((b) => (b.id === myId && predicted ? { ...b, ...predicted } : b));
    // Bullets are drawn at the same time as the balls, so a bullet reaches a player on screen.
    const bulletPositions = bullets.positions(shownTime);
    const flying = projectiles.visible(shownTime);
    // While the button is held, the server follows the mouse (also when only the camera moves).
    if (fallen) stopShooting();
    else if (aiming.shooting) {
      const msg = aiming.update(now, mouse ? worldPoint(mouse.x, mouse.y, now) : null);
      if (msg) send(msg);
    }
    healthBars.update(now, balls);
    const me = balls.find((p) => p.id === myId) ?? fallen;
    if (fallen) inventoryDrag.cancel();
    const slots = itemSlots();
    const dragged = slots && inventoryDrag.dragged(slots);
    const onTab = mouse && inventoryScreen.open && !fallen && tabAt(canvas.clientWidth, canvas.clientHeight, mouse.x, mouse.y);
    const onButton = mouse && (onTab || clickableSpell(mouse.x, mouse.y) || (!coveredByPanel(mouse.x, mouse.y) && styleButtonAt(canvas.clientWidth, canvas.clientHeight, mouse.x, mouse.y)));
    const aimsHere = mouse && me && !coveredByPanel(mouse.x, mouse.y);
    canvas.style.cursor = dragged ? "grabbing" : onButton ? "pointer" : aimsHere ? "crosshair" : "";
    // Sounds are heard around the own ball, which is the middle of the screen.
    if (me) sounds.flush({ x: me.x, y: me.y, width: canvas.clientWidth, height: canvas.clientHeight }, now);
    if (me) {
      xpBars.update(now, me.elementXp);
      xpPopup.update(now, me.elementXp);
      if (me.styleXp) levelUps.update(now, styleLevels(me.styleXp));
      zoneTitle.update(now, placeNameAt(mapId, me.x, me.y));
      worldMap.update({ mapId, x: me.x, y: me.y }, quests);
      if (shop.open && !nearWizard(me, balls)) closeShop();
      if (bank.open && !nearBanker(me, balls)) closeBank();
      if (store.open && !nearShopkeeper(me, balls)) closeStore();
      if (arena.isOpen() && !nearArenaBoard(mapId, me)) arena.close();
    }
    render(
      canvas,
      MAPS[mapId],
      viewZoom.on(MAPS[mapId]),
      balls,
      bulletPositions,
      myId,
      (id) => healthBars.alpha(id, now),
      (element) => xpBars.alpha(element, now),
      levelUps.visible(now),
      inspect.active,
      now,
      predictor.facing(),
      {
        inventory:
          inventoryScreen.open && possessions
            ? { view: inventoryScreen.view, possessions, xp: me?.styleXp ?? null, active: me ? { element: me.element, style: me.style } : null, dragged }
            : null,
        projectiles: flying,
        swings: swings.visible(now, shownTime, myId),
        potionCooldown: potionCooldown.visible(now),
        zoneTitle: zoneTitle.visible(now),
        quest: quests.find((q) => q.id === "fortyPaces") ?? null,
        wall: walkingMap()?.bounds ?? null,
        noSpells: newcomer !== undefined,
        black: screenFade.alpha(now),
        notice: notice.visible(now),
        coinPopups: coinPopups.visible(now),
        damage: damagePopups.visible(shownTime, balls),
        xpPopup: xpPopup.visible(now),
        // With the shop open E closes it, and while typing E and T are letters.
        hints: freeCamera.on || shop.open || bank.open || store.open || board.isOpen() || arena.isOpen() || !chatInput.hidden || fallen || !me ? [] : actionHints(me, balls),
        speech: speech.visible(now),
        shop: shop.open ? possessions : null,
        bank: openBank(),
        dragged,
        store: store.open,
        // No tooltip while dragging an item.
        mouse: dragged ? null : mouse,
        fallen,
        camera: freeCamera.position,
        unlocking: (element) => spellUnlocks.phase(element, now),
        work,
        job: ownJob,
        bounty: ownBounty,
        jobStartedAt: ownJobStartedAt,
      },
    );
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function isBoardReply(msg: { type: string }): msg is BoardReply {
  return msg.type.startsWith("board");
}

function isAdminReply(msg: { type: string }): msg is AdminReply {
  return msg.type.startsWith("admin");
}
