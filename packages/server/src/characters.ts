import { createHash, randomBytes } from "node:crypto";
import { GUEST_PROMPT_MS, MAX_NEW_CHARACTERS, NEW_CHARACTER_WINDOW_MS, isGuestName, styleTotalLevel, validatePin, type Element, type JoinError, type MapId, type ServerMessage } from "@prymoris/shared";
import type { RankedCharacter } from "./leaderboard";
import type { BoardMember } from "./board";
import { PinAttempts } from "./pinAttempts";
import type { CharacterStore } from "./characterStore";
import { scryptPins, type PinHasher } from "./pins";
import type { Game } from "./game";
import type { SavedProgress } from "./progress";
import type { PlayerDeath } from "./world";

/** Tries to find a free guest name with 4 digits; after that the numbers get longer. */
const SHORT_GUEST_NAME_TRIES = 10;

/** A guest's token is a long random secret, so a fast hash is enough to store it safely. */
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function refuse(error: JoinError): ServerMessage {
  return { type: "joinError", error };
}

/**
 * Characters: accounts (a name with a PIN) and guests (no PIN, known by a secret token in their
 * browser). Joins a connection as its character and saves the progress of characters (see
 * Characters and saving in docs/DESIGN.md).
 */
export class Characters {
  /** Connections busy joining or saving their guest (checking or hashing the PIN). */
  private busy = new Set<string>();
  /** The guests in the game, by connection: how long they have played. */
  private guests = new Map<string, { name: string; playedMs: number }>();
  /** Every player that joined, by connection: the character and its play time that is not in the store yet. */
  private playTimes = new Map<string, { name: string; unsavedMs: number }>();
  /** The players that died and did not respawn yet, by connection. They are still in the game. */
  private dead = new Map<string, PlayerDeath>();
  /** PIN checks per IP address, to limit guessing. */
  private attempts = new PinAttempts();
  /** New accounts and guests per IP address, so nobody can fill the database. */
  private created = new PinAttempts(MAX_NEW_CHARACTERS, NEW_CHARACTER_WINDOW_MS);
  /** The dev board knows accounts by their name too: told when one is saved (with its total level) and when it gets another name. */
  onSaved: (name: string, totalLevel: number) => void = () => {};
  onRenamed: (name: string, newName: string) => void = () => {};
  /** A guest became the account `newName`. */
  onClaimed: (guest: string, newName: string) => void = () => {};
  /** Connection `id` loses its character to another connection that logged in with it: it leaves the game now, and is told. */
  onTakenOver: (id: string) => void = (id) => this.leave(id);
  /** The accounts of the developers: they keep their name, or somebody else could take it and be a developer. */
  devAccounts: ReadonlySet<string> = new Set();

  constructor(
    private world: Game,
    private store: CharacterStore,
    private pins: PinHasher = scryptPins,
    /** Current time (ms); injectable for tests. */
    private now: () => number = Date.now,
    private random: () => number = Math.random,
  ) {}

  /**
   * Joins connection `id` (from IP address `ip`) as the existing account `rawName`, if the PIN is
   * right. Like register and guest it returns the reply for the connection, or null when it should
   * be ignored (already in the world, already joining, or it left while joining).
   * When another connection plays the account, that one leaves the game.
   */
  async login(id: string, rawName: string, pin: string, ip: string): Promise<ServerMessage | null> {
    if (this.nameOf(id) !== undefined || this.busy.has(id)) return null;
    const valid = this.world.validatePlayerName(rawName, true);
    if (!valid.ok && valid.error !== "taken") return refuse(valid.error); // taken: it is played now, see takeOver
    const name = rawName.trim();
    const pinError = validatePin(pin);
    if (pinError) return refuse(pinError);

    const stored = this.store.load(name);
    if (!stored?.pinHash) return refuse("no-account"); // a guest cannot be logged in to
    const pinHash = stored.pinHash;
    // Every check of a PIN counts for the address until it turns out right; counting before the
    // check also covers many connections guessing at the same time.
    const attempt = this.attempts.start(ip, this.now());
    if (attempt === false) return refuse("too-many-attempts");

    const checked = await this.whileHere(id, () => this.pins.verify(pin, pinHash));
    if (checked.result) this.attempts.forget(ip, attempt);
    if (!checked.here) return null;
    if (!checked.result) return refuse("wrong-pin");

    // Load again: the character may have been saved while the PIN was checked. Or it got another
    // name or PIN: then this PIN does not count any more.
    if (this.store.load(name)?.pinHash !== pinHash) return refuse("wrong-pin");
    this.takeOver(name);
    const added = this.world.addPlayer(id, name, { progress: this.store.load(name)!.progress });
    if (!added.ok) return refuse(added.error);
    this.guests.delete(id);
    this.startPlaying(id, name, ip);
    return { type: "joined", id, name };
  }

