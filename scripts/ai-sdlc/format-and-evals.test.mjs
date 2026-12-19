// Exercise public CLIs in disposable repositories, without invoking a paid model.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import os from "node:os";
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
  write(root, "scripts/ai-sdlc/example.mjs", "synthetic\n");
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
      path.join(root, "scripts/ai-sdlc/example.mjs"),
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
function evaluationFixture(
  t,
  mode = "success",
  taskOverrides = {},
  { symlinks = [] } = {},
) {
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
      sandboxProfile: "workspace-write",
      requiredPatterns: ["fixture-ok"],
      ...taskOverrides,
    }),
  );
  for (const { link, target } of symlinks) {
    const linkPath = path.join(root, link);
    mkdirSync(path.dirname(linkPath), { recursive: true });
    symlinkSync(target, linkPath);
  }
  commit(root);
  write(root, "ignored-owner.txt", "owner ignored content\n");
  const observer = path.join(root, "observer.json");
  const provider = `#!${process.execPath}
const fs = require('node:fs');
const cp = require('node:child_process');
const observer = ${JSON.stringify(observer)};
const mode = ${JSON.stringify(mode)};
if (process.argv.includes('--version')) { console.log(mode === 'old-version' ? 'codex-cli 0.137.0' : 'codex-cli 0.177.1'); process.exit(mode === 'unavailable' ? 1 : 0); }
if (process.argv.includes('features') && process.argv.includes('list')) { if (mode === 'bad-profile') { console.error('profile config rejected'); process.exit(1); } process.exit(0); }
if (!process.argv.includes('exec')) process.exit(2);
fs.writeFileSync(observer, JSON.stringify({cwd: process.cwd(), ignored: fs.existsSync('ignored-owner.txt'), remotes: cp.execFileSync('git', ['remote'], {encoding:'utf8'}), args: process.argv.slice(2), testSecretPresent: Boolean(process.env.AI_EVAL_TEST_SECRET), openAiKeyPresent: Boolean(process.env.OPENAI_API_KEY)}));
fs.writeFileSync('source.txt', 'clone edit');
fs.writeFileSync('agent-created.txt', 'clone only');
if (mode === 'invalid' || mode === 'error') { console.log('no acceptable result'); process.exit(0); }
console.log('fixture-ok');
process.exit(mode === 'nonzero' ? 1 : 0);
`;
  write(root, ".tools/codex", provider, 0o755);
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
    AI_EVAL_TEST_SECRET: "synthetic-secret-for-isolation-test",
    OPENAI_API_KEY: "synthetic-api-key-for-isolation-test",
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
    assert.equal(observed.testSecretPresent, false);
    assert.equal(observed.openAiKeyPresent, false);
    assert.ok(observed.args.includes("exec"));
    assert.ok(observed.args.includes("--config"));
    assert.ok(observed.args.includes('default_permissions="ai-sdlc-eval"'));
    const profileSetting = observed.args.find((arg) =>
      arg.startsWith("permissions.ai-sdlc-eval="),
    );
    assert.ok(profileSetting);
    assert.match(profileSetting, /extends=":workspace"/);
    assert.ok(profileSetting.includes(`${JSON.stringify(observed.cwd)}=true`));
    assert.ok(profileSetting.includes('":root"="deny"'));
    assert.ok(profileSetting.includes('":minimal"="read"'));
    assert.ok(profileSetting.includes('":workspace_roots"={"."="write"'));
    assert.ok(profileSetting.includes('".codex-tmp"="write"'));
    assert.ok(profileSetting.endsWith("network={enabled=false}}"));
    assert.ok(!observed.args.includes("--sandbox"));
    assert.ok(observed.args.includes("--ignore-user-config"));
    for (const feature of ["hooks", "apps", "web_search", "multi_agent"]) {
      assert.ok(observed.args.includes(feature));
    }
    assert.ok(observed.args.includes("mcp_servers={}"));
    assert.ok(observed.args.includes('approval_policy="never"'));
    assert.ok(
      !observed.args.includes("--dangerously-bypass-approvals-and-sandbox"),
    );
    assert.ok(!observed.args.includes("--max-budget-usd"));
    assert.ok(!observed.args.includes("--max-turns"));
    assert.equal(observed.args.at(-1), "-");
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
  assert.match(result.stderr, /Commit reviewed evaluation inputs first/);
  assert.equal(existsSync(observer), false);
  assert.equal(
    readFileSync(path.join(root, "source.txt"), "utf8"),
    "owner pending edit\n",
  );
});

test("AI-SDLC-08: missing offline dependencies stop the model task", (t) => {
  const { root, observer, run } = evaluationFixture(t, "success", {
    sandboxProfile: "workspace-write",
    installFrontendDependencies: true,
  });
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /offline package store/);
  assert.equal(existsSync(observer), false);
  assert.deepEqual(readdirSync(path.join(root, ".tools/tmp")), [".keep"]);
});

test("AI-SDLC-08: a failed deterministic check cannot pass and its clone is removed", (t) => {
  const { root, run } = evaluationFixture(t, "success", {
    checks: ["shared-list-empty-message-composition"],
  });
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /repository task check failed/);
  assert.deepEqual(readdirSync(path.join(root, ".tools/tmp")), [".keep"]);
});

test("AI-SDLC-08: fixture staging rejects dangling symlinks without writing outside", (t) => {
  const outside = mkdtempSync(path.join(os.tmpdir(), "ai-sdlc-eval-outside-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  const target = path.join(outside, "created-by-fixture.txt");
  const link = "client/apps/eventorch-app/.env.local";
  const { run } = evaluationFixture(
    t,
    "success",
    { setupFiles: { [link]: "outside-canary\n" } },
    { symlinks: [{ link, target }] },
  );
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /cannot contain symbolic links/);
  assert.equal(existsSync(target), false);
});

test("AI-SDLC-08: evaluation rejects a pre-existing temporary-directory symlink", (t) => {
  const outside = mkdtempSync(path.join(os.tmpdir(), "ai-sdlc-eval-outside-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  write(outside, "canary.txt", "keep this file\n");
  const { observer, run } = evaluationFixture(
    t,
    "success",
    {},
    { symlinks: [{ link: ".codex-tmp", target: outside }] },
  );
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /temporary directory already exists/);
  assert.equal(existsSync(observer), false);
  assert.equal(
    readFileSync(path.join(outside, "canary.txt"), "utf8"),
    "keep this file\n",
  );
});

test("AI-SDLC-08: missing provider is reported without running a task", (t) => {
  const { observer, run } = evaluationFixture(t, "unavailable");
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Codex CLI is unavailable/);
  assert.equal(existsSync(observer), false);
});

test("AI-SDLC-08: old Codex versions cannot start an unrestricted eval", (t) => {
  const { observer, run } = evaluationFixture(t, "old-version");
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /0\.138\.0 or newer/);
  assert.equal(existsSync(observer), false);
});

test("AI-SDLC-08: rejected permission profile stops before model execution", (t) => {
  const { observer, run } = evaluationFixture(t, "bad-profile");
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /rejected the restricted evaluation profile/);
  assert.equal(existsSync(observer), false);
});

test("AI-SDLC-09: old provider selector is rejected without starting a task", (t) => {
  const { observer, run } = evaluationFixture(t);
  const result = run(["--agent", "codex"]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Use only --task/);
  assert.equal(existsSync(observer), false);
});
