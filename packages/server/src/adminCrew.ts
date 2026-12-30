import type { DatabaseSync } from "node:sqlite";
import { CREW_INFO, CREW_JOBS, type AdminValues, type CrewJobId } from "@prymoris/shared";
import { rowId } from "./database";

interface SessionRow {
  id: number;
  job: string;
  started_at: number;
  duration_ms: number;
  helpers: number;
  average_tempo: number;
  top_tempo: number;
  good: number;
  bad: number;
  players: string;
  xp_per_hour: number;
}
interface PlayerRow {
  name: string;
  xp: number;
  duration_ms: number;
}

/** A player that was there shorter says little about the most XP per hour (ms). */
const BEST_MIN_MS = 60_000;

/** The names of the jobs as the game shows them, in SQL: a search and the order go by them. */
const JOB_NAME = `CASE job ${CREW_JOBS.map((job) => `WHEN '${job}' THEN '${CREW_INFO[job].name.replaceAll("'", "''")}'`).join(" ")} ELSE job END`;
const ofPlayers = (what: string) => `(SELECT ${what} FROM crew_session_players p WHERE p.session_id = crew_sessions.id)`;
const PLAYERS = `coalesce(${ofPlayers("group_concat(p.name, ', ' ORDER BY p.rowid)")}, '')`;
/** What one player got per hour, on average. */
const XP_PER_HOUR = `coalesce(${ofPlayers("sum(p.xp) * 3600000.0 / nullif(sum(p.duration_ms), 0)")}, 0)`;

/** The list of the crew jobs: see LISTS in adminTables.ts. */
export const CREW_LIST = {
  columns: `*, ${PLAYERS} AS players, ${XP_PER_HOUR} AS xp_per_hour`,
  search: [JOB_NAME, PLAYERS],
  order: "id DESC",
  sorts: ["started_at", JOB_NAME, PLAYERS, "duration_ms", XP_PER_HOUR, "average_tempo", "good", "bad", "helpers"],
};

/** How the crew jobs went, in the admin window (see Admin in docs/DESIGN.md). CrewStore makes the tables and fills them. */
export class CrewTables {
  constructor(private readonly db: DatabaseSync) {}

  listRow(raw: unknown): { key: string; cells: (string | number)[] } {
    const row = raw as SessionRow;
    return { key: String(row.id), cells: [row.started_at, jobName(row.job), row.players, row.duration_ms, Math.round(row.xp_per_hour), row.average_tempo.toFixed(1), row.good, row.bad, row.helpers] };
  }

  open(key: string): AdminValues | null {
    const row = this.db.prepare("SELECT * FROM crew_sessions WHERE id = ?").get(rowId(key)) as Omit<SessionRow, "players" | "xp_per_hour"> | undefined;
    if (!row) return null;
    const players = this.db.prepare("SELECT name, xp, duration_ms FROM crew_session_players WHERE session_id = ? ORDER BY rowid").all(row.id) as unknown as PlayerRow[];
    return {
      id: String(row.id),
      job: jobName(row.job),
      started_at: String(row.started_at),
      duration_ms: String(row.duration_ms),
      players: players.map((p) => `${p.name}: ${number(p.xp)} XP in ${Math.round(p.duration_ms / 1000)} s (${number(perHour(p.xp, p.duration_ms))} per hour)`).join("\n"),
      helpers: String(row.helpers),
      average_tempo: String(row.average_tempo),
      top_tempo: String(row.top_tempo),
      good: String(row.good),
      bad: String(row.bad),
    };
  }

  delete(key: string): void {
    this.db.prepare("DELETE FROM crew_session_players WHERE session_id = ?").run(rowId(key));
    this.db.prepare("DELETE FROM crew_sessions WHERE id = ?").run(rowId(key));
  }

  /**
   * A row per job, with the columns of ADMIN_CREW_AVERAGES. Everything counts by its time, so a long session counts for
   * more than a short one. Sessions with a helper of the server do not count: a bot plays differently.
   */
  averages(): string[][] {
    const sessions = this.db.prepare("SELECT job, count(*) AS sessions, sum(duration_ms) AS ms, sum(average_tempo * duration_ms) / nullif(sum(duration_ms), 0) AS tempo FROM crew_sessions WHERE helpers = 0 GROUP BY job").all() as unknown as { job: string; sessions: number; ms: number; tempo: number | null }[];
    const players = this.db
      .prepare(
        `SELECT s.job, count(DISTINCT p.name) AS players, sum(p.xp) AS xp, sum(p.duration_ms) AS ms, max(CASE WHEN p.duration_ms >= ${BEST_MIN_MS} THEN p.xp * 3600000.0 / p.duration_ms END) AS best
         FROM crew_sessions s JOIN crew_session_players p ON p.session_id = s.id WHERE s.helpers = 0 GROUP BY s.job`,
      )
      .all() as unknown as { job: string; players: number; xp: number; ms: number; best: number | null }[];
    return CREW_JOBS.map((job) => {
      const s = sessions.find((r) => r.job === job);
      const p = players.find((r) => r.job === job);
      if (!s) return [CREW_INFO[job].name, "0", "", "", "", "", ""];
      return [CREW_INFO[job].name, String(s.sessions), String(p?.players ?? 0), String(Math.round(s.ms / s.sessions)), p ? String(perHour(p.xp, p.ms)) : "", p?.best ? String(Math.round(p.best)) : "", (s.tempo ?? 0).toFixed(1)];
    });
  }
}

const jobName = (job: string): string => CREW_INFO[job as CrewJobId]?.name ?? job;
const perHour = (xp: number, ms: number): number => (ms > 0 ? Math.round((xp * 3_600_000) / ms) : 0);
const number = (n: number): string => n.toLocaleString("en-US");