  /** Creates the account `rawName` with this PIN and joins connection `id` (from IP address `ip`) as its new character. */
  async register(id: string, rawName: string, pin: string, ip: string): Promise<ServerMessage | null> {
    if (this.nameOf(id) !== undefined || this.busy.has(id)) return null;
    const checked = this.checkNewAccount(rawName, pin);
    if ("error" in checked) return refuse(checked.error);
    const { name } = checked;
    if (this.created.start(ip, this.now()) === false) return refuse("too-many-characters");

    const hashed = await this.whileHere(id, () => this.pins.hash(pin));
    if (!hashed.here) return null;
    // Someone else may have created this name in the meantime.
    if (this.store.load(name)) return refuse("taken");
    const added = this.world.addPlayer(id, name, { newcomer: true });
    if (!added.ok) return refuse(added.error);
    this.store.create(name, hashed.result, this.world.progress(id)!);
    this.guests.delete(id);
    this.startPlaying(id, name, ip);
    return { type: "joined", id, name };
  }

  /**
   * Joins connection `id` (from IP address `ip`) as the guest this token belongs to, or as a new guest with a random name
   * when there is none (no token, or the guest was removed or became an account).
   */
  async guest(id: string, token: string | null, ip: string): Promise<ServerMessage | null> {
    if (this.nameOf(id) !== undefined || this.busy.has(id)) return null;
    const known = token ? this.store.loadGuest(hashToken(token)) : undefined;
    if (known) this.takeOver(known.name);
    // Load again: who played it was saved just now.
    const stored = token && known ? this.store.loadGuest(hashToken(token)) : undefined;
    if (token && stored) {
      const added = this.world.addPlayer(id, stored.name, { progress: stored.progress });
      if (!added.ok) return refuse(added.error);
      this.guests.set(id, { name: stored.name, playedMs: stored.playedMs });
      this.startPlaying(id, stored.name, ip);
      return { type: "joined", id, name: stored.name, guest: { token, prompted: stored.playedMs >= GUEST_PROMPT_MS } };
    }
    if (this.created.start(ip, this.now()) === false) return refuse("too-many-characters");
    const name = this.freeGuestName();
    const newToken = randomBytes(32).toString("hex");
    const added = this.world.addPlayer(id, name, { newcomer: true });
    if (!added.ok) return refuse(added.error);
    this.store.createGuest(name, hashToken(newToken), this.world.progress(id)!);
    this.guests.set(id, { name, playedMs: 0 });
    this.startPlaying(id, name, ip);
    return { type: "joined", id, name, guest: { token: newToken, prompted: false } };
  }

  /** The player of connection `id` died and comes back with what it kept; null when it did not die. */
  respawn(id: string): ServerMessage | null {
    const death = this.dead.get(id);
    if (!death) return null;
    this.dead.delete(id);
    const added = this.world.addPlayer(id, death.name, { progress: death.progress });
    return added.ok ? { type: "respawned" } : refuse(added.error);
  }

