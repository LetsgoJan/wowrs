import {
  ARENA,
  ARENA_CHANGED_MS,
  ARENA_COUNTDOWN_MS,
  ARENA_NOTICES,
  ARENA_START_DISTANCE,
  BARRACKS,
  DEFAULT_ARENA_SETTINGS,
  afterMatch,
  arenaDoorHint,
  isGuestName,
  newArenaRecord,
  type ArenaFighter,
  type ArenaMatch,
  type ArenaRecord,
  type ArenaSettings,
} from "@prymoris/shared";
import { setBalanced, type Ball } from "./ball";
import { startCountdown } from "./arena";
import type { PlayerDeath, World } from "./world";

/** A match that just ended, with what to tell its two players. */
export interface FinishedMatch {
  match: ArenaMatch;
  players: { id: string; text: string }[];
}

/** Two players that fight a duel or ranked match, with the settings it started with. */
interface Fight {
  ids: [string, string];
  settings: ArenaSettings;
  /** Until the fight starts (ms), and how long it has lasted since. */
  countdownMs: number;
  ms: number;
}

/**
 * Who may come into the arena and what they fight for (see Arena in docs/DESIGN.md): the settings of the board in the
 * barracks, and the duel or ranked match that is going on. A player that is in the arena for a match without an
 * opponent waits: nothing is paid yet, and it can leave. What fighting itself does is in arena.ts and attacks.ts.
 */
export class ArenaHall {
  settings: ArenaSettings = { ...DEFAULT_ARENA_SETTINGS };
  private msSinceChange = ARENA_CHANGED_MS;
  private fight: Fight | null = null;
  private finished: FinishedMatch[] = [];

  constructor(
    private town: World,
    private barracks: World,
    private now: () => number = Date.now,
  ) {}

  /** The names of the players in the arena. */
  inside(): string[] {
    return this.town.playersInArena().map((p) => p.name);
  }

  /** Changes the settings, but only while nobody is in the arena; returns why not, or null. */
  change(settings: ArenaSettings): string | null {
    if (this.town.playersInArena().length > 0) return ARENA_NOTICES.notEmpty;
    const { mode, levels, stake } = this.settings;
    if (mode === settings.mode && levels === settings.levels && stake === settings.stake) return null;
    this.settings = { ...settings };
    this.msSinceChange = 0;
    return null;
  }

  /** What the door to the arena says now. */
  doorHint(): string {
    return this.isFull() ? ARENA_NOTICES.full : arenaDoorHint(this.settings);
  }

  /** Why this player cannot come in now, or null when it can. */
  refuses(player: Ball): string | null {
    if (this.msSinceChange < ARENA_CHANGED_MS) return ARENA_NOTICES.justChanged;
    if (this.isFull()) return ARENA_NOTICES.full;
    if (this.settings.mode === "ranked" && isGuestName(player.name)) return ARENA_NOTICES.guest;
    if ((player.coins ?? 0) < this.settings.stake) return ARENA_NOTICES.tooPoor;
    return null;
  }

  /** This player just came in through the door. The second one of a duel or ranked match starts it. */
  entered(player: Ball): void {
    if (this.settings.levels === "balanced") setBalanced(player, true);
    if (this.settings.mode === "freeForAll") return;
    const other = this.town.playersInArena().find((p) => p.id !== player.id);
    if (other) this.start(other, player);
    else this.tell(player.id, ARENA_NOTICES.waiting);
  }

  /** Is this player in a duel or ranked match that is going on? */
  isFighting(id: string): boolean {
    return this.fight?.ids.includes(id) ?? false;
  }

  /** After the tick of the world: the countdown and the fight go on, and it is over when somebody died. */
  tick(dtMs: number): void {
    this.msSinceChange += dtMs;
    const { fight } = this;
    if (!fight) return;
    if (fight.countdownMs > 0) {
      const before = Math.ceil(fight.countdownMs / 1000);
      fight.countdownMs -= dtMs;
      const left = Math.max(0, Math.ceil(fight.countdownMs / 1000));
      if (left !== before) for (const id of fight.ids) this.tell(id, left > 0 ? `The fight starts in ${left}` : "Fight!");
    } else fight.ms += dtMs;
    const alive = fight.ids.map((id) => this.town.hasBall(id));
    if (alive[0] && alive[1]) return;
    this.finish(alive[0] ? 0 : alive[1] ? 1 : null);
  }

  /** A player leaves the game: in a match it loses. To call before it is saved. */
  forfeit(id: string): void {
    if (this.fight && this.isFighting(id)) this.finish(this.fight.ids[0] === id ? 1 : 0);
  }

