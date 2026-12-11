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

test("AI-SDLC-01: assistant self-approval is rejected", (t) => {
  const directory = record(t);
  writeFileSync(
    path.join(directory, "plan.md"),
    "Status: Accepted\n\n## Acceptance\nAccepted by: Codex agent\nAccepted on: 2026-12-05\nEvidence: my own verdict\n",
  );
  const result = gate(directory, "build");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /named human acceptance/);
});

test("AI-SDLC-01: an earlier stage does not require a later artifact", (t) => {
  const directory = record(t, { spec: "Draft", plan: "Draft" });
  assert.equal(gate(directory, "design").status, 0);
  assert.equal(gate(directory, "build").status, 1);
});

const commit = "a".repeat(40);

/** Exercises the review decision over its public stdin JSON boundary. */
function review(body = "", reviews = []) {
  return spawnSync(
    process.execPath,
    [path.join(project, "scripts/ai-sdlc/check-review.mjs")],
    {
      input: JSON.stringify({
        pullRequest: {
          head: { sha: commit },
          user: { login: "fixture-author" },
          body,
        },
        reviews,
      }),
      encoding: "utf8",
    },
  );
}

test("AI-SDLC-06: no review evidence blocks the review gate", () => {
  const result = review();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Manual review needed/);
});

/** Supplies a complete synthetic attestation bound to the reviewed commit. */
function attestation(
  sha = commit,
  tick = "x",
  findings = "No blocking findings after human review.",
) {
  return `## Manual review\n\n- [${tick}] I reviewed this change against REVIEW.md.\n\nReviewed commit: ${sha}\nFindings: ${findings}\n`;
}

test("AI-SDLC-06: human attestation with findings for this commit passes", () => {
  assert.equal(review(attestation()).status, 0);
});

for (const [label, body] of [
  ["unchecked", attestation(commit, " ")],
  ["stale commit", attestation("b".repeat(40))],
  ["empty findings", attestation(commit, "x", "")],
  ["commented out", `<!-- ${attestation()} -->`],
]) {
  test(`AI-SDLC-06: ${label} attestation cannot pass`, () => {
    assert.equal(review(body).status, 1);
  });
}

/** Matches review metadata returned by the public GitHub API without calling it. */
function approval(state = "APPROVED", sha = commit, day = "01") {
  return {
    id: Number(day),
    state,
    commit_id: sha,
    submitted_at: `2026-12-${day}T10:00:00Z`,
    user: { login: "fixture-reviewer", type: "User" },
  };
}

/** Models the PR author's submitted GitHub review action. */
function authorReview(body, sha = commit, day = "01", state = "COMMENTED") {
  return {
    id: Number(day),
    state,
    body,
    commit_id: sha,
    submitted_at: `2026-12-${day}T10:00:00Z`,
    user: { login: "fixture-author", type: "User" },
  };
}

test("AI-SDLC-06: latest independent current-commit approval passes", () => {
  assert.equal(review("", [approval()]).status, 0);
  assert.equal(review("", [approval("APPROVED", "b".repeat(40))]).status, 1);
});

test("AI-SDLC-06: author's explicit current-commit GitHub review passes", () => {
  assert.equal(
    review("", [authorReview("This PR has been reviewed.")]).status,
    0,
  );
  assert.equal(
    review("", [authorReview("This PR has been reviewed.", "b".repeat(40))])
      .status,
    1,
  );
  assert.equal(review("", [authorReview("Looks good.")]).status, 1);
  assert.equal(
    review("", [
      authorReview("This PR has been reviewed.", commit, "01", "DISMISSED"),
    ]).status,
    1,
  );
  assert.equal(
    review("", [
      authorReview("This PR has been reviewed.", commit, "01"),
      authorReview("Looks good.", commit, "02"),
    ]).status,
    1,
  );
});

test("AI-SDLC-06: dismissal or later requested changes invalidate approval", () => {
  assert.equal(
    review("", [approval(), approval("DISMISSED", commit, "02")]).status,
    1,
  );
  assert.equal(
    review(attestation(), [
      approval(),
      approval("CHANGES_REQUESTED", commit, "02"),
    ]).status,
    1,
  );
});
