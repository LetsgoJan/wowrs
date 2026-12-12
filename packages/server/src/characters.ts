import { createHash, randomBytes } from "node:crypto";
import { GUEST_PROMPT_MS, isGuestName, validatePin, type JoinError, type ServerMessage } from "@wowrs/shared";
import { PinAttempts } from "./pinAttempts";
import type { CharacterStore } from "./characterStore";
import { scryptPins, type PinHasher } from "./pins";
import type { Game } from "./game";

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
  /** PIN checks per IP address, to limit guessing. */
  private attempts = new PinAttempts();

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
   */
  async login(id: string, rawName: string, pin: string, ip: string): Promise<ServerMessage | null> {
    if (this.world.hasBall(id) || this.busy.has(id)) return null;
    const valid = this.world.validatePlayerName(rawName);
    if (!valid.ok) return refuse(valid.error === "taken" ? "playing" : valid.error);
    const name = valid.name;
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

    // Load again: the character may have been saved while the PIN was checked.
    const current = this.store.load(name) ?? stored;
    const added = this.world.addPlayer(id, name, { progress: current.progress });
    if (!added.ok) return refuse(added.error === "taken" ? "playing" : added.error);
    this.guests.delete(id); // it may have died as a guest on this connection
    return { type: "joined", id };
  }

  /** Creates the account `rawName` with this PIN and joins connection `id` as its new character. */
  async register(id: string, rawName: string, pin: string): Promise<ServerMessage | null> {
    if (this.world.hasBall(id) || this.busy.has(id)) return null;
    const checked = this.checkNewAccount(rawName, pin);
    if ("error" in checked) return refuse(checked.error);
    const { name } = checked;

    const hashed = await this.whileHere(id, () => this.pins.hash(pin));
    if (!hashed.here) return null;
    // Someone else may have created this name in the meantime.
    if (this.store.load(name)) return refuse("taken");
    const added = this.world.addPlayer(id, name);
    if (!added.ok) return refuse(added.error);
    this.store.create(name, hashed.result, this.world.progress(id)!);
    this.guests.delete(id);
    return { type: "joined", id };
  }

  /**
   * Joins connection `id` as the guest this token belongs to, or as a new guest with a random name
   * when there is none (no token, or the guest was removed or became an account).
   */
  async guest(id: string, token: string | null): Promise<ServerMessage | null> {
    if (this.world.hasBall(id) || this.busy.has(id)) return null;
    const stored = token ? this.store.loadGuest(hashToken(token)) : undefined;
    if (token && stored) {
      const added = this.world.addPlayer(id, stored.name, { progress: stored.progress });
      if (!added.ok) return refuse(added.error === "taken" ? "playing" : added.error);
      this.guests.set(id, { name: stored.name, playedMs: stored.playedMs });
      return { type: "joined", id, guest: { name: stored.name, token, prompted: stored.playedMs >= GUEST_PROMPT_MS } };
    }
    const name = this.freeGuestName();
    const newToken = randomBytes(32).toString("hex");
    const added = this.world.addPlayer(id, name);
    if (!added.ok) return refuse(added.error);
    this.store.createGuest(name, hashToken(newToken), this.world.progress(id)!);
    this.guests.set(id, { name, playedMs: 0 });
    return { type: "joined", id, guest: { name, token: newToken, prompted: false } };
  }

  /** The guest of connection `id` chooses a name and a PIN: its character goes on as that account. */
  async claim(id: string, rawName: string, pin: string): Promise<ServerMessage | null> {
    const guest = this.guests.get(id);
    if (!guest || !this.world.hasBall(id) || this.busy.has(id)) return null;
    const checked = this.checkNewAccount(rawName, pin);
    if ("error" in checked) return { type: "claimError", error: checked.error };
    const { name } = checked;

    const hashed = await this.whileHere(id, () => this.pins.hash(pin));
    if (!hashed.here || !this.world.hasBall(id)) return null; // it left or died: it is still a guest
    if (!this.store.claimGuest(guest.name, name, hashed.result)) return { type: "claimError", error: "taken" };
    this.guests.delete(id);
    this.world.renamePlayer(id, name);
    this.saveAll([id]);
    return { type: "claimed", name };
  }

  /** Time passes for the guests in the game; returns those to ask now to choose a name and a PIN. */
  tick(dtMs: number): string[] {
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
    this.saveAll([id]);
    this.guests.delete(id);
    this.world.removePlayer(id);
  }

  /** Saves every character in the world, and how long guests have played. */
  saveAll(ids: Iterable<string>): void {
    const entries = [];
    for (const id of ids) {
      const name = this.world.playerName(id);
      const progress = this.world.progress(id);
      if (name && progress) entries.push({ name, progress });
      const guest = this.guests.get(id);
      if (guest) this.store.saveGuestTime(guest.name, guest.playedMs);
    }
    this.store.save(entries);
  }

  /** Saves the characters that died: they keep their progress and start on the player spawn next time. */
  saveDeaths(): void {
    this.store.save(this.world.takePlayerDeaths());
  }

  /** Can an account get this name and PIN? Its trimmed name, or why not. */
  private checkNewAccount(rawName: string, pin: string): { name: string } | { error: JoinError } {
    const valid = this.world.validatePlayerName(rawName);
    if (!valid.ok) return { error: valid.error };
    if (isGuestName(valid.name)) return { error: "forbidden" };
    if (this.store.load(valid.name)) return { error: "taken" };
    const pinError = validatePin(pin);
    return pinError ? { error: pinError } : { name: valid.name };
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
