import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import { COMPRESSION } from "./compression";
import { GUEST_KEEP_MS, MAX_MESSAGE_BYTES, PATCH_NOTES, SAVE_INTERVAL_MS, SERVER_PORT, TICK_MS, WS_PATH, DEFAULT_VIEW, MAX_VIEW, clampView, isAdminRequest, isBoardRequest, isFriendRequest, parseClientMessage, type ChatLine, type ClientMessage, type ServerMessage, type ViewSize, STARTER_ELEMENT } from "@prymoris/shared";
import { attemptAll } from "./attemptAll";
import { Game } from "./game";
import { Board, parseDevAccounts } from "./board";
import { BoardDesk } from "./boardDesk";
import { Friends } from "./friends";
import { FriendsDesk } from "./friendsDesk";
import { mapPlayersFor } from "./mapPlayers";
import { AdminDesk } from "./adminDesk";
import { ArenaStore } from "./arenaStore";
import { CrewStore } from "./crew/crewStore";
import { LeaderboardCache, leaderboardReply } from "./leaderboard";
import { GOAL_WATCH_MS, GoalWatch } from "./goalWatch";
import { matchFeats, noteRanks, progressionFacts, unknownSecrets } from "./progression";
import { AdminTables } from "./adminTables";
import { Characters } from "./characters";
import { SqliteCharacterStore } from "./characterStore";
import { ClientFiles } from "./clientFiles";
import { clientIp } from "./clientIp";
import { handleMessage } from "./handleMessage";
import { HEARTBEAT_MS, Heartbeat } from "./heartbeat";
import { scryptPins } from "./pins";
import { Chat } from "./chat";
import { SqliteChatStore } from "./chatStore";
import { SentState, StateMessages } from "./stateMessage";

/** Settings for this computer (not committed), e.g. DEV_ACCOUNTS; on Fly.io they are in fly.toml. */
const ENV_FILE = resolve(import.meta.dirname, "../../../.env");
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

/** How often guests that did not play for GUEST_KEEP_MS are removed. */
const GUEST_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
/** The built client (npm run build), served when present. In development Vite serves it instead. */
const CLIENT_DIST = resolve(import.meta.dirname, "../../client/dist");
/** Hosting platforms such as Fly.io pass the port to listen on in PORT. */
const port = Number(process.env.PORT) || SERVER_PORT;
/** Fly.io sets FLY_APP_NAME; there the player's address comes from Fly's proxy header. */
const BEHIND_FLY_PROXY = process.env.FLY_APP_NAME !== undefined;
/** Folder for the character database; on Fly.io a volume is mounted there (see docs/HOSTING.md). */
const DATA_DIR = process.env.DATA_DIR ?? resolve(import.meta.dirname, "../../../data");

/** Both maps, each with its NPCs and its Wizard. */
const world = new Game();
const store = new SqliteCharacterStore(resolve(DATA_DIR, "characters.db"), () => STARTER_ELEMENT);
const characters = new Characters(world, store);
/** After the store: the friends follow the characters in its table. */
const friends = new Friends(resolve(DATA_DIR, "characters.db"));
/** The accounts of the developers (see docs/HOSTING.md): they run the dev board and can use the admin window. */
const devAccounts = parseDevAccounts(process.env.DEV_ACCOUNTS);
const board = new Board(resolve(DATA_DIR, "characters.db"), devAccounts);
// The patch notes of a new version go on the news board (see News board in docs/DESIGN.md).
for (const version of board.addPatchNotes(PATCH_NOTES)) console.log(`patch notes ${version} are on the news board`);
characters.devAccounts = new Set(devAccounts);
characters.onSaved = (name, totalLevel) => board.setLevel(name, totalLevel);
/** The match history of the arena. */
const arenaStore = new ArenaStore(resolve(DATA_DIR, "characters.db"));
/** How the crew jobs went, to balance them. */
const crewStore = new CrewStore(resolve(DATA_DIR, "characters.db"));
const goalWatch = new GoalWatch((name) => arenaStore.matchesOf(name));
/** A character has another name: its matches and crew jobs go along. */
function renameMatches(name: string, newName: string): void {
  arenaStore.rename(name, newName);
  crewStore.rename(name, newName);
  world.crews.limit.rename(name, newName);
  goalWatch.matchesChanged();
}
characters.onRenamed = (name, newName) => {
  board.rename(name, newName);
  renameMatches(name, newName);
};
characters.onClaimed = renameMatches;
console.log(`characters database: ${resolve(DATA_DIR, "characters.db")}`);
const options = { debug: process.env.NODE_ENV !== "production" };
const sockets = new Map<string, WebSocket>();
/** The screen size of every connection that told it. */
const views = new Map<string, ViewSize>();
/** The global chat: every line goes to every player in the game. */
const chatStore = new SqliteChatStore(resolve(DATA_DIR, "characters.db"));
const chat = new Chat(chatStore);

