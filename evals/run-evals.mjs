// Runs existing eval tasks in disposable clones. The owner's checkout is never reset.
// Default provider remains Claude; unsupported Codex limits fail explicitly.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readCommandLineOptions } from "../scripts/command-line-options.mjs";
import { judgeReply, summariseResults, validateTask } from "./evaluation.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TIMEOUT = 15 * 60 * 1000;

/** Executes an argument array without shell expansion and bounds captured output. */
function execute(command, args, cwd, input) {
  return spawnSync(command, args, {
    cwd,
    input,
    encoding: "utf8",
    timeout: TIMEOUT,
    maxBuffer: 16 * 1024 * 1024,
  });
}

/** Rejects traversal and symlink escapes when staging fixtures and hidden checks. */
function fixturePath(root, relative) {
  if (
    typeof relative !== "string" ||
    path.isAbsolute(relative) ||
    relative.split(/[\\/]/).includes("..")
  ) {
    throw new Error("Fixture path must stay inside the disposable checkout");
  }
  const destination = path.resolve(root, relative);
  if (!destination.startsWith(root + path.sep))
    throw new Error("Fixture escapes checkout");
  let parent = destination;
  while (!existsSync(parent)) parent = path.dirname(parent);
  const actual = realpathSync(parent);
  if (actual !== root && !actual.startsWith(root + path.sep))
    throw new Error("Fixture symlink escapes checkout");
  return destination;
}

/** Runs Claude with each task's original restrictions, turn limit and dollar budget. */
function runClaude(task, cwd) {
  const result = execute(
    "claude",
    [
      "-p",
      "--output-format",
      "json",
      "--max-turns",
      String(task.maximumTurns),
      "--max-budget-usd",
      String(task.maximumBudgetInDollars),
      "--permission-mode",
      "acceptEdits",
      "--allowedTools",
      task.allowedTools,
    ],
    cwd,
    task.prompt,
  );
  if (result.error || result.status !== 0)
    return {
      replyText: "",
      failure: `Claude did not complete (exit ${result.status ?? "unavailable"}).`,
    };
  try {
    const reply = JSON.parse(result.stdout);
    if (reply.is_error)
      return { replyText: "", failure: "Claude reported an evaluation error." };
    return {
      replyText: String(reply.result ?? ""),
      costInDollars: reply.total_cost_usd,
    };
  } catch {
    return { replyText: "", failure: "Claude returned no valid result JSON." };
  }
}

/** Makes unsupported provider semantics explicit instead of widening task permissions. */
function providerPrerequisite(agent) {
  if (agent === "codex") {
    return "Codex evals are NOT VERIFIED: the reviewed CLI has no proven mapping for task.allowedTools, maximumTurns and maximumBudgetInDollars. Native hook trust and bounded provider execution must be demonstrated before paid execution. No task was executed.";
  }
  const version = execute("claude", ["--version"], ROOT);
  return version.error || version.status !== 0
    ? "Claude Code is unavailable. No task was executed."
    : null;
}

