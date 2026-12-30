import type { DatabaseSync } from "node:sqlite";
import type { CrewJobId } from "@prymoris/shared";
import { openDatabase, transaction } from "../database";

/** How a crew job went, to balance the jobs with (see Crew jobs in docs/DESIGN.md). */
export interface CrewResult {
  job: CrewJobId;
  /** Real time (ms since 1970). */
  startedAt: number;
  durationMs: number;
  /** Players of the server itself. */
  helpers: number;
  averageTempo: number;
  topTempo: number;
  /** How often something went well (a blade, a catch, a field, ...), and wrong. */
  good: number;
  bad: number;
  /** Everybody that took part: the XP it got, and how long it was there. */
  players: { name: string; xp: number; durationMs: number }[];
}

/** The results of all crew jobs, in tables of their own in the same SQLite file as the characters. */
export class CrewStore {
  private db: DatabaseSync;

  constructor(path: string) {
    this.db = openDatabase(path);
    this.db.exec(`CREATE TABLE IF NOT EXISTS crew_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      helpers INTEGER NOT NULL,
      average_tempo REAL NOT NULL,
      top_tempo REAL NOT NULL,
      good INTEGER NOT NULL,
      bad INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS crew_session_players (
      session_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      xp INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      PRIMARY KEY (session_id, name)
    );
    CREATE INDEX IF NOT EXISTS crew_session_names ON crew_session_players (name)`);
  }

  add(result: CrewResult): void {
    transaction(this.db, () => {
      const { lastInsertRowid } = this.db
        .prepare("INSERT INTO crew_sessions (job, started_at, duration_ms, helpers, average_tempo, top_tempo, good, bad) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(result.job, result.startedAt, Math.round(result.durationMs), result.helpers, result.averageTempo, result.topTempo, result.good, result.bad);
      const add = this.db.prepare("INSERT INTO crew_session_players (session_id, name, xp, duration_ms) VALUES (?, ?, ?, ?)");
      for (const p of result.players) add.run(lastInsertRowid, p.name, p.xp, Math.round(p.durationMs));
    });
  }

  /** All results, the oldest first. */
  all(): CrewResult[] {
    const sessions = this.db.prepare("SELECT * FROM crew_sessions ORDER BY id").all() as unknown as { id: number; job: CrewJobId; started_at: number; duration_ms: number; helpers: number; average_tempo: number; top_tempo: number; good: number; bad: number }[];
    const players = this.db.prepare("SELECT name, xp, duration_ms AS durationMs FROM crew_session_players WHERE session_id = ? ORDER BY rowid");
    return sessions.map((s) => ({ job: s.job, startedAt: s.started_at, durationMs: s.duration_ms, helpers: s.helpers, averageTempo: s.average_tempo, topTempo: s.top_tempo, good: s.good, bad: s.bad, players: (players.all(s.id) as unknown as CrewResult["players"]).map((p) => ({ ...p })) }));
  }

  /** A character has another name: its results go along. */
  rename(name: string, newName: string): void {
    this.db.prepare("UPDATE OR IGNORE crew_session_players SET name = ? WHERE name = ?").run(newName, name);
  }

  close(): void {
    this.db.close();
  }
}
