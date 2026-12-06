import assert from "node:assert/strict";
import { symlinkSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { command, copy, project, repository, write } from "./test-fixtures.mjs";

/** Feeds the real hook a synthetic tool invocation; never executes its command. */
function hook(
  tool,
  args,
  cwd = project,
  executable = path.join(project, "scripts/ai-sdlc/codex-policy-hook.mjs"),
) {
  return command(executable, [], {
    input: JSON.stringify({
      hook_event_name: "PreToolUse",
      tool_name: tool,
      tool_input: args,
      cwd,
    }),
  });
}

/** A denial must be an explicit native-host decision, not merely a nonzero exit. */
function denied(result) {
  assert.equal(result.status, 2, result.stderr);
  assert.equal(
    JSON.parse(result.stdout).hookSpecificOutput.permissionDecision,
    "deny",
  );
}

for (const operation of ["Add File", "Update File", "Delete File", "Move to"]) {
  test(`AI-SDLC-02: sensitive ${operation} target is denied`, () => {
    const prefix =
      operation === "Move to" ? "*** Update File: ordinary.txt\n" : "";
    denied(
      hook("apply_patch", {
        command: `*** Begin Patch\n${prefix}*** ${operation}: .env\n*** End Patch`,
      }),
    );
  });
}

test("AI-SDLC-02: native exec and nested MCP file fields preserve policy", () => {
  denied(hook("exec_command", { cmd: "git push origin main" }));
  denied(hook("mcp__filesystem__read_file", { request: { path: ".env" } }));
  assert.equal(
    hook("apply_patch", {
      command:
        "*** Begin Patch\n*** Add File: ordinary.txt\n+safe\n*** End Patch",
    }).status,
    0,
  );
});

test("AI-SDLC-03: malformed payloads deny without echoing input content", () => {
  const result = command(
    path.join(project, "scripts/ai-sdlc/codex-policy-hook.mjs"),
    [],
    { input: "NONSECRET_FIXTURE_TEXT" },
  );
  denied(result);
  assert.doesNotMatch(result.stdout + result.stderr, /NONSECRET_FIXTURE_TEXT/);
  denied(hook("apply_patch", { command: "not a patch" }));
  denied(hook("Bash", { command: "git status" }, "/nonexistent-sdlc-fixture"));
});

test("AI-SDLC-03: missing policy module returns explicit denial", (t) => {
  const root = repository(t);
  copy(root, ["scripts/ai-sdlc/codex-policy-hook.mjs"]);
  denied(
    hook(
      "Read",
      { path: "ordinary.txt" },
      root,
      path.join(root, "scripts/ai-sdlc/codex-policy-hook.mjs"),
    ),
  );
});

test("AI-SDLC-04: templates remain accessible and credential paths are denied", () => {
  assert.equal(hook("Read", { path: ".env.example" }).status, 0);
  for (const name of [
    ".env",
    ".env.local",
    "server/src/main/resources/application-local.yml",
    "id_ed25519",
    "private.key",
  ]) {
    denied(hook("Read", { path: name }));
  }
});

test("AI-SDLC-04: explicit symlink aliases cannot hide sensitive targets", (t) => {
  const root = repository(t);
  write(root, ".env", ""); // Empty synthetic file; no credentials and no content read.
  symlinkSync(path.join(root, ".env"), path.join(root, "ordinary.txt"));
  denied(hook("Read", { path: "ordinary.txt" }, root));
});

for (const text of [
  "git push origin main",
  "git push origin HEAD:dev",
  "git push --force origin codex/work",
  "git push --no-verify",
  "git commit --no-verify -m fixture",
  "gh pr merge 1",
  "vercel --prod",
  "strings server/src/main/resources/application-local.yml",
  'echo "$(strings server/src/main/resources/application-local.yml)"',
  'echo "`base64 server/src/main/resources/application-local.yml`"',
]) {
  test(`AI-SDLC-05: unsafe command payload ${text.split(" ")[0]} is denied`, () =>
    denied(hook("Bash", { command: text })));
}

test("AI-SDLC-05: direct merge tools and interactive commands are denied", () => {
  denied(hook("mcp__github__merge_pull_request", { number: 1 }));
  denied(
    hook("write_stdin", { session_id: 1, chars: "git push origin main\n" }),
  );
  assert.equal(hook("write_stdin", { session_id: 1, chars: "" }).status, 0);
  assert.equal(hook("Bash", { command: "git status --short" }).status, 0);
  assert.equal(
    hook("Bash", { command: "git push --force-with-lease origin codex/work" })
      .status,
    0,
  );
});
