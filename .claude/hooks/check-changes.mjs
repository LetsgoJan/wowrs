// Hook: typecheck and test when TypeScript files changed (uncommitted), before Claude commits (PreToolUse) and before
// it says it is done (Stop). On failure it blocks that and gives Claude the errors to fix.
import { execSync } from "node:child_process";

const input = JSON.parse(await new Promise((resolve) => {
  let data = "";
  process.stdin.on("data", (c) => (data += c));
  process.stdin.on("end", () => resolve(data || "{}"));
}));

const beforeCommit = input.hook_event_name === "PreToolUse";
// Only a commit is checked, not the other commands.
if (beforeCommit && !/\bgit\b[^\n;&|]*\scommit\b/.test(input.tool_input?.command ?? "")) process.exit(0);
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
    const reason = `\`${command}\` fails on the uncommitted changes. Fix it before ${beforeCommit ? "committing" : "finishing"}:\n${output}`;
    console.log(JSON.stringify(
      beforeCommit
        ? { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }
        : { decision: "block", reason },
    ));
    process.exit(0);
  }
}
