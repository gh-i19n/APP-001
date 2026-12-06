# Generic AI SDLC workflow implementation plan

Status: Accepted · Specification: [spec.md](./spec.md) · Date: 2026-12-05

## Scope and current step

The owner accepted this plan and its architecture on 2026-12-05 with
"accepted, proceed". This approval authorizes steps 1–6 within their stated
boundaries. Current step: repository changes implemented and independently reviewed;
remote settings are active, while Actions execution and integration are pending.
AI-SDLC-01 through AI-SDLC-09 were
subsequently authorized. On 2026-12-06 the owner explicitly chose to make the
repository public and asked to complete the workflow using GitHub; remote
settings activation is therefore authorized. Acceptance is recorded
here for preservation in git history.

The primary agent owns integration and final evidence. Implement the steps
in order because they share procedures, policy and configuration. A fresh
verifier and security reviewer assess the finished change independently.

Complete repository setup within this branch. Record external prerequisites
as incomplete. The later owner decision authorizes public visibility and
repository settings activation; it does not authorize account purchases,
merges or production operations. New test/eval cases require separate
authorization.

## Reviewed baselines

| Source                                                                          | Reviewed revision                          | Use                                                |
| ------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------- |
| Eventorch                                                                       | `0950df44719abeace00598929596a9c13e703899` | Existing six-stage setup, hooks, checks and evals. |
| [Shared procedure source](https://github.com/Healthalyst-Africa/claude-plugins) | `48784df5c430e091f7b3e1474be310121cfaa5d7` | Plugin 2.1.0 procedures and pure policy functions. |
| [Shared workflow source](https://github.com/Healthalyst-Africa/.github)         | `40c6666f3341a9d6658768bbef5d17c19b70dd4e` | Reviewed manual review fallback and handbook.      |

Both source checkouts were clean when inspected. The installed Claude cache
can differ from the reviewed source. Record its actual runtime version when
verification becomes possible. The local Codex CLI reports 0.162.1.

The reference application's caller currently sets `require_manual_review:
false`. Do not copy that setting: it conflicts with the handbook and AC5.
Use the reviewed shared workflow with the fallback explicitly enabled.

## Architecture to accept with this plan

Keep one generic lifecycle and one change folder. Retain the Claude plugin.
Add a repository-local Codex skill that exposes the reviewed procedures and
reviewer roles. Add native Codex project hooks with a thin adapter around
the reviewed policy functions. Record copied source revision and license,
and keep adaptations separate so future source changes can be reviewed.

Do not install a new external service or change global assistant settings.
Use Node built-ins, existing package tools and existing credential providers.
Keep procedure prose generic. Retain real source URLs and mandatory license
notices, including copyright owner names.

Native hooks provide guarded tool execution, not a security sandbox.
The Codex adapter must understand shell, patch and relevant MCP argument
shapes, reject malformed supported inputs, and describe uncovered paths.
Add Eventorch's `application-local.yml` exclusion to the local adapter.
Do not silently change the upstream policy or claim its parser covers
arbitrary shell programs, API calls, symlinks or every filesystem access.

The new ADR will record this prospective decision if this plan is accepted.
Keep ADR-038's historical status intact. This plan does not retroactively
approve earlier adoption work.

## Files that change

Paths below are repository-relative. New directories are limited to this
setup. Existing application source, lockfiles and migrations are excluded.

| Files                                                                                           | Change                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, `docs/changes/README.md`                                 | Explain generic cross-tool operation, shared records, human gates and tool-specific commands. Preserve existing product rules.                                                                                              |
| `.agents/skills/ai-sdlc/SKILL.md`                                                               | Discoverable Codex entry point routing to the eight procedures and independent reviewers.                                                                                                                                   |
| `.agents/skills/ai-sdlc/references/procedures/<name>/`                                          | Adapt the eight reviewed skill folders with their templates and relative links intact: `write-intent`, `write-spec`, `write-plan`, `write-adr`, `verify-change`, `open-pull-request`, `prepare-release`, `review-incident`. |
| `.agents/skills/ai-sdlc/references/verifier.md`, `security-reviewer.md`, `source.md`, `LICENSE` | Preserve reviewer duties, upstream provenance, adaptation notes and legal attribution.                                                                                                                                      |
| `.codex/hooks.json`                                                                             | Register native project hooks for supported tool paths. No automatic trust changes.                                                                                                                                         |
| `scripts/ai-sdlc/codex-policy-hook.mjs`                                                         | Normalize supported Codex inputs, inspect paths/patches, apply policy and emit explicit denials without logging input contents.                                                                                             |
| `scripts/ai-sdlc/vendor/hook-rules.mjs`, `LICENSE`, `source.json`                               | Reviewed pure upstream policy and traceable source revision; no new dependency.                                                                                                                                             |
| `.github/workflows/claude-code-review.yml`, `.github/PULL_REQUEST_TEMPLATE.md`                  | Pin reviewed workflow, enable manual fallback, add refresh events and compatible findings section.                                                                                                                          |
| `.github/settings/ruleset-main.json`, `.github/settings/ruleset-dev.json`                       | Add the exact observed required review check context after confirming its resolved job name. Retain existing CI and scanning requirements.                                                                                  |
| `.github/workflows/ci.yml`, `scripts/ai-sdlc/check-changed-format.mjs`                          | Add changed-file formatting with the existing formatter. Restrict paths and supported extensions; preserve the aggregate `verify` gate and avoid formatting unrelated files.                                                |
| `evals/run-evals.mjs`, `evals/README.md`, `.github/workflows/agent-evals.yml`                   | Add explicit provider selection and isolation while retaining the current Claude path and task schema. Watch Codex/skill/guardrail files for relevant changes.                                                              |
| `.github/CODEOWNERS`                                                                            | Explicitly cover `.codex/` and `.agents/` as delivery governance.                                                                                                                                                           |
| `docs/adrs/ADR-039-generic-ai-sdlc-tool-adapters.md`, `docs/adrs/README.md`                     | Record the accepted architecture and its actual acceptance evidence. Confirm the number is free before creation.                                                                                                            |
| `docs/engineering/ai-sdlc-workflow.md`                                                          | Operator guide, control inventory, hook trust/reload steps, remote prerequisites and recovery.                                                                                                                              |
| `docs/testing/awaiting-tests.md`                                                                | Log named new guardrail/review/eval cases for owner selection. Preserve existing entries.                                                                                                                                   |
| This change folder's `intent.md`, `spec.md`, `plan.md`, `verification.md`                       | Current stage, accepted scope, departures, commands, reviews and remaining gaps.                                                                                                                                            |

Additional files are not preauthorized. If diagnosis identifies a necessary
workflow change outside this list, update this plan with the evidence before
making that change. New dependencies require their own decision.

## Order of work

### 1. Preserve the baseline and diagnose external failures

Recheck branch, worktree, stashes and source revisions. Read current workflow
metadata, run details, jobs and available annotations through read-only APIs.
Compare intended branch/settings requirements with observed state. Preserve
exact failure evidence and distinguish account limitations from YAML errors.
Do not dispatch workflows or apply remote settings during diagnosis.

Proof: `git status --short --branch`, `git stash list -1`, source revision
and status reads, GitHub repository/branches/rulesets/Actions GET results.
Record redacted results in `verification.md`. A denied API or absent job is
an unresolved observation, not an inferred root cause. Covers AC7, AC8, AC10.

### 2. Establish the shared procedures and decision

Create the local skill, adapted procedure/template tree and reviewer guides.
Document the source pin, adaptations, legal notices and update process.
Update instructions and explicit ownership. Record the architecture in the
new ADR from this accepted plan, without altering ADR-038's past status.

Proof: inspect Markdown frontmatter, all relative references and procedure
coverage against the eight upstream folders. Check that neither tool grants
itself gate acceptance and that no machine-specific source path is required.
Review generic terminology outside source identifiers and licenses.
Covers AC1, AC2, AC9, AC10.

### 3. Add native Codex guardrails

Vendor the pure policy and license. Add the adapter and hook registration.
Read the actual current hook schema before writing the configuration.
Normalize `Bash`, `apply_patch` and covered MCP paths. Include patch rename,
add, update and delete targets, plus relevant alternate shell input fields.
Handle malformed input and internal policy errors with a supported denial.
Do not echo raw commands or patches into error output. Resolve the correct
repository when nested directories and worktrees are used.

Document the trust step and runtime limits in the control inventory.
Do not mark hooks trusted or exercised from their presence on disk.

Proof: `node --check` on the new modules, JSON parsing of hook metadata,
review against official schema and the upstream policy. After normal hook
trust, use synthetic safe/forbidden payloads in a disposable checkout to
observe actual interception. Do not issue a real push/merge/deploy to prove
denial. New automated regression cases await owner authorization.
Covers AC3, AC4, AC10.

### 4. Restore the review and formatting gates

Update the review caller to the reviewed SHA and require the manual fallback.
Include `edited`, `submitted` and `dismissed` refresh events, least privilege,
fork isolation and appropriate concurrency for code versus gate events.
Align the template with a separate findings field. Keep human attestation
unchecked. Add the exact review check context to intended rulesets.

Use the installed formatter on changed supported files only. The script
must handle spaces and missing files safely, avoid shell interpolation, and
use an actual PR base rather than assume `main`. Fetch only the refs needed.
Preserve existing backend, frontend and script jobs and required `verify`.

Proof: parse YAML/JSON with existing available tooling, inspect pinned actions,
event payload handling and privilege flow, and run the formatter on changed
files. Check caller/template compatibility against the actual fallback
parser. Live pass/fail review evidence requires a subsequently authorized PR
and working Actions; do not invent it. Covers AC5, AC6, AC7.

### 5. Add explicit, isolated evaluation paths

Retain task schema, judgments and threshold. Add `--agent claude|codex` with
Claude as the compatibility default. Execute each task only in a disposable
checkout. Never reset/clean the owner's tree or copy its environment files.
Keep existing result consumers compatible while clearly identifying provider,
version, unavailable prerequisites and skipped work.

Use documented Codex CLI arguments and normal auth/trust. Do not drop a
task's tool restrictions merely because Claude flags do not map directly.
Unsupported task restrictions must fail visibly and remain unverified.
Do not fabricate token costs or silently select another provider. Preserve
existing Claude workflow behavior and gate paid/credentialed eval execution
on known prerequisites. No new eval cases are authorized by this step.

Proof: module syntax checks and the existing `evals/evaluation.test.mjs`
suite, plus review of all cleanup paths and task/provider mapping. Record
actual existing-task execution only when a provider and trusted hooks are
available. Missing provider access remains a completion gap. Covers AC1,
AC3, AC6, AC10.

### 6. Record operational state and obtain independent reviews

Update the operator guide and control inventory with source revisions,
configuration state, trust state, observed runs and missing prerequisites.
List named test cases in the awaiting-tests log: accepted/missing gate
behavior, input normalization, patch targets, protected pushes, policy
errors, manual fallback states, formatting scope and eval isolation.

Run the applicable existing checks below. Give the complete diff, including
untracked files, to a fresh verifier and a separate security reviewer.
Resolve confirmed findings within the accepted scope and repeat only checks
affected by fixes. Record remaining failures and risks explicitly.

Proof: `verification.md` maps each AC to evidence or an unresolved gap and
contains independent verdicts. Compare final status and stash identity with
the starting inventory. Covers AC1–AC10 without claiming blocked controls
passed.

### 7. Remote activation after prerequisites and authorization

The owner authorized public visibility and GitHub workflow completion on
2026-12-06. Inspect the exact target and changes with the existing settings
script preview, apply only that scope, then read back branch/ruleset/scanning
settings and actual check results. A billing lock may still stop Actions jobs;
record its exact evidence and do not treat a queued or failed run as passing.
Publish only through a reviewed PR into `dev` after the procedure's PR approval.

Proof: before/after metadata, exact check contexts, passing current-commit
checks and human review evidence. Only the owner controls merge/release.
Full alignment remains incomplete until this evidence exists.

## Risks and recovery

- Highest risk: a misunderstood tool payload silently bypasses a guardrail,
  or a broad matcher blocks normal work. Handle known shapes explicitly,
  inventory unknown paths, retain independent remote controls and use normal
  hook trust review. Recover by reverting only this setup's configuration
  through a reviewed edit, then repeat trust and runtime verification.
- The shell parser is a guardrail rather than a complete interpreter.
  Preserve its limitations and do not claim arbitrary code is constrained.
- Provider evals can destroy local edits or incur charges. Use disposable
  checkouts, explicit provider prerequisites and bounded execution. Do not
  run the existing destructive runner in this worktree.
- Incorrect required-check names can block every PR. Confirm resolved
  contexts before remote activation and keep intended settings unapplied
  while the account restriction remains.
- Changed-file formatting can read too broadly. Use Git-provided path lists,
  supported extensions and the existing formatter without scanning secrets.
- Reusable workflow changes can alter permission requirements. Review the
  pinned source and do not disable the manual gate to obtain a green result.

## Rejected alternatives

- A second twelve-gate tracker: duplicates the accepted six-stage lifecycle.
- Instructions alone: do not establish automatic enforcement.
- Copy the reference repository verbatim: its manual fallback is disabled,
  and its stack/commands differ from Eventorch.
- Publish a new shared plugin or change global policy: expands the scope to
  other repositories and users.
- Unpinned upstream copies: make behavior change without reviewed provenance.
- Rewrite or broaden all tests now: conflicts with the owner's explicit rule.
- Bypass hook trust or remove required checks: conceals setup gaps.

## Proof and completion boundaries

For implementation, run focused syntax, metadata, formatting and diff checks
first. Then run the repository's existing script checks:

```sh
node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs
```

Before any commit, run the full existing checks required by
`docs/rules/standard.md`: `./gradlew check` from `server`, then frontend
lint, typecheck, test and build through pnpm from `client`. Use only the
documented CI placeholder values when a build needs environment variables.
Do not inspect secret files to make a command pass.

No product screen changes are planned, so product browser screenshots are
not applicable. Tool hook trust and runtime behavior still need direct
evidence in new Claude and Codex sessions. Account restrictions, missing
runtime/provider access, denied test authoring and unrun remote checks must
remain visible. Repository configuration completion is not full operational
alignment and is not a release decision.

Planning evidence included repository/source reads, clean-source revision
inspection and CLI help inspection. Implementation and check results are now
recorded in `verification.md`; incomplete controls remain explicitly listed.

## Acceptance requested

Accept this implementation plan and the architecture described above to
authorize steps 1–6 within the stated boundaries. This does not authorize
new tests, account changes, remote settings writes or publication. Step 7
remains a separate prerequisite and authorization gate. On acceptance,
record the owner, date and chat evidence before implementation.

## Implementation departures and evidence limits

- The reviewed Codex CLI exposes no proven equivalent for the existing
  tasks' combined allowed-tool, turn and dollar limits. Provider selection
  therefore reports NOT VERIFIED and exits nonzero instead of widening
  execution. This is a documented incomplete acceptance criterion, not a
  successful Codex eval implementation. No paid task was launched.
- No actual reusable review-job context is observable from the startup-failure
  runs. Intended ruleset files remain unchanged until a real run establishes
  that name. Guessing and applying a required context could lock all PRs.
- Formatting excludes the unmodified vendored policy so source bytes remain
  traceable; source copies retain their mandatory legal notice.
- Runtime hook trust must be reviewed in the native host. Direct adapter
  payload checks are separate from proof of interception in a new session.

## Authorized workflow regression work (2026-12-05)

The owner authorized AI-SDLC-01 through AI-SDLC-09 with "yes proceed" after
reviewing their plain-English explanation. This supersedes the earlier
restriction only for those workflow tests/evaluation cases. Product tests,
repository visibility changes, remote writes and publication remain outside
this authorization.

Current step: add executable regression checks at the approved public
interfaces, then fix confirmed setup defects and collect independent review.
New files: `scripts/ai-sdlc/workflow-gates.test.mjs`, `policy-hook.test.mjs`,
`format-and-evals.test.mjs`, and `test-fixtures.mjs`. Approval checks currently
exist only in prose, so add `check-change.mjs` for recorded stage prerequisites
and `check-review.mjs` for review decisions as necessary public commands.
Their tests must not be described as native-host enforcement or proof that
an acceptance was actually issued by a human. Configure the review workflow
to exercise the reviewed local decision command with least privilege.

Use synthetic records, payloads and disposable repositories. Test external
provider executables with deterministic doubles; separately retain real
provider/runtime prerequisites. Wire these checks into the existing script
CI gate and update the operator guide and verification evidence. Do not
purchase access, change visibility, merge or deploy. Public visibility remains
under consideration, not authorized.

This was the boundary when the plan was accepted on 2026-12-05. The owner's
2026-12-06 public-visibility and remote-activation authorization superseded
that restriction; it did not authorize a purchase, merge or deployment.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-05
Evidence: Owner said "accepted, proceed" after the implementation plan acceptance request.

## Finalization (2026-12-06)

The owner requested "finish it up and fix any broken workflow". Finalization result: approved regression tests integrated; checks and
independent reviews completed. Operational activation remains blocked.
`AI SDLC review` reads its checker from the trusted base rather than PR head;
bootstrap remains visible until the checker is reviewed into the base. Do not
bypass this constraint to obtain a green check. All nine approved test groups
have local executable coverage; real provider/native/remote activation remains
separate. Inspect existing application check failures for workflow causes;
product feature work and unrelated test additions remain outside this plan.

The owner explicitly selected "Keep this work limited to workflow setup" on
2026-12-06 after reviewing the existing application-test/API defects. Product
code and test repairs are excluded. Full gates were rerun and their failures
remain visible. This instruction does not waive those failures or permit a
release. Repository setup completion is reported separately from activation.