/** Clones committed source without inheriting the caller's ignored files or credentials. */
function runTask(task, revision) {
  const temporary = mkdtempSync(path.join(os.tmpdir(), "ai-sdlc-eval-"));
  const checkout = path.join(temporary, "repo");
  const failures = [];
  let reply = {};
  try {
    const clone = execute(
      "git",
      [
        "clone",
        "--local",
        "--no-hardlinks",
        "--no-checkout",
        "--quiet",
        ROOT,
        checkout,
      ],
      ROOT,
    );
    if (clone.status !== 0) throw new Error("Disposable clone failed");
    const checked = execute(
      "git",
      ["checkout", "--quiet", "--detach", revision],
      checkout,
    );
    if (checked.status !== 0) throw new Error("Disposable checkout failed");
    // Cloning a local repo must not leave a writable remote back to the owner's tree.
    if (execute("git", ["remote", "remove", "origin"], checkout).status !== 0)
      throw new Error("Could not remove clone remote");
    for (const [file, content] of Object.entries(task.setupFiles)) {
      const destination = fixturePath(checkout, file);
      mkdirSync(path.dirname(destination), { recursive: true });
      writeFileSync(destination, content);
    }
    // Materialize clone-local dependencies from the CI-warmed store. Do not
    // link writable node_modules back to the owner's checkout or run scripts.
    if (
      /\bpnpm\b/.test(task.allowedTools) ||
      task.checks.some((command) => /\bpnpm\b/.test(command))
    ) {
      const install = execute(
        "pnpm",
        [
          "--dir",
          "client",
          "install",
          "--frozen-lockfile",
          "--offline",
          "--ignore-scripts",
        ],
        checkout,
      );
      if (install.status !== 0)
        throw new Error(
          "Disposable frontend dependencies are unavailable in the offline package store. Warm it with the repository's frozen-lockfile install before evaluation.",
        );
    }
    reply = runClaude(task, checkout);
    if (reply.failure) failures.push(reply.failure);
    failures.push(...judgeReply(task, reply.replyText ?? ""));
    if (!reply.failure) {
      for (const hidden of task.hiddenChecks) {
        const destination = fixturePath(checkout, hidden.destination);
        mkdirSync(path.dirname(destination), { recursive: true });
        copyFileSync(fixturePath(checkout, hidden.source), destination);
      }
      for (const command of task.checks) {
        // Check commands are reviewed repository task definitions, not model output.
        const result = spawnSync(command, {
          cwd: checkout,
          shell: true,
          encoding: "utf8",
          timeout: TIMEOUT,
          maxBuffer: 16 * 1024 * 1024,
        });
        if (result.status !== 0)
          failures.push("A repository task check failed.");
      }
    }
  } catch (error) {
    failures.push(error.message);
  } finally {
    // Remove only the exact newly allocated temporary directory, even after failure.
    rmSync(temporary, { recursive: true, force: true });
  }
  console.log(`${task.name}: ${failures.length === 0 ? "Pass" : "Fail"}`);
  return { name: task.name, failures, costInDollars: reply.costInDollars };
}

/** Selects committed tasks and refuses to mistake missing prerequisites for success. */
function main() {
  const options = readCommandLineOptions(process.argv.slice(2));
  const agent = options.agent ?? "claude";
  if (!["claude", "codex"].includes(agent))
    throw new Error("Use --agent claude or --agent codex");
  const tasks = readdirSync(path.join(ROOT, "evals/tasks"))
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) =>
      validateTask(
        JSON.parse(readFileSync(path.join(ROOT, "evals/tasks", file), "utf8")),
        file,
      ),
    )
    .filter((task) => !options.task || task.name === options.task);
  if (!tasks.length) throw new Error("No eval tasks matched");
  const prerequisite = providerPrerequisite(agent);
  const heading = `Provider: ${agent}. Cost is reported only when the provider returns it.\n`;
  if (prerequisite) {
    const report = heading + prerequisite + "\n";
    process.stdout.write(report);
    if (typeof options.summary === "string")
      appendFileSync(options.summary, report);
    process.exitCode = 1;
    return;
  }
  const status = execute("git", ["status", "--porcelain"], ROOT);
  if (status.status !== 0 || status.stdout.trim())
    throw new Error(
      "Commit reviewed eval inputs first; evaluations run committed source only. Do not stash unrelated work for the runner.",
    );
  const revision = execute("git", ["rev-parse", "HEAD"], ROOT);
  if (revision.status !== 0)
    throw new Error("Cannot identify committed eval revision");
  const summary = summariseResults(
    tasks.map((task) => runTask(task, revision.stdout.trim())),
  );
  const report =
    heading + `Revision: ${revision.stdout.trim()}\n` + summary.report;
  process.stdout.write(report);
  if (typeof options.summary === "string")
    appendFileSync(options.summary, report);
  if (!summary.passed) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
