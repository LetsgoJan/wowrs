import { CREW_JOBS } from "@prymoris/shared";
import { playCrew } from "./testCrew";

/** npx tsx src/crew/measure.ts <job> <good|lazy> [seeds] [minutes] [players]: the XP per hour of bots, to balance XP_PER_POINT with. */
const [kind, skill, seeds = "3", minutes = "4", players = "2"] = process.argv.slice(2);
const job = CREW_JOBS.find((j) => j === kind);
if (!job || (skill !== "good" && skill !== "lazy")) throw new Error(`choose one of ${CREW_JOBS.join(", ")} and good or lazy`);
const runs = Array.from({ length: Number(seeds) }, (_, i) => playCrew(job, skill, Number(minutes), i + 1, Number(players)));
console.log(job, skill, runs.map((r) => `${r.xpPerHour} (tempo ${r.tempo.toFixed(1)}, top ${r.topTempo.toFixed(1)}, +${r.good} -${r.bad})`).join(" | "));
