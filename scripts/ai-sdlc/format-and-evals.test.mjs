// Exercise public CLIs in disposable repositories, without invoking a paid model.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { command, commit, copy, repository, write } from "./test-fixtures.mjs";

/** Supplies an observable external formatter without replacing CLI internals. */
function formattingFixture(t) {
  const root = repository(t);
  copy(root, ["scripts/ai-sdlc/check-changed-format.mjs"]);
  write(root, ".gitignore", "client/node_modules/\n");
  write(
    root,
    "client/node_modules/prettier/bin/prettier.cjs",
    "console.log(JSON.stringify(process.argv.slice(2))); process.exit(Number(process.env.FORMAT_EXIT || 0));\n",
  );
  write(root, "removed.md", "original\n");
  const base = commit(root);
  return {
    root,
    base,
    run: (args = [], env = {}) =>
      command(
        path.join(root, "scripts/ai-sdlc/check-changed-format.mjs"),
        args,
        { cwd: root, env: { ...process.env, ...env } },
      ),
  };
}

test("AI-SDLC-07: formatting checks literal changed supported regular files only", (t) => {
  const { root, run } = formattingFixture(t);
  write(root, "a path with spaces.md", "new\n");
  write(root, "-option.md", "new\n");
  write(root, "ignored.bin", "not supported\n");
  write(root, "client/pnpm-lock.yaml", "generated lockfile\n");
  write(root, "client/package-lock.json", "generated lockfile\n");
  write(root, "client/yarn.lock", "generated lockfile\n");
  write(root, "client/bun.lock", "generated lockfile\n");
  write(root, "config/workflow.yml", "authored config\n");
  write(root, ".env.json", "");
  write(root, "application-local.yml", "");
  write(root, "scripts/ai-sdlc/vendor/policy.mjs", "synthetic\n");
  symlinkSync("a path with spaces.md", path.join(root, "alias.md"));
  execFileSync("git", ["rm", "--quiet", "removed.md"], { cwd: root });
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const selected = JSON.parse(result.stdout);
  assert.deepEqual(selected.slice(0, 2), ["--check", "--ignore-unknown"]);
  assert.deepEqual(
    selected.slice(2).sort(),
    [
      path.join(root, "-option.md"),
      path.join(root, "a path with spaces.md"),
      path.join(root, "config/workflow.yml"),
    ].sort(),
  );
});

test("AI-SDLC-07: committed base comparison checks only the selected change", (t) => {
  const { root, base, run } = formattingFixture(t);
  write(root, "changed.md", "new\n");
  commit(root);
  write(root, "uncommitted.md", "outside committed comparison\n");
  const result = run([base]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).slice(2), [
    path.join(root, "changed.md"),
  ]);
  assert.equal(run(["HEAD~1"]).status, 1);
});

test("AI-SDLC-07: no changes succeeds and formatter failure propagates", (t) => {
  const { root, run } = formattingFixture(t);
  assert.match(run().stdout, /No changed supported files/);
  write(root, "changed.md", "new\n");
  assert.equal(run([], { FORMAT_EXIT: "2" }).status, 2);
});

