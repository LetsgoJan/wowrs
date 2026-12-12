// Stop hook: before Claude says it is done, typecheck and test when TypeScript files changed
// (uncommitted). On failure it blocks the stop and gives Claude the errors to fix.
import { execSync } from "node:child_process";

const input = JSON.parse(await new Promise((resolve) => {
  let data = "";
  process.stdin.on("data", (c) => (data += c));
  process.stdin.on("end", () => resolve(data || "{}"));
}));

// Already continuing because of this hook: do not loop.
if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const changed = execSync("git status --porcelain", { cwd, encoding: "utf8" })
  .split("\n")
  .some((line) => /\.tsx?"?$/.test(line.trim()));
if (!changed) process.exit(0);

for (const command of ["npm run typecheck", "npm test"]) {
  try {
    execSync(command, { cwd, encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    const output = `${e.stdout ?? ""}\n${e.stderr ?? ""}`.trim().split("\n").slice(-60).join("\n");
    console.log(JSON.stringify({
      decision: "block",
      reason: `\`${command}\` fails on the uncommitted changes. Fix it before finishing:\n${output}`,
    }));
    process.exit(0);
  }
}
