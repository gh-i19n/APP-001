# Generic AI SDLC setup verification

Date: 2026-12-06. Branch: `codex/align-ai-sdlc-workflow`.
Status: scoped repository implementation complete and independently reviewed; remote settings applied, while live Actions and integration remain blocked by the prerequisites below.

## Implemented scope

- Shared six-stage procedures, source-pinned templates and reviewer guides.
- Native Codex adapter with explicit supported denials and documented host limits.
- Structured acceptance records and `check-change.mjs` for stage prerequisites.
- `check-review.mjs` for current-commit human review evidence; CI reads policy
  from the trusted base and fetches live metadata with read-only credentials.
- Changed-file formatting, explicit policy ownership and accepted ADR-039.
- Disposable eval clones with clone-local offline dependencies, cleanup on
  outcomes and explicit unsupported/missing-provider failures.
- Authorized AI-SDLC-01 through AI-SDLC-09 regressions, wired into the existing
  CI repository-script gate. Owner authorization: "yes proceed" after the
  plain-English test explanation, followed by "finish it up and fix any broken workflow".

The subsequent remote activation and draft PR are recorded below. No merge or
production deployment was initiated by this work. The owner's original
unrelated work remains in its existing stash.
Human attestations remain unchecked. Written records and passing command tests
are not proof of native-host or remote enforcement.

## Current focused checks

- All nine authorized workflow groups have executable coverage through public
  CLIs, synthetic records and disposable Git repositories.
- `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs`: **73 tests passed, 0 failed, 0 skipped** (47 new workflow cases, 26 existing script/eval checks).
- The accepted change record passes `check-change.mjs --stage build`.
- Changed-file Prettier, JavaScript syntax and `git diff --check` passed; final documentation is included in the formatting recheck.
- Official actionlint v1.7.12 passed all local workflows with external shell
  and Python linters disabled (`-shellcheck= -pyflakes= -oneline`).
- All 11 unique pinned action/reusable workflow references resolve via GitHub API.

The tests prove recorded gate decisions and adapter responses, not human
identity, authentic approval provenance or actual native interception.
Provider doubles prove runner behavior; they are not Claude/Codex evaluations.
Unsupported Codex task limits still produce nonzero NOT VERIFIED.

## Full repository gates

Full backend/frontend gates were rerun on 2026-12-06 with logs under
`/tmp/eventorch-ai-sdlc-checks-20261206/`:

| Command                        | Observed result                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `cd server && ./gradlew check` | Failed: 241 tests completed, 64 failed; compilation passed.                                                        |
| `pnpm --dir client lint`       | Passed: 11 tasks.                                                                                                  |
| `pnpm --dir client typecheck`  | Passed: 12 tasks.                                                                                                  |
| `pnpm --dir client test`       | Failed: Gantt weekend assertion; UI 1 failed, 23 passed. Turbo stopped the gate, so cancelled work is not claimed. |
| `pnpm --dir client build`      | Passed: 3 tasks using the documented public CI placeholders.                                                       |

These application/test failures are separate from GitHub's failure before
creating any jobs. The owner explicitly chose **"Keep this work limited to
workflow setup"** after being asked about those repairs. Product source/tests
remain unchanged and their failed checks remain visible; none was skipped,
weakened or removed. This repository is not release-ready.

Read-only diagnosis found stale fixtures: omitted ApplicationTime and
baseline collaborators, old repository stubs, missing tenant ownership and
transaction synchronization, and obsolete event-assignment expectations.
Controller fixtures lack persisted create permissions and valid creation
inputs. The missing-event update also returns 400 through a generic exception
where the existing API test expects 404; changing that assertion alone would
hide a product defect. The Gantt test lacks the required viewer time context.
These findings do not justify weakening authorization or removing assertions.

## Independent reviews

- Security reviewer: **No blocking findings** in the new gate commands,
  fixtures and trusted-base review job. Read-only token is confined to metadata
  collection; no PR head code runs in that job.
- Final verifier: **Pass for the scoped repository implementation; no Important findings**. Independently reran all 73 script tests, actionlint, accepted-record validation and diff checks.
- Security final delta recheck: **No blocking findings** after the additional
  failed-check/unavailable-provider/cleanup cases.

A reviewer agent supplies evidence, never human acceptance or release approval.

## Initial remote Actions diagnosis (before the public change)