/** Creates a provider double that reports where it ran and then edits its clone. */
function evaluationFixture(t, mode = "success", taskOverrides = {}) {
  const root = repository(t);
  copy(root, [
    "evals/run-evals.mjs",
    "evals/evaluation.mjs",
    "scripts/command-line-options.mjs",
  ]);
  write(root, ".gitignore", "ignored-owner.txt\n.tools/\nobserver.json\n");
  write(root, "source.txt", "owner committed source\n");
  write(
    root,
    "evals/tasks/fixture.json",
    JSON.stringify({
      name: "workflow-fixture",
      description: "Synthetic public runner check",
      prompt: "Return fixture-ok",
      allowedTools: "Read",
      requiredPatterns: ["fixture-ok"],
      ...taskOverrides,
    }),
  );
  commit(root);
  write(root, "ignored-owner.txt", "owner ignored content\n");
  const observer = path.join(root, "observer.json");
  const provider = `#!${process.execPath}
const fs = require('node:fs');
const cp = require('node:child_process');
if (process.argv.includes('--version')) { console.log('fixture'); process.exit(process.env.PROVIDER_MODE === 'unavailable' ? 1 : 0); }
fs.writeFileSync(process.env.OBSERVER, JSON.stringify({cwd: process.cwd(), ignored: fs.existsSync('ignored-owner.txt'), remotes: cp.execFileSync('git', ['remote'], {encoding:'utf8'}), args: process.argv.slice(2)}));
fs.writeFileSync('source.txt', 'clone edit');
fs.writeFileSync('agent-created.txt', 'clone only');
if (process.env.PROVIDER_MODE === 'invalid') { console.log('invalid JSON'); process.exit(0); }
console.log(JSON.stringify({result:'fixture-ok', is_error: process.env.PROVIDER_MODE === 'error', total_cost_usd: 0}));
process.exit(process.env.PROVIDER_MODE === 'nonzero' ? 1 : 0);
`;
  write(root, ".tools/claude", provider, 0o755);
  write(
    root,
    ".tools/pnpm",
    `#!${process.execPath}\nprocess.exit(1);\n`,
    0o755,
  );
  write(root, ".tools/tmp/.keep", "");
  const env = {
    ...process.env,
    PATH: `${path.join(root, ".tools")}${path.delimiter}${process.env.PATH}`,
    OBSERVER: observer,
    PROVIDER_MODE: mode,
    TMPDIR: path.join(root, ".tools/tmp"),
  };
  return {
    root,
    observer,
    run: (args = []) =>
      command(path.join(root, "evals/run-evals.mjs"), args, { cwd: root, env }),
  };
}

for (const mode of ["success", "nonzero", "error", "invalid"]) {
  test(`AI-SDLC-08: ${mode} provider outcome preserves caller and cleans its clone`, (t) => {
    const { root, observer, run } = evaluationFixture(t, mode);
    const result = run();
    assert.equal(
      result.status,
      mode === "success" ? 0 : 1,
      result.stdout + result.stderr,
    );
    const observed = JSON.parse(readFileSync(observer, "utf8"));
    assert.notEqual(observed.cwd, root);
    assert.equal(existsSync(observed.cwd), false);
    assert.equal(existsSync(path.dirname(observed.cwd)), false);
    assert.equal(observed.ignored, false);
    assert.equal(observed.remotes, "");
    assert.ok(observed.args.includes("--max-budget-usd"));
    assert.ok(observed.args.includes("--max-turns"));
    assert.equal(observed.args.at(-1), "Read");
    assert.equal(
      readFileSync(path.join(root, "source.txt"), "utf8"),
      "owner committed source\n",
    );
    assert.equal(
      readFileSync(path.join(root, "ignored-owner.txt"), "utf8"),
      "owner ignored content\n",
    );
    assert.equal(existsSync(path.join(root, "agent-created.txt")), false);
    assert.deepEqual(readdirSync(path.join(root, ".tools/tmp")), [".keep"]);
  });
}

test("AI-SDLC-08: dirty caller is preserved and no model task starts", (t) => {
  const { root, observer, run } = evaluationFixture(t);
  write(root, "source.txt", "owner pending edit\n");
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Commit reviewed eval inputs first/);
  assert.equal(existsSync(observer), false);
  assert.equal(
    readFileSync(path.join(root, "source.txt"), "utf8"),
    "owner pending edit\n",
  );
});

test("AI-SDLC-08: missing offline dependencies stop the model task", (t) => {
  const { root, observer, run } = evaluationFixture(t, "success", {
    allowedTools: "Read,Bash(pnpm:*)",
  });
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /offline package store/);
  assert.equal(existsSync(observer), false);
  assert.deepEqual(readdirSync(path.join(root, ".tools/tmp")), [".keep"]);
});

test("AI-SDLC-08: a failed repository check cannot pass and its clone is removed", (t) => {
  const { root, run } = evaluationFixture(t, "success", { checks: ["exit 1"] });
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /repository task check failed/);
  assert.deepEqual(readdirSync(path.join(root, ".tools/tmp")), [".keep"]);
});

test("AI-SDLC-08: missing provider is reported without running a task", (t) => {
  const { observer, run } = evaluationFixture(t, "unavailable");
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Claude Code is unavailable/);
  assert.equal(existsSync(observer), false);
});

test("AI-SDLC-09: unsupported Codex limits fail explicitly without starting a task", (t) => {
  const { observer, run } = evaluationFixture(t);
  const result = run(["--agent", "codex"]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /NOT VERIFIED/);
  assert.match(result.stdout, /No task was executed/);
  assert.equal(existsSync(observer), false);
});