  /** What a dead player still looks at: where it died. */
  diedAt(id: string): { mapId: MapId; x: number; y: number; quests: SavedProgress["quests"]; tutorial: SavedProgress["tutorial"] } | undefined {
    const death = this.dead.get(id);
    return death && { mapId: death.mapId, x: death.x, y: death.y, quests: death.progress.quests, tutorial: death.progress.tutorial };
  }

  /** The name and element of a player, dead or alive (for the chat). */
  playerInfo(id: string): { name: string; element: Element } | undefined {
    const death = this.dead.get(id);
    return death ? { name: death.name, element: death.progress.element } : this.world.playerInfo(id);
  }

  /** The guest of connection `id` chooses a name and a PIN: its character goes on as that account. */
  async claim(id: string, rawName: string, pin: string): Promise<ServerMessage | null> {
    const guest = this.guests.get(id);
    if (!guest || this.nameOf(id) === undefined || this.busy.has(id)) return null;
    const checked = this.checkNewAccount(rawName, pin);
    if ("error" in checked) return { type: "claimError", error: checked.error };
    const { name } = checked;

    const hashed = await this.whileHere(id, () => this.pins.hash(pin));
    if (!hashed.here) return null; // it left: it is still a guest
    if (!this.store.claimGuest(guest.name, name, hashed.result)) return { type: "claimError", error: "taken" };
    this.guests.delete(id);
    this.rename(id, name);
    this.saveAll([id]);
    this.onClaimed(guest.name, name);
    return { type: "claimed", name };
  }

  /** The account that connection `id` plays with gets another name. Its old name is free for others then. */
  changeName(id: string, rawName: string): ServerMessage | null {
    const name = this.accountOf(id);
    if (name === null) return null;
    if (this.devAccounts.has(name)) return { type: "accountError", error: "dev-name" };
    const checked = this.checkNewName(rawName);
    if ("error" in checked) return { type: "accountError", error: checked.error };
    if (!this.store.rename(name, checked.name)) return { type: "accountError", error: "taken" };
    this.rename(id, checked.name);
    this.onRenamed(name, checked.name);
    return { type: "nameChanged", name: checked.name };
  }

  /** The account that connection `id` (from IP address `ip`) plays with gets another PIN, if the current one is right. */
  async changePin(id: string, pin: string, newPin: string, ip: string): Promise<ServerMessage | null> {
    const name = this.accountOf(id);
    const pinHash = name === null ? null : this.store.load(name)?.pinHash;
    if (name === null || !pinHash) return null;
    const pinError = validatePin(newPin);
    if (pinError) return { type: "accountError", error: pinError };
    // Guessing the current PIN counts like guessing it when logging in.
    const attempt = this.attempts.start(ip, this.now());
    if (attempt === false) return { type: "accountError", error: "too-many-attempts" };
    const changed = await this.whileHere(id, async () => ((await this.pins.verify(pin, pinHash)) ? this.pins.hash(newPin) : null));
    if (changed.result !== null) this.attempts.forget(ip, attempt);
    if (!changed.here) return null;
    if (changed.result === null) return { type: "accountError", error: "wrong-pin" };
    this.store.setPin(name, changed.result);
    return { type: "pinChanged" };
  }

  /** Is this the PIN of the account that connection `id` (from IP address `ip`) plays with? Null when it should be ignored. */
  async checkPin(id: string, pin: string, ip: string): Promise<{ error: JoinError | null } | null> {
    const name = this.accountOf(id);
    const pinHash = name === null ? null : this.store.load(name)?.pinHash;
    if (!pinHash) return null;
    const attempt = this.attempts.start(ip, this.now());
    if (attempt === false) return { error: "too-many-attempts" };
    const checked = await this.whileHere(id, () => this.pins.verify(pin, pinHash));
    if (checked.result) this.attempts.forget(ip, attempt);
    if (!checked.here) return null;
    return { error: checked.result ? null : "wrong-pin" };
  }