  /** The match of this player does not count (a developer changed its character): both get their stake back. */
  cancel(id: string): void {
    const { fight } = this;
    if (!fight || !this.isFighting(id)) return;
    this.fight = null;
    for (const fighter of fight.ids) {
      const ball = this.town.player(fighter);
      if (!ball) continue;
      ball.coins = (ball.coins ?? 0) + (ball.stake ?? 0);
      this.toBarracks(ball);
    }
  }

  /** The matches that ended since the previous call. */
  takeFinished(): FinishedMatch[] {
    const { finished } = this;
    this.finished = [];
    return finished;
  }

  private isFull(): boolean {
    return this.settings.mode !== "freeForAll" && (this.fight !== null || this.town.playersInArena().length >= 2);
  }

  private start(first: Ball, second: Ball): void {
    const { settings } = this;
    [first, second].forEach((player, i) => {
      const ball = this.town.takePlayer(player.id)!;
      this.town.putPlayerOnSpawn(ball, { x: ARENA.x + (i === 0 ? -1 : 1) * ARENA_START_DISTANCE, y: ARENA.y });
      ball.health = ball.maxHealth;
      ball.coins = (ball.coins ?? 0) - settings.stake;
      ball.stake = settings.stake;
      startCountdown(ball);
      this.tell(ball.id, `The fight starts in ${ARENA_COUNTDOWN_MS / 1000}`);
    });
    this.fight = { ids: [first.id, second.id], settings, countdownMs: ARENA_COUNTDOWN_MS, ms: 0 };
  }

  /**
   * The match is over: the winner gets both stakes and is in the barracks again, and a ranked match changes both
   * ratings. Who died did so in this tick: its progress still has to be saved, with its own stake in its coins.
   */
  private finish(winner: 0 | 1 | null): void {
    const { ids, settings, ms } = this.fight!;
    this.fight = null;
    const sides = ids.map((id) => ({ id, ball: this.town.player(id), death: this.town.deathOf(id) }));
    const before = sides.map(({ ball, death }) => ball?.arena ?? death?.progress.arena ?? newArenaRecord());
    const names = sides.map(({ ball, death }) => ball?.name ?? death?.name ?? "?");
    const fighters = sides.map((side, i): ArenaFighter => {
      const score = winner === null ? 0.5 : winner === i ? 1 : 0;
      const after = settings.mode === "ranked" ? afterMatch(before[i], before[1 - i].rating, score) : null;
      settle(side, score, settings.stake, after);
      return { name: names[i], ...(after ? { rating: after.rating, change: after.rating - before[i].rating } : {}) };
    }) as [ArenaFighter, ArenaFighter];
    for (const [i, { ball }] of sides.entries()) if (ball && winner === i) this.toBarracks(ball);
    this.finished.push({
      match: {
        mode: settings.mode === "ranked" ? "ranked" : "duel",
        levels: settings.levels,
        stake: settings.stake,
        fighters,
        winner,
        durationMs: Math.round(ms),
        endedAt: this.now(),
      },
      players: ids.map((id, i) => ({ id, text: resultText(winner === null ? null : winner === i, names[1 - i], settings.stake, fighters[i]) })),
    });
  }

  /** Back through the door, with full health and its own levels. */
  private toBarracks(player: Ball): void {
    const ball = this.town.takePlayer(player.id);
    if (!ball) return;
    this.town.jobs.takeEvents(ball.id); // the result tells it all
    this.barracks.putPlayerOnSpawn(ball, BARRACKS.back!.inside.arrive);
    ball.health = ball.maxHealth;
  }

  private tell(id: string, text: string): void {
    this.town.jobs.tell(id, { type: "questNews", text });
  }
}

/** What a match does to one of its players: its coins and its rating. */
function settle({ ball, death }: { ball: Ball | undefined; death: PlayerDeath | undefined }, score: number, stake: number, record: ArenaRecord | null): void {
  if (ball) {
    // Its stake is not in its coins any more.
    ball.coins = (ball.coins ?? 0) + 2 * score * stake;
    delete ball.stake;
    if (record) ball.arena = record;
  } else if (death) {
    if (score === 0) death.progress.coins -= stake;
    if (record) death.progress.arena = record;
  }
}

function resultText(won: boolean | null, opponent: string, stake: number, { rating, change }: ArenaFighter): string {
  const parts = [won === null ? `A draw against ${opponent}.` : won ? `You won against ${opponent}!` : `You lost against ${opponent}.`];
  if (stake > 0) {
    const coins = `${stake.toLocaleString("en-US")} coins`;
    parts.push(won === null ? "You keep your stake." : won ? `You win ${coins}.` : `You lose ${coins}.`);
  }
  if (rating !== undefined && change !== undefined) parts.push(`Arena rating: ${rating} (${change >= 0 ? "+" : ""}${change}).`);
  return parts.join(" ");
}
