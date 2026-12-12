import { validatePin, type ServerMessage } from "@wowrs/shared";
import { PinAttempts } from "./pinAttempts";
import type { CharacterStore } from "./characterStore";
import { scryptPins, type PinHasher } from "./pins";
import type { World } from "./world";

/**
 * Characters: a name with a PIN. Joins a connection as its character (creating it the first
 * time a name is used) and saves the progress of characters (see docs/DESIGN.md).
 */
export class Characters {
  /** Connections busy joining (checking the PIN). */
  private joining = new Set<string>();
  /** PIN checks per IP address, to limit guessing. */
  private attempts = new PinAttempts();

  constructor(
    private world: World,
    private store: CharacterStore,
    private pins: PinHasher = scryptPins,
    /** Current time (ms); injectable for tests. */
    private now: () => number = Date.now,
  ) {}

  /**
   * Joins connection `id` (from IP address `ip`) as the character `rawName`, if the PIN is right. Returns the reply
   * for the connection, or null when it should be ignored (already in the world, already
   * joining, or it left while joining).
   */
  async join(id: string, rawName: string, pin: string, ip: string): Promise<ServerMessage | null> {
    if (this.world.hasBall(id) || this.joining.has(id)) return null;
    const name = this.world.validatePlayerName(rawName);
    if (!name.ok) return { type: "joinError", error: name.error };
    const pinError = validatePin(pin);
    if (pinError) return { type: "joinError", error: pinError };

    const stored = this.store.load(name.name);
    // Every check of an existing name's PIN counts for the address until it turns out right;
    // counting before the check also covers many connections guessing at the same time.
    const attempt = stored ? this.attempts.start(ip, this.now()) : null;
    if (attempt === false) return { type: "joinError", error: "too-many-attempts" };

    this.joining.add(id);
    let pinOk = true;
    let newHash = "";
    let stillHere: boolean;
    try {
      if (stored) pinOk = await this.pins.verify(pin, stored.pinHash);
      else newHash = await this.pins.hash(pin);
    } finally {
      // leave() removes it when the connection closed while waiting.
      stillHere = this.joining.delete(id);
    }
    if (pinOk && attempt !== null) this.attempts.forget(ip, attempt);
    if (!stillHere) return null;
    if (!pinOk) return { type: "joinError", error: "wrong-pin" };

    // Load again: the character may have been saved (or created) while the PIN was checked.
    const current = stored ? (this.store.load(name.name) ?? stored) : undefined;
    const added = this.world.addPlayer(id, name.name, { progress: current?.progress });
    if (!added.ok) return { type: "joinError", error: added.error };
    if (!current && !this.store.create(name.name, newHash, this.world.progress(id)!)) {
      // Someone else created this name in the meantime.
      this.world.removePlayer(id);
      return { type: "joinError", error: "taken" };
    }
    return { type: "joined", id };
  }

  /** Connection `id` disconnects: its character is saved and leaves the world. */
  leave(id: string): void {
    this.joining.delete(id);
    this.saveOne(id);
    this.world.removePlayer(id);
  }

  /** Saves every character in the world. */
  saveAll(ids: Iterable<string>): void {
    const entries = [];
    for (const id of ids) {
      const name = this.world.playerName(id);
      const progress = this.world.progress(id);
      if (name && progress) entries.push({ name, progress });
    }
    this.store.save(entries);
  }

  /** Saves the characters that died: they keep their progress and start on the player spawn next time. */
  saveDeaths(): void {
    this.store.save(this.world.takePlayerDeaths());
  }

  private saveOne(id: string): void {
    this.saveAll([id]);
  }
}
