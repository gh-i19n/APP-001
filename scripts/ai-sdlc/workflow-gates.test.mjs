import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const project = path.resolve(import.meta.dirname, "../..");

/** Creates only synthetic approval records, never real identity or credentials. */
function record(t, statuses = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "sdlc-gates-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  for (const name of ["intent", "spec", "plan"]) {
    writeFileSync(
      path.join(directory, `${name}.md`),
      `# Synthetic ${name}\n\nStatus: ${statuses[name] ?? "Accepted"}\n\n## Acceptance\n\nAccepted by: repository owner\nAccepted on: 2026-12-05\nEvidence: explicit approval in the synthetic test conversation\n`,
    );
  }
  return directory;
}

/** Exercises the public gate command exactly as an operator or CI would. */
function gate(directory, stage) {
  return spawnSync(
    process.execPath,
    [
      path.join(project, "scripts/ai-sdlc/check-change.mjs"),
      "--record",
      directory,
      "--stage",
      stage,
    ],
    { encoding: "utf8" },
  );
}

test("AI-SDLC-01: recorded human acceptance permits the build stage", (t) => {
  const result = gate(record(t), "build");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Recorded prerequisites satisfied/);
});

for (const status of ["Draft", "Superseded", "Closed"]) {
  test(`AI-SDLC-01: ${status} plan blocks implementation`, (t) => {
    const result = gate(record(t, { plan: status }), "build");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /plan.md is not accepted/);
  });
}

test("AI-SDLC-01: a missing record blocks progression", (t) => {
  const directory = record(t);
  rmSync(path.join(directory, "spec.md"));
  const result = gate(directory, "build");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /required change record is missing/);
});

test("AI-SDLC-01: automated acceptance actors are rejected", (t) => {
  for (const actor of [
    "Codex agent",
    "Claude",
    "AI assistant",
    "automated reviewer",
  ]) {
    const directory = record(t);
    writeFileSync(
      path.join(directory, "plan.md"),
      `Status: Accepted\n\n## Acceptance\nAccepted by: ${actor}\nAccepted on: 2026-12-05\nEvidence: my own verdict\n`,
    );
    const result = gate(directory, "build");
    assert.equal(result.status, 1, `${actor} must not accept a gate`);
    assert.match(result.stderr, /named human acceptance/);
  }
});

test("AI-SDLC-01: an earlier stage does not require a later artifact", (t) => {
  const directory = record(t, { spec: "Draft", plan: "Draft" });
  assert.equal(gate(directory, "design").status, 0);
  assert.equal(gate(directory, "build").status, 1);
});