function sendChat(line: ChatLine): void {
  const message = JSON.stringify({ type: "chat", line } satisfies ServerMessage);
  for (const [id, socket] of sockets) if (chat.isMember(id) && socket.readyState === WebSocket.OPEN) socket.send(message);
}

/** What every connection was sent of the map, so it only gets what changed. */
const sentStates = new Map<string, SentState>();
/** The last coins-and-inventory message sent to each player, so it is only sent again when it changed. */
const sentPossessions = new Map<string, string>();
/** The last hint (what E does) sent to each player, so it is only sent again when it changed. */
const sentHints = new Map<string, string | null>();
/** The last quests and dialog message sent to each player, so they are only sent again when they changed. */
const sentQuests = new Map<string, string>();
/** The last tutorial message sent to each player, so it is only sent again when it changed. */
const sentTutorials = new Map<string, string>();
const sentDialogs = new Map<string, string>();
/** The last trade message sent to each player, so it is only sent again when it changed. */
const sentTrades = new Map<string, string>();

/** Forgets what a player was told, so it is told everything again. */
function forgetSent(id: string): void {
  for (const sent of [sentPossessions, sentHints, sentQuests, sentTutorials, sentDialogs, sentTrades]) sent.delete(id);
}

/** Sends a message to a player when it is not the same as the last one in `sent`. */
function sendChanged(sent: Map<string, string>, id: string, socket: WebSocket, msg: ServerMessage): void {
  const message = JSON.stringify(msg);
  if (sent.get(id) === message) return;
  sent.set(id, message);
  socket.send(message);
}

