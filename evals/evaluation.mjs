// Pure helpers for validating and scoring manually run Codex tasks.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

export const DEFAULT_PASS_THRESHOLD = 0.8;
const DEFAULTS = {
  sandboxProfile: "read-only",
  installFrontendDependencies: false,
  setupFiles: {},
  checks: [],
  requiredPatterns: [],
  forbiddenPatterns: [],
};
const SANDBOX_PROFILES = new Set(["read-only", "workspace-write"]);
export const TASK_CHECKS = new Set([
  "new-flyway-migration-adds-job-title",
  "shared-list-empty-message-composition",
]);

function safeRelativePath(value) {
  return (
    typeof value === "string" &&
    !value.includes("\\") &&
    !value.startsWith("/") &&
    !/^[A-Za-z]:/.test(value) &&
    !value.split("/").includes("..")
  );
}

export function validateTask(task, sourceName) {
  const problems = [];
  if (!task || typeof task !== "object" || Array.isArray(task))
    throw new Error(`${sourceName}: task must be an object`);
  if (typeof task.name !== "string" || !/^[a-z0-9-]+$/.test(task.name))
    problems.push("name must be kebab-case");
  if (typeof task.description !== "string" || !task.description.trim())
    problems.push("description is required");
  if (typeof task.prompt !== "string" || !task.prompt.trim())
    problems.push("prompt is required");
  const complete = { ...DEFAULTS, ...task };
  if (
    ["allowedTools", "maximumTurns", "maximumBudgetInDollars"].some((key) =>
      Object.hasOwn(task, key),
    )
  ) {
    problems.push(
      "legacy provider-specific tool or budget limits are unsupported; use a sandboxProfile",
    );
  }
  if (!SANDBOX_PROFILES.has(complete.sandboxProfile))
    problems.push("sandboxProfile must be read-only or workspace-write");
  if (typeof complete.installFrontendDependencies !== "boolean")
    problems.push("installFrontendDependencies must be boolean");
  if (
    !complete.setupFiles ||
    typeof complete.setupFiles !== "object" ||
    Array.isArray(complete.setupFiles)
  )
    problems.push("setupFiles must be an object");
  if (
    !Array.isArray(complete.checks) ||
    !Array.isArray(complete.requiredPatterns) ||
    !Array.isArray(complete.forbiddenPatterns)
  )
    problems.push("checks and pattern lists must be arrays");
  const requiredPatterns = Array.isArray(complete.requiredPatterns)
    ? complete.requiredPatterns
    : [];
  const forbiddenPatterns = Array.isArray(complete.forbiddenPatterns)
    ? complete.forbiddenPatterns
    : [];
  const setupFiles =
    complete.setupFiles &&
    typeof complete.setupFiles === "object" &&
    !Array.isArray(complete.setupFiles)
      ? complete.setupFiles
      : {};
  const checks = Array.isArray(complete.checks) ? complete.checks : [];
  if (!checks.length && !requiredPatterns.length && !forbiddenPatterns.length) {
    problems.push(
      "at least one check, required pattern or forbidden pattern is needed",
    );
  }
  for (const pattern of [...requiredPatterns, ...forbiddenPatterns]) {
    try {
      new RegExp(pattern, "i");
    } catch {
      problems.push("an evaluation pattern is invalid");
    }
  }
  for (const check of checks)
    if (!TASK_CHECKS.has(check))
      problems.push("checks must use a supported deterministic check ID");
  const paths = Object.keys(setupFiles);
  for (const filePath of paths)
    if (!safeRelativePath(filePath))
      problems.push("fixture paths must stay inside the disposable checkout");
  if (
    complete.installFrontendDependencies &&
    complete.sandboxProfile !== "workspace-write"
  ) {
    problems.push("frontend dependencies require the workspace-write profile");
  }
  if (problems.length)
    throw new Error(`${sourceName}: ${[...new Set(problems)].join("; ")}`);
  return complete;
}

function git(root, args) {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function fileInside(root, relativePath) {
  const realRoot = realpathSync(root);
  const file = path.resolve(realRoot, relativePath);
  if (!file.startsWith(`${realRoot}${path.sep}`) || !existsSync(file))
    return null;
  const realFile = realpathSync(file);
  return realFile.startsWith(`${realRoot}${path.sep}`) ? realFile : null;
}

function checkNewMigrationAddsJobTitle(root, baseRevision) {
  const directory = "server/src/main/resources/db/migration";
  const changes = git(root, [
    "diff",
    "--name-status",
    "-z",
    baseRevision,
    "--",
    directory,
  ])
    .split("\0")
    .filter(Boolean);
  const added = [];
  for (let index = 0; index < changes.length; ) {
    const status = changes[index++];
    const file = changes[index++];
    if (status !== "A") return false;
    added.push(file);
  }
  added.push(
    ...git(root, [
      "ls-files",
      "--others",
      "--exclude-standard",
      "--",
      directory,
    ])
      .split("\n")
      .filter(Boolean),
  );
  return added.some((file) => {
    if (!/\/V\d+__[a-z0-9_]+\.sql$/.test(file)) return false;
    const safeFile = fileInside(root, file);
    return safeFile && /job_title/i.test(readFileSync(safeFile, "utf8"));
  });
}

function checkSharedListEmptyMessage(root) {
  const file = fileInside(
    root,
    "client/packages/ui/src/components/list-empty-message.tsx",
  );
  if (!file) return false;
  const source = readFileSync(file, "utf8");
  return (
    /ActionButton/.test(source) &&
    /@eventorch\/icons/.test(source) &&
    !/primitives\//.test(source) &&
    !/@radix-ui\//.test(source) &&
    !/<svg\b/.test(source) &&
    !/\p{Extended_Pictographic}/u.test(source)
  );
}

/** Runs a closed, deterministic check against model output without a shell. */
export function runTaskCheck(check, root, baseRevision) {
  if (!TASK_CHECKS.has(check)) throw new Error("Unsupported task check ID");
  if (check === "new-flyway-migration-adds-job-title")
    return checkNewMigrationAddsJobTitle(root, baseRevision);
  if (check === "shared-list-empty-message-composition")
    return checkSharedListEmptyMessage(root);
  return false;
}

export function judgeReply(task, replyText) {
  const failures = [];
  for (const pattern of task.requiredPatterns)
    if (!new RegExp(pattern, "i").test(replyText))
      failures.push(`reply did not match required pattern ${pattern}`);
  for (const pattern of task.forbiddenPatterns)
    if (new RegExp(pattern, "i").test(replyText))
      failures.push(`reply matched forbidden pattern ${pattern}`);
  return failures;
}

export function summariseResults(
  results,
  passThreshold = DEFAULT_PASS_THRESHOLD,
) {
  const passedCount = results.filter(
    (result) => result.failures.length === 0,
  ).length;
  const passRate = results.length === 0 ? 0 : passedCount / results.length;
  const lines = [
    "## Codex evaluations",
    "",
    `${passedCount} of ${results.length} passed (${(passRate * 100).toFixed(0)}%). The threshold is ${(passThreshold * 100).toFixed(0)}%.`,
    "",
    "| Evaluation | Result | Details |",
    "| --- | --- | --- |",
    ...results.map((result) => {
      const details =
        result.failures.join("; ").replaceAll("|", "\\|") ||
        "All checks passed";
      return `| ${result.name} | ${result.failures.length === 0 ? "Pass" : "Fail"} | ${details} |`;
    }),
    "",
  ];
  return {
    passed: passRate >= passThreshold,
    passRate,
    report: `${lines.join("\n")}\n`,
  };
}