Latest observed run: [47538431903](https://github.com/gh-i19n/APP-001/actions/runs/47538431903).
It reports `startup_failure`, empty name, `path: BuildFailed`, zero jobs and
zero check runs (suite 128546469810). Logs API returns 404. The same signature
occurs in generated Dependabot runs and as early as August 23, before this
setup. July CI ran successfully and August 5 reached ordinary job failures.
Actions are enabled and allow all actions. The reusable source repository is
public. Local actionlint and pin resolution reveal no workflow syntax/ref
failure explaining this condition.

The available browser is signed out and shows GitHub's private-page 404, so
it cannot expose the authenticated run-summary error banner. Billing metadata
requires additional OAuth scope; no scope or account setting was changed.
The exact GitHub service/account cause remains unconfirmed. Inspect the
signed-in run summary and account Actions limits; if no account restriction
is reported, use these identifiers for a GitHub Support investigation. No
support message has been sent. Do not invent a billing cause or rename
workflows without evidence.

## Initial operational prerequisites (before the public change)

1. Live `main` and `dev` still report `protected: false`; rulesets API returns
   403 requiring account capability/public visibility. Public visibility was
   only considered; it was not authorized or applied.
2. Publication and owner integration are pending. The trusted-base review job
   cannot run until its checker is present on the base branch; it fails visibly
   during bootstrap rather than executing a PR's replacement policy.
3. Native Codex hook review/trust and intercepted synthetic calls require the
   normal host review interface. No trust bypass or database edit was used.
   At this initial report, a new Codex CLI session discovered the skill;
   interception was not proved. See the dated follow-up below.
4. Claude CLI/runtime/plugin execution is unavailable locally. Real provider
   evaluations remain unverified. Codex's existing allowed-tool/turn/dollar
   semantics have no proven bounded mapping and therefore do not execute.
5. Live manual review fallback, required contexts, security scans, CI-health,
   metrics and release workflows need successful remote evidence after the
   Actions startup problem and activation prerequisites are resolved.

## Remote activation update, 2026-12-06

The owner explicitly selected "Make the repository public" and asked to
complete the workflow with GitHub access. Before the change, tracked names
across Git history showed no credential files, and a current-tree scan found
no common private-key or provider-token signatures. That limited scan is not
a guarantee that no sensitive content exists in the repository's history.

- Changed [gh-i19n/APP-001](https://github.com/gh-i19n/APP-001) from private
  to public. Readback returned `visibility: public`.
- Previewed `scripts/github/apply-repository-settings.sh`, then applied it.
  GitHub created rulesets `Protect main` (28858729) and `Protect dev`
  (28858734), alongside the existing `Collaboration rules` (19723446).
  Both branches now report `protected: true`.
- GitHub readback confirmed secret scanning, push protection and Dependabot
  security updates enabled; default Actions token remains read-only and
  workflow review approval disabled.
- Final local rerun: 73 repository-script tests passed, accepted-record build
  prerequisite passed, changed-file Prettier and `git diff --check` passed,
  and actionlint v1.7.12 passed all local workflows with external shell and
  Python linters disabled.
- Dispatched [Delivery metrics run 47626239460](https://github.com/gh-i19n/APP-001/actions/runs/47626239460)
  on `main` as a live Actions probe. The job failed before any step. The
  signed-in run summary explicitly states the account is locked due to a
  billing issue. The account owner must resolve this in GitHub billing; no
  billing setting or payment was changed here. This run establishes the
  current blocker, not a successful workflow execution.

The rulesets currently require `verify`, `Dependency review` and CodeQL. The
`AI SDLC review` context is not yet required because it has only appeared in
a skipped draft run and has not passed. The trusted-base checker still needs owner
integration, and GitHub Actions cannot currently run jobs. Secret scanning
currently reports zero alerts; code scanning reports no analysis found, so
there is no completed CodeQL result yet. The earlier
full-gate product failures remain and are outside the owner's workflow-only
scope. No product screen changed; browser screenshots are not applicable.
This report is not a release approval, and incomplete controls are not waived.

## Draft pull request update, 2026-12-06

After the owner's explicit PR confirmation, the clean feature branch was
pushed and [draft PR #27](https://github.com/gh-i19n/APP-001/pull/27) was
opened into `dev` at `ea6742d3d4f8283d29b7ce97a7fc02a826dcf30f`.
GitHub readback confirms the base, head, draft status and commit. The PR
triggered CI, Dependency review, CodeQL and agent-eval checks; their jobs
failed before running steps under the account billing lock. The draft review
job was skipped, so no human-review gate has passed. GitHub exposed the exact
check name `AI SDLC review` in that skipped run, but a successful non-draft
run is still needed before making it a required status. Vercel preview checks
started automatically on the PR; they are not production deployment evidence.

## Codex hook runtime update, 2026-12-11

- In a fresh local Codex CLI v0.177.1 session, `/hooks` listed the project's
  `PreToolUse` hook as active and **Trusted**. The CLI updater was needed
  because the previously installed v0.162.1 did not recognize `/hooks`.
- In the active Codex desktop host, a harmless synthetic `exec_command`
  containing the policy probe `false && vercel deploy --prod` was denied by
  `PreToolUse` before the outer command ran. No deployment command ran.
- The original adapter emitted the structured denial on stdout and exited 2,
  which Codex reported as a hook failure because stderr had no blocking
  reason. The adapter now writes the policy reason to stderr as well. The
  existing AI-SDLC script suite passes: 47 tests, 0 failures.
- A follow-up `false && vercel deploy --prod` call in the separate CLI session
  was allowed and returned exit 1; `false` short-circuited before `vercel`.
  This does not establish CLI host interception for that command shape.
  Claude runtime also remains unverified. No hook trust database was edited
  and no trust bypass was used.