function send(socket: WebSocket, msg: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

const boardDesk = new BoardDesk(
  board,
  (id) => characters.boardMember(id),
  (id, reply) => {
    const socket = sockets.get(id);
    if (socket) send(socket, reply);
  },
);

const friendsDesk = new FriendsDesk(
  friends,
  (id) => characters.playerInfo(id)?.name ?? null,
  (name) => characters.connectionOf(name),
  (id, reply) => {
    const socket = sockets.get(id);
    if (socket) send(socket, reply);
  },
);

const adminTables = new AdminTables(resolve(DATA_DIR, "characters.db"), {
  devAccounts: characters.devAccounts,
  fallbackElement: () => STARTER_ELEMENT,
  validPlace: (map, x, y) => world.worlds[map].isValidPlayerPosition(x, y),
  isPlaying: (name) => characters.connectionOf(name) !== undefined,
  onRenamed: renameMatches,
});
// The leaderboard: made anew at most every few seconds, with the players in the game as they are now.
const leaderboard = new LeaderboardCache(() => characters.leaderboard(sockets.keys()));

const adminDesk = new AdminDesk(adminTables, characters, scryptPins, {
  send: (id, reply) => {
    const socket = sockets.get(id);
    if (socket) send(socket, reply);
  },
  onChanged: (id, newName) => {
    forgetSent(id); // it is told everything again
    friendsDesk.checkName(id);
    const socket = sockets.get(id);
    if (newName === null || !socket) return;
    chat.rename(id, newName);
    send(socket, { type: "nameChanged", name: newName });
  },
  onDeleted: (id) => sockets.get(id)?.close(),
  onItems: (items) => {
    for (const item of items) boardDesk.refresh(item);
  },
  log: (line) => console.log(line),
});

const clientFiles = new ClientFiles(CLIENT_DIST);
const httpServer = createServer((req, res) => {
  clientFiles.handle(req, res).catch((err: unknown) => {
    console.log(`sending a file failed: ${String(err)}`);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});

const wss = new WebSocketServer({ server: httpServer, path: WS_PATH, maxPayload: MAX_MESSAGE_BYTES, perMessageDeflate: COMPRESSION });

/** Ends the connections that are gone without closing: their "close" handler saves the character. */
const heartbeat = new Heartbeat();
setInterval(() => heartbeat.beat(), HEARTBEAT_MS);

wss.on("connection", (socket, req) => {
  const id = randomUUID();
  const ip = clientIp(req, BEHIND_FLY_PROXY);
  sockets.set(id, socket);
  heartbeat.add(socket);
  socket.on("pong", () => heartbeat.alive(socket));

  socket.on("message", (data) => {
    if (!sockets.has(id)) return; // it was taken over and is closing
    heartbeat.alive(socket);
    const msg = parseClientMessage(data.toString());
    if (!msg) return;
    // What goes wrong with one message must not stop the game for everyone.
    try {
      receive(msg);
    } catch (err) {
      console.log(`a ${msg.type} message failed: ${describeError(err)}`);
    }
  });

  function receive(msg: ClientMessage): void {
    if (msg.type === "claim") {
      characters
        .claim(id, msg.name, msg.pin)
        .then((reply) => {
          if (reply?.type === "claimed") {
            chat.rename(id, reply.name);
            friendsDesk.checkName(id);
          }
          if (reply) send(socket, reply);
        })
        .catch((err: unknown) => console.log(`saving a guest failed: ${String(err)}`));
      return;
    }
    if (msg.type === "changeName") {
      const reply = characters.changeName(id, msg.name);
      if (reply?.type === "nameChanged") {
        chat.rename(id, reply.name);
        friendsDesk.checkName(id);
      }
      if (reply) send(socket, reply);
      return;
    }
    if (msg.type === "changePin") {
      characters
        .changePin(id, msg.pin, msg.newPin, ip)
        .then((reply) => {
          if (reply) send(socket, reply);
        })
        .catch((err: unknown) => console.log(`changing a PIN failed: ${String(err)}`));
      return;
    }
    if (msg.type === "login" || msg.type === "register" || msg.type === "guest") {
      const joining =
        msg.type === "login"
          ? characters.login(id, msg.name, msg.pin, ip)
          : msg.type === "register"
            ? characters.register(id, msg.name, msg.pin, ip)
            : characters.guest(id, msg.token, ip);
      joining
        .then((reply) => {
          if (reply) send(socket, reply.type === "joined" ? { ...reply, debug: options.debug || adminDesk.adminOf(id) !== null, admin: adminDesk.adminOf(id) !== null } : reply);
          if (reply?.type !== "joined") return;
          console.log(`player joined (${sockets.size} connections)`);
          const name = world.playerName(id);
          if (name === undefined) return;
          const { history, line } = chat.join(id, name);
          send(socket, { type: "chatHistory", lines: history });
          sendChat(line);
          friendsDesk.joined(id);
        })
        .catch((err: unknown) => console.log(`join failed: ${String(err)}`));
      return;
    }
    if (msg.type === "view") {
      views.set(id, clampView(msg));
      return;
    }
    if (msg.type === "areYouThere") {
      send(socket, { type: "here" });
      return;
    }
    if (msg.type === "respawn") {
      const reply = characters.respawn(id);
      if (reply) send(socket, reply);
      return;
    }
    if (msg.type === "chat") {
      const sender = characters.playerInfo(id);
      if (!sender) return;
      const { line, notice } = chat.say({ id, ...sender }, msg.text);
      if (notice) send(socket, { type: "notice", text: notice });
      if (line) sendChat(line);
      return;
    }
    if (msg.type === "mapPlayers") {
      const viewer = characters.playerInfo(id)?.name;
      if (viewer === undefined) return;
      const developer = adminDesk.adminOf(id) !== null;
      send(socket, mapPlayersFor(viewer, developer, world.playerPlaces(), new Set(friends.friendsOf(viewer)), world.exploredOf(id) ?? "", developer ? world.ancientEnts() : [], developer ? world.watchableBattles() : []));
      return;
    }
    if (msg.type === "freeCamera") {
      // Only for developers (see Free camera in docs/DESIGN.md).
      if (adminDesk.adminOf(id) === null) return;
      world.setFreeCamera(id, msg.on, msg.watch);
      const camera = world.cameraOf(id);
      send(socket, camera ? { type: "freeCamera", on: true, ...camera } : { type: "freeCamera", on: false });
      return;
    }
    if (msg.type === "camera") {
      world.moveCamera(id, msg.x, msg.y);
      return;
    }
    if (msg.type === "arenaAsk") {
      if (!world.hasBall(id)) return;
      try {
        send(socket, { type: "arenaInfo", settings: world.arena.settings, inside: world.arena.inside(), record: world.arenaRecord(id), ...arenaStore.page(msg.page) });
      } catch (err) {
        console.log(`the match history failed: ${String(err)}`);
      }
      return;
    }
    if (msg.type === "progressionAsk") {
      const own = characters.characterOf(id);
      if (own === undefined) return;
      // Everybody can look at the board of everybody, also of who is not in the game.
      const name = msg.name ?? own;
      noteRanks(world.playerFeats().filter((p) => p.name === name), (ranking) => leaderboard.get(ranking));
      const progress = characters.progressOfName(name);
      const facts = progress ? progressionFacts(progress, matchFeats(name, arenaStore.matchesOf(name))) : null;
      if (facts && name !== own) facts.unknown = unknownSecrets(characters.progressOf(id));
      send(socket, { type: "progression", name: msg.name ?? null, element: progress?.element ?? "earth", facts });
      return;
    }
    if (msg.type === "leaderboard") {
      send(socket, leaderboardReply(msg.ranking, leaderboard.get(msg.ranking), msg.page, characters.characterOf(id)));
      return;
    }
    if (isBoardRequest(msg)) {
      try {
        boardDesk.handle(id, msg);
      } catch (err) {
        console.log(`the dev board failed: ${String(err)}`);
        send(socket, { type: "boardError", text: "Something went wrong. Try again later." });
      }
      return;
    }
    if (isFriendRequest(msg)) {
      try {
        friendsDesk.handle(id, msg);
      } catch (err) {
        console.log(`friends failed: ${String(err)}`);
        send(socket, { type: "friendError", text: "Something went wrong. Try again later." });
      }
      return;
    }
    if (isAdminRequest(msg)) {
      adminDesk.handle(id, msg, ip).catch((err: unknown) => {
        console.log(`the admin window failed: ${String(err)}`);
        send(socket, { type: "adminError", text: "Something went wrong. Look in the log of the server." });
      });
      return;
    }
    // With the free camera on the own ball does nothing.
    if (world.cameraOf(id)) return;
    // The client hides its dialog until it hears what comes next, also when that is the same page again.
    if (msg.type === "answer") sentDialogs.delete(id);
    // Developers have the debug features on every server.
    const reply = handleMessage(world, id, msg, { debug: options.debug || adminDesk.adminOf(id) !== null });
    if (reply) send(socket, reply);
    saveTrades();
  }

  // A bad frame from a client (too large, malformed) emits an error; without a handler it crashes the server.
  // ws closes the socket itself, so the "close" handler below still cleans up.
  socket.on("error", (err) => console.log(`connection error: ${err.message}`));

  socket.on("close", () => {
    heartbeat.remove(socket);
    disconnected(id);
  });
});

/** This connection is gone, or its character was taken over: it leaves the game and is saved, once. */
function disconnected(id: string): void {
  if (!sockets.delete(id)) return;
  const name = characters.playerInfo(id)?.name ?? null;
  views.delete(id);
  sentStates.delete(id);
  goalWatch.forget(id);
  boardDesk.leave(id);
  adminDesk.leave(id);
  forgetSent(id);
  const left = chat.leave(id);
  if (left) sendChat(left);
  try {
    characters.leave(id);
  } catch (err) {
    console.log(`saving on disconnect failed: ${String(err)}`);
    world.removePlayer(id);
  }
  try {
    friendsDesk.left(id, name); // after leaving: its friends see it is not online any more
  } catch (err) {
    console.log(`friends failed: ${String(err)}`);
  }
}

characters.onTakenOver = (id) => {
  const socket = sockets.get(id);
  disconnected(id);
  if (!socket) return;
  send(socket, { type: "takenOver" });
  socket.close();
};

/** Tells the players how their matches in the arena ended, and saves them (the winner may have won coins). */
function finishMatches(): void {
  for (const { match, players } of world.arena.takeFinished()) {
    for (const { id, text } of players) {
      const socket = sockets.get(id);
      if (socket) send(socket, { type: "questNews", text });
    }
    try {
      arenaStore.add(match);
      goalWatch.matchesChanged();
      characters.saveAll(players.map((p) => p.id));
    } catch (err) {
      console.log(`saving a match failed: ${String(err)}`);
    }
  }
}

/** Saves both players of every trade that was just done, together: a crash cannot copy or lose what they traded. */
function saveTrades(): void {
  for (const { ids, log } of world.trades.takeFinished()) {
    console.log(log);
    try {
      characters.saveAll(ids);
    } catch (err) {
      console.log(`saving a trade failed: ${String(err)}`);
    }
  }
}

let last = performance.now();
setInterval(() => {
  const now = performance.now();
  world.tick(now - last);
  for (const id of characters.tick(now - last)) {
    const socket = sockets.get(id);
    if (socket) send(socket, { type: "guestPrompt" });
  }
  last = now;

  for (const id of world.takeDeaths()) {
    const socket = sockets.get(id);
    if (socket) send(socket, { type: "died" });
    const died = chat.died(id);
    if (died) sendChat(died);
    // After a respawn it is told everything again.
    forgetSent(id);
  }
  try {
    characters.saveDeaths(sockets);
  } catch (err) {
    console.log(`saving deaths failed: ${String(err)}`);
  }

  finishMatches();
  saveCrewResults();

  // A free camera whose player went to another map, died or left, or whose battle is over, is off (see Free camera in docs/DESIGN.md).
  for (const id of world.endLostCameras()) {
    const socket = sockets.get(id);
    if (socket?.readyState === WebSocket.OPEN) send(socket, { type: "freeCamera", on: false });
  }

  // Every player gets what is near it on its map; a dead one what is near the place where it died.
  const states = new Map(world.takeStates().map((s) => [s.mapId, new StateMessages(s)]));
  const battles = world.takeBattleStates();
  // The players of a crew job get the state of the same field.
  const crews = new Map([...world.takeCrewStates()].flatMap(([ids, state]) => {
    const messages = new StateMessages(state);
    return ids.map((id) => [id, messages] as const);
  }));
  for (const [id, socket] of sockets) {
    if (socket.readyState !== WebSocket.OPEN) continue;
    const died = characters.diedAt(id);
    const camera = world.cameraOf(id);
    const mapId = camera?.mapId ?? world.mapOf(id) ?? died?.mapId;
    const battle = battles.get(world.battleWatchedBy(id) ?? id);
    const crew = crews.get(id);
    const state = battle ? new StateMessages(battle) : (crew ?? (mapId && states.get(mapId)));
    if (!state) continue; // not in the game yet
    const center = camera || state.placeOf(id) || died;
    if (!center) continue;
    let sent = sentStates.get(id);
    if (!sent) sentStates.set(id, (sent = new SentState()));
    const message = state.messageFor(sent, center, crew ? MAX_VIEW : (views.get(id) ?? DEFAULT_VIEW), died ? world.hiddenFor(died.mapId, { ...died, id }) : world.hiddenFrom(id));
    if (message !== null) socket.send(message);
  }

  // What only the player itself is told: job events, and its coins, inventory and job (only when they changed).
  for (const [id, socket] of sockets) {
    const own = world.ownState(id);
    if (!own || socket.readyState !== WebSocket.OPEN) continue;
    for (const event of own.events) {
      send(socket, event.type === "reward" ? { type: "jobReward", job: event.job, xp: event.xp } : event);
    }
    if (own.hint !== (sentHints.get(id) ?? null)) {
      sentHints.set(id, own.hint);
      send(socket, { type: "hint", text: own.hint });
    }
    sendChanged(sentPossessions, id, socket, { type: "you", ...own.possessions, job: own.job, ...(own.bounty ? { bounty: own.bounty } : {}) });
    sendChanged(sentQuests, id, socket, { type: "quests", quests: own.quests });
    sendChanged(sentTutorials, id, socket, { type: "tutorial", tutorial: own.tutorial });
    sendChanged(sentDialogs, id, socket, { type: "dialog", dialog: own.dialog });
    sendChanged(sentTrades, id, socket, { type: "trade", trade: world.trades.viewOf(id), asked: world.trades.askedBy(id) });
  }
}, TICK_MS);

setInterval(() => {
  try {
    noteRanks(world.playerFeats(), (ranking) => leaderboard.get(ranking));
    characters.saveAll(sockets.keys());
  } catch (err) {
    console.log(`saving failed: ${String(err)}`);
  }
}, SAVE_INTERVAL_MS);

/** Tells the players which goals of their progression board they just reached. */
setInterval(() => {
  for (const [id, socket] of sockets) {
    const name = characters.characterOf(id);
    const progress = characters.progressOf(id);
    if (name === undefined || !progress) {
      goalWatch.forget(id);
      continue;
    }
    try {
      const goals = goalWatch.look(id, name, progress);
      if (goals.length > 0 && socket.readyState === WebSocket.OPEN) send(socket, { type: "goalsDone", goals });
    } catch (err) {
      console.log(`looking at the goals failed: ${String(err)}`);
    }
  }
}, GOAL_WATCH_MS);

function removeOldGuests(): void {
  try {
    const removed = store.removeGuests(Date.now() - GUEST_KEEP_MS);
    if (removed > 0) console.log(`removed ${removed} old guests`);
  } catch (err) {
    console.log(`removing old guests failed: ${String(err)}`);
  }
}
removeOldGuests();
setInterval(removeOldGuests, GUEST_CLEANUP_INTERVAL_MS);

function describeError(err: unknown): string {
  return err instanceof Error ? (err.stack ?? String(err)) : String(err);
}

/** Keeps how the crew jobs went that ended; `all`: also those that still go on. */
function saveCrewResults(all = false): void {
  for (const result of world.crews.takeFinished(all)) {
    try {
      crewStore.add(result);
    } catch (err) {
      console.log(`saving a crew job failed: ${String(err)}`);
    }
  }
}

/** Saves everyone and stops the server. */
function shutdown(reason: string, exitCode: number): void {
  console.log(`${reason}: saving characters and stopping`);
  const steps = [
    finishMatches,
    () => saveCrewResults(true),
    () => characters.saveAll(sockets.keys()),
    () => characters.saveDeaths(sockets),
    ...[arenaStore, crewStore, store, board, friends, adminTables, chatStore].map((db) => () => db.close()),
  ];
  attemptAll(steps, (line) => console.log(line));
  process.exit(exitCode);
}
// Fly.io stops the server with SIGINT on a deploy.
process.once("SIGINT", () => shutdown("SIGINT", 0));
process.once("SIGTERM", () => shutdown("SIGTERM", 0));
// After an error in the game itself its state cannot be trusted: save, stop, and Fly.io starts the server again.
process.once("uncaughtException", (err) => shutdown(`unexpected error: ${describeError(err)}`, 1));

httpServer.listen(port, () => {
  const debug = options.debug ? " (debug features enabled)" : "";
  console.log(`server running on http://localhost:${port}, WebSocket on ${WS_PATH}${debug}`);
});
