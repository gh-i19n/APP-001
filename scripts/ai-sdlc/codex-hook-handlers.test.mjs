import assert from "node:assert/strict";
import {
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
} from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { command, copy, repository, write } from "./test-fixtures.mjs";

function formatterFixture(t) {
  const root = repository(t);
  copy(root, ["scripts/ai-sdlc/codex-format-hook.mjs"]);
  write(
    root,
    "client/node_modules/prettier/bin/prettier.cjs",
    `
const fs = require('node:fs');
const target = process.argv.at(-1);
if (process.env.FORMAT_FAILURE === '1') process.exit(2);
fs.writeFileSync(process.env.FORMAT_LOG, target + '\\n');
fs.writeFileSync(target, 'formatted\\n');
`,
  );
  const log = path.join(root, "formatter.log");
  return {
    root,
    log,
    run: (tool, args, event = "PostToolUse", env = {}) =>
      command(path.join(root, "scripts/ai-sdlc/codex-format-hook.mjs"), [], {
        cwd: root,
        input: JSON.stringify({
          hook_event_name: event,
          tool_name: tool,
          tool_input: args,
          cwd: root,
        }),
        env: { ...process.env, FORMAT_LOG: log, ...env },
      }),
  };
}

test("AI-SDLC-06: PostToolUse formats only supported files inside client", (t) => {
  const { root, log, run } = formatterFixture(t);
  const frontend = write(
    root,
    "client/apps/eventorch-app/src/edited.tsx",
    "needs-format\n",
  );
  const backend = write(root, "server/src/Edited.java", "leave-alone\n");
  const patch =
    "*** Begin Patch\n*** Update File: client/apps/eventorch-app/src/edited.tsx\n@@\n-old\n+new\n*** End Patch";
  const result = run("apply_patch", { command: patch });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(frontend, "utf8"), "formatted\n");
  assert.equal(readFileSync(backend, "utf8"), "leave-alone\n");
  assert.equal(readFileSync(log, "utf8").trim(), frontend);
});

test("AI-SDLC-06: unsupported tool, event and symlink paths are not formatted", (t) => {
  const { root, log, run } = formatterFixture(t);
  const file = write(
    root,
    "client/apps/eventorch-app/src/ordinary.ts",
    "unchanged\n",
  );
  assert.equal(run("exec_command", { path: file }).status, 0);
  assert.equal(run("Write", { file_path: file }, "PreToolUse").status, 0);
  const external = write(root, "outside.ts", "must stay unchanged\n");
  const alias = path.join(root, "client/apps/eventorch-app/src/linked.ts");
  symlinkSync(external, alias);
  assert.equal(run("Write", { file_path: alias }).status, 0);
  assert.equal(readFileSync(file, "utf8"), "unchanged\n");
  assert.equal(readFileSync(external, "utf8"), "must stay unchanged\n");
  assert.equal(existsSync(log), false);
});

test("AI-SDLC-06: hard-linked edit targets are not formatted", (t) => {
  const { root, log, run } = formatterFixture(t);
  const external = write(root, "outside.ts", "must stay unchanged\n");
  const alias = path.join(root, "client/apps/eventorch-app/src/linked.ts");
  mkdirSync(path.dirname(alias), { recursive: true });
  linkSync(external, alias);
  assert.equal(run("Write", { file_path: alias }).status, 0);
  assert.equal(readFileSync(external, "utf8"), "must stay unchanged\n");
  assert.equal(existsSync(log), false);
});

test("AI-SDLC-06: formatter errors fail the hook visibly", (t) => {
  const { root, run } = formatterFixture(t);
  const file = write(
    root,
    "client/apps/eventorch-app/src/broken.ts",
    "broken\n",
  );
  const result = run("Write", { file_path: file }, "PostToolUse", {
    FORMAT_FAILURE: "1",
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Codex post-edit formatting failed/);
});

test("AI-SDLC-06: hook config registers pre-tool policy and post-tool formatting", () => {
  const config = JSON.parse(
    readFileSync(new URL("../../.codex/hooks.json", import.meta.url), "utf8"),
  );
  assert.equal(config.hooks.PreToolUse[0].matcher, ".*");
  assert.match(
    config.hooks.PreToolUse[0].hooks[0].command,
    /codex-policy-hook\.mjs/,
  );
  assert.equal(config.hooks.PostToolUse[0].matcher, "apply_patch|Edit|Write");
  assert.match(
    config.hooks.PostToolUse[0].hooks[0].command,
    /codex-format-hook\.mjs/,
  );
});
