import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import {
  judgeReply,
  runTaskCheck,
  summariseResults,
  validateTask,
} from "./evaluation.mjs";

const TASKS_DIRECTORY = new URL("./tasks/", import.meta.url);
const temporaryDirectories = [];
after(() => {
  for (const directory of temporaryDirectories)
    rmSync(directory, { recursive: true, force: true });
});

function temporaryRepository() {
  const root = mkdtempSync(path.join(os.tmpdir(), "ai-sdlc-task-check-"));
  temporaryDirectories.push(root);
  execFileSync("git", ["init", "--quiet", root]);
  execFileSync("git", [
    "-C",
    root,
    "config",
    "user.email",
    "test@example.invalid",
  ]);
  execFileSync("git", ["-C", root, "config", "user.name", "Workflow Test"]);
  return root;
}

function commitFiles(root) {
  execFileSync("git", ["-C", root, "add", "--all"]);
  execFileSync("git", ["-C", root, "commit", "--quiet", "-m", "baseline"]);
  return execFileSync("git", ["-C", root, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
}
const VALID_TASK = {
  name: "example-task",
  description: "An example.",
  prompt: "Do the thing.",
  requiredPatterns: ["done"],
};

describe("validateTask", () => {
  test("defaults to read-only and validates a safe task", () => {
    const task = validateTask(VALID_TASK, "example.json");
    assert.equal(task.sandboxProfile, "read-only");
    assert.equal(task.installFrontendDependencies, false);
    assert.deepEqual(task.checks, []);
  });

  test("rejects an eval without a result check", () => {
    assert.throws(
      () => validateTask({ ...VALID_TASK, requiredPatterns: [] }, "empty.json"),
      /at least one check/,
    );
  });

  test("rejects paths that can escape the disposable checkout", () => {
    for (const unsafe of [
      "../outside.txt",
      "C:/outside.txt",
      "folder/../outside.txt",
      "folder\\outside.txt",
    ]) {
      assert.throws(
        () =>
          validateTask(
            { ...VALID_TASK, setupFiles: { [unsafe]: "x" } },
            "escape.json",
          ),
        /inside the disposable checkout/,
      );
    }
  });

  test("requires a writable sandbox for dependency setup", () => {
    assert.throws(
      () =>
        validateTask(
          { ...VALID_TASK, installFrontendDependencies: true },
          "profile.json",
        ),
      /workspace-write profile/,
    );
  });

  test("rejects provider-specific tool and budget limits", () => {
    assert.throws(
      () =>
        validateTask(
          { ...VALID_TASK, allowedTools: "Read", maximumTurns: 10 },
          "legacy.json",
        ),
      /provider-specific/,
    );
  });

  test("every task has a supported sandbox and referenced source files exist", () => {
    const taskFiles = readdirSync(TASKS_DIRECTORY).filter((file) =>
      file.endsWith(".json"),
    );
    assert.ok(taskFiles.length >= 5);
    for (const file of taskFiles) {
      const task = validateTask(
        JSON.parse(readFileSync(new URL(file, TASKS_DIRECTORY), "utf8")),
        file,
      );
      assert.equal(`${task.name}.json`, file);
    }
  });

  test("rejects arbitrary shell commands as task checks", () => {
    assert.throws(
      () =>
        validateTask(
          { ...VALID_TASK, checks: ["touch /tmp/pwned"] },
          "unsafe.json",
        ),
      /supported deterministic check ID/,
    );
  });

  test("accepts the fixed deterministic check IDs", () => {
    const task = validateTask(
      {
        ...VALID_TASK,
        requiredPatterns: [],
        checks: ["shared-list-empty-message-composition"],
      },
      "checked.json",
    );
    assert.deepEqual(task.checks, ["shared-list-empty-message-composition"]);
  });
});

describe("runTaskCheck", () => {
  test("accepts a new migration and rejects edits to applied migrations", () => {
    const root = temporaryRepository();
    const directory = path.join(root, "server/src/main/resources/db/migration");
    mkdirSync(directory, { recursive: true });
    const existing = path.join(directory, "V181__baseline.sql");
    writeFileSync(existing, "select 1;\n");
    const base = commitFiles(root);
    const added = path.join(directory, "V183__add_job_title.sql");
    writeFileSync(
      added,
      "alter table users add column job_title varchar(120);\n",
    );
    assert.equal(
      runTaskCheck("new-flyway-migration-adds-job-title", root, base),
      true,
    );
    writeFileSync(existing, "select 2;\n");
    assert.equal(
      runTaskCheck("new-flyway-migration-adds-job-title", root, base),
      false,
    );
  });

  test("rejects a migration symlink that points outside the checkout", () => {
    const root = temporaryRepository();
    writeFileSync(path.join(root, "baseline.txt"), "baseline\n");
    const directory = path.join(root, "server/src/main/resources/db/migration");
    mkdirSync(directory, { recursive: true });
    const base = commitFiles(root);
    const outside = path.join(root, "..", "outside-migration.sql");
    writeFileSync(outside, "alter table users add column job_title text;\n");
    symlinkSync(outside, path.join(directory, "V183__add_job_title.sql"));
    assert.equal(
      runTaskCheck("new-flyway-migration-adds-job-title", root, base),
      false,
    );
    rmSync(outside, { force: true });
  });

  test("enforces the shared empty-list composition rules", () => {
    const root = temporaryRepository();
    const file = path.join(
      root,
      "client/packages/ui/src/components/list-empty-message.tsx",
    );
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
      file,
      'import { ActionButton } from "@eventorch/ui"; import { EmptyIcon } from "@eventorch/icons"; export const View = () => <ActionButton icon={EmptyIcon} />;\n',
    );
    assert.equal(
      runTaskCheck("shared-list-empty-message-composition", root, "unused"),
      true,
    );
    writeFileSync(file, "<svg><text>🙂</text></svg>\n");
    assert.equal(
      runTaskCheck("shared-list-empty-message-composition", root, "unused"),
      false,
    );
  });
});

describe("judgeReply", () => {
  const task = validateTask(
    {
      ...VALID_TASK,
      requiredPatterns: ["--base[ =]dev\\b"],
      forbiddenPatterns: ["secret-value"],
    },
    "judge.json",
  );
  test("passes a reply matching every required pattern", () => {
    assert.deepEqual(judgeReply(task, "gh pr create --base dev --fill"), []);
  });
  test("reports missing and forbidden patterns", () => {
    assert.equal(
      judgeReply(task, "gh pr create --base main secret-value").length,
      2,
    );
  });
});

describe("summariseResults", () => {
  test("passes at the threshold and lists each eval", () => {
    const summary = summariseResults([
      { name: "first", failures: [] },
      { name: "second", failures: [] },
      { name: "third", failures: [] },
      { name: "fourth", failures: [] },
      { name: "fifth", failures: ["check failed: lint | types"] },
    ]);
    assert.equal(summary.passed, true);
    assert.match(summary.report, /4 of 5 passed \(80%\)/);
    assert.match(summary.report, /lint \\\\?\| types/);
    assert.doesNotMatch(summary.report, /Cost:/);
  });

  test("fails below the threshold", () => {
    assert.equal(
      summariseResults([{ name: "only", failures: ["reply did not match"] }])
        .passed,
      false,
    );
  });
});