  /** Somebody logs in to this character: the connection that plays it now, if there is one, is saved and leaves the game. */
  private takeOver(name: string): void {
    const id = this.connectionOf(name);
    if (id !== undefined) this.onTakenOver(id);
  }

  /** The connection that plays the character with this name, dead or alive. */
  connectionOf(name: string): string | undefined {
    for (const [id, death] of this.dead) if (death.name === name) return id;
    return this.world.playerId(name);
  }

  /** The stored character of connection `id` was changed and has this name now: the player goes on with it as it is stored. */
  reload(id: string, name: string): void {
    const stored = this.store.load(name);
    if (!stored) return;
    this.renamePlayTime(id, name);
    const death = this.dead.get(id);
    if (death) Object.assign(death, { name, progress: stored.progress });
    else this.world.replacePlayer(id, name, stored.progress);
  }

  /** The character of connection `id` was deleted: it leaves the game without being saved. */
  remove(id: string): void {
    this.dead.delete(id);
    this.guests.delete(id);
    this.playTimes.delete(id);
    this.world.removePlayer(id);
  }

  /** Time passes for the players in the world (not while dead); returns the guests to ask now to choose a name and a PIN. */
  tick(dtMs: number): string[] {
    for (const [id, time] of this.playTimes) if (this.world.hasBall(id)) time.unsavedMs += dtMs;
    const ask: string[] = [];
    for (const [id, guest] of this.guests) {
      if (!this.world.hasBall(id)) continue;
      const before = guest.playedMs;
      guest.playedMs += dtMs;
      if (before < GUEST_PROMPT_MS && guest.playedMs >= GUEST_PROMPT_MS) ask.push(id);
    }
    return ask;
  }

  /** Connection `id` disconnects: its character is saved and leaves the world. */
  leave(id: string): void {
    this.busy.delete(id);
    this.dead.delete(id);
    this.world.forfeit(id);
    this.saveAll([id]);
    this.guests.delete(id);
    this.playTimes.delete(id);
    this.world.removePlayer(id);
  }

  /** Saves every character in the world, and the play time of all of them (also the dead). */
  saveAll(ids: Iterable<string>): void {
    const entries = [];
    const connections = [...ids];
    for (const id of connections) {
      const name = this.world.playerName(id);
      const progress = this.world.progress(id);
      if (name && progress) entries.push({ name, progress });
    }
    this.saveEntries(entries);
    this.savePlayTimes(connections);
  }

  /** Connection `id` (from IP address `ip`) plays this character from now on. */
  private startPlaying(id: string, name: string, ip: string): void {
    this.store.setLastIp(name, ip);
    this.savePlayTimes([id]); // of the character it played before
    this.playTimes.set(id, { name, unsavedMs: 0 });
  }

  private renamePlayTime(id: string, name: string): void {
    const time = this.playTimes.get(id);
    if (time) time.name = name;
  }

  private savePlayTimes(ids: readonly string[]): void {
    const times = ids.flatMap((id) => this.playTimes.get(id) ?? []).filter((time) => time.unsavedMs > 0);
    this.store.addPlayTime(times.map(({ name, unsavedMs }) => ({ name, ms: unsavedMs })));
    for (const time of times) time.unsavedMs = 0;
  }

  /**
   * Saves the characters that died: they keep their progress and start on the player spawn next time.
   * Those in `connected` can respawn.
   */
  saveDeaths(connected: { has(id: string): boolean }): void {
    const deaths = this.world.takePlayerDeaths();
    for (const death of deaths) if (connected.has(death.id)) this.dead.set(death.id, death);
    this.saveEntries(deaths.map(({ name, progress }) => ({ name, progress })));
  }

  private saveEntries(entries: readonly { name: string; progress: SavedProgress }[]): void {
    this.store.save(entries);
    for (const { name, progress } of entries) this.onSaved(name, styleTotalLevel(progress.styleXp));
  }

  /**
   * The leaderboard (see Leaderboard in docs/DESIGN.md): every saved character, with the progress of
   * the connections `ids` as it is now in the game (they are online). Without the developers.
   */
  leaderboard(ids: Iterable<string>): RankedCharacter[] {
    const all = new Map<string, RankedCharacter>(this.store.all().map((c) => [c.name, c]));
    for (const id of ids) {
      const name = this.nameOf(id);
      const progress = this.dead.get(id)?.progress ?? this.world.progress(id);
      if (name !== undefined && progress) all.set(name, { name, progress, playedMs: all.get(name)?.playedMs ?? 0, online: true });
    }
    for (const name of this.devAccounts) all.delete(name);
    return [...all.values()];
  }

  /** The name of the character connection `id` plays, dead or alive; undefined outside the game. */
  characterOf(id: string): string | undefined {
    return this.nameOf(id);
  }

  /** The progress of the character of connection `id` now, dead or alive; undefined outside the game. */
  progressOf(id: string): SavedProgress | undefined {
    return this.dead.get(id)?.progress ?? this.world.progress(id);
  }

  /** The progress of the character with this name: as it is now in the game, else as it was saved; undefined when there is none. */
  progressOfName(name: string): SavedProgress | undefined {
    const id = this.connectionOf(name);
    return (id !== undefined ? this.progressOf(id) : undefined) ?? this.store.load(name)?.progress;
  }

  /** The player of connection `id`, dead or alive, for the dev board; null when it is not in the game. */
  boardMember(id: string): BoardMember | null {
    const name = this.nameOf(id);
    const progress = this.dead.get(id)?.progress ?? this.world.progress(id);
    if (name === undefined || !progress) return null;
    return { name, guest: this.guests.has(id), totalLevel: styleTotalLevel(progress.styleXp) };
  }

  /** The name of the character that connection `id` plays, dead or alive. */
  private nameOf(id: string): string | undefined {
    return this.dead.get(id)?.name ?? this.world.playerName(id);
  }

  private rename(id: string, name: string): void {
    const death = this.dead.get(id);
    if (death) death.name = name;
    this.renamePlayTime(id, name);
    this.world.renamePlayer(id, name);
  }

  /** The name of the account that connection `id` plays with; null for a guest, outside the game or while it is busy. */
  accountOf(id: string): string | null {
    return this.guests.has(id) || this.busy.has(id) ? null : (this.nameOf(id) ?? null);
  }

  /** Can an account get this name? The trimmed name, or why not. */
  private checkNewName(rawName: string): { name: string } | { error: JoinError } {
    const valid = this.world.validatePlayerName(rawName);
    if (!valid.ok) return { error: valid.error };
    if (isGuestName(valid.name)) return { error: "forbidden" };
    return this.store.load(valid.name) ? { error: "taken" } : { name: valid.name };
  }

  /** Can an account get this name and PIN? Its trimmed name, or why not. */
  private checkNewAccount(rawName: string, pin: string): { name: string } | { error: JoinError } {
    const checked = this.checkNewName(rawName);
    const pinError = validatePin(pin);
    return "name" in checked && pinError ? { error: pinError } : checked;
  }

  private freeGuestName(): string {
    for (let i = 0; ; i++) {
      const from = i < SHORT_GUEST_NAME_TRIES ? 1000 : 1_000_000;
      const name = `Guest ${from + Math.floor(this.random() * from * 9)}`;
      if (!this.store.load(name) && this.world.validatePlayerName(name).ok) return name;
    }
  }

  /** Runs slow PIN work for a connection; `here` is false when it disconnected meanwhile (see leave). */
  private async whileHere<T>(id: string, work: () => Promise<T>): Promise<{ result: T; here: boolean }> {
    this.busy.add(id);
    let here = false;
    try {
      const result = await work();
      here = this.busy.has(id);
      return { result, here };
    } finally {
      this.busy.delete(id);
    }
  }
}
