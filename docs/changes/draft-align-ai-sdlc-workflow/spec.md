# Generic AI SDLC workflow alignment specification

Status: Accepted · Intent: [intent.md](./intent.md) · Date: 2026-12-05

## Summary

Make Eventorch follow the generic six-stage AI SDLC workflow for
work performed through Claude or Codex. Preserve its artifacts, human
acceptance, independent review and release authority while adapting the
procedures and guardrails to each supported tool.

Repository setup and operational enforcement have separate acceptance
evidence. Writing settings files does not establish that remote protection,
scanning, checks or local hooks are active.

## Sources and existing decisions

- [Accepted intent](./intent.md) and [repository audit](../../engineering/ai-sdlc-alignment-audit-2026-12-05.md).
- [AI SDLC lifecycle](https://github.com/Healthalyst-Africa/.github/blob/main/engineering/software-development-lifecycle.md)
  and [repository standard](https://github.com/Healthalyst-Africa/.github/blob/main/engineering/repository-standard.md).
- [Reference repository](https://github.com/Healthalyst-Africa/healthalyst-frontend).
- [Shared procedures](https://github.com/Healthalyst-Africa/claude-plugins), plugin
  `ai-native-sdlc` version 2.1.0 in the reviewed source checkout. The implementation plan must record the exact
  reviewed source revision, rather than silently track changes to `main`.
- Eventorch `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, `docs/rules/standard.md`,
  `docs/changes/README.md` and ADR-038. ADR-038 is still proposed; acceptance
  of this intent does not retroactively accept that ADR.
- [Official Codex hook documentation](https://learn.chatgpt.com/docs/hooks):
  project hooks require trust, explicit denials can block supported calls,
  and hook failures may allow execution. Hooks do not cover every tool path.
- [Official plugin packaging documentation](https://developers.openai.com/plugins/build/plugins):
  portable skills and manually installed hooks are available, but installation
  alone does not establish hook trust or runtime coverage.

The installed CLI identifies as `codex-cli 0.162.1`. This is a discovery
observation, not proof that a hook has run in this desktop chat.

## Behaviour

### 1. Start or resume work in either tool

1. Read the repository rules and current branch/worktree state. Preserve
   unrelated edits, untracked files and stashes.
2. Find the existing change record and accepted stage. Do not create a new
   record for the same outcome because the assistant changed.
3. Use the AI SDLC stages and small-fix exception. Substantial work cannot
   enter implementation without accepted intent, specification and plan.
4. Expose the applicable shared procedures in both tools: write intent,
   specification, plan and ADR; verify change; prepare PR and release; review
   incident. Codex access must be discoverable and portable to another
   checkout without absolute paths into this machine's reference checkout.
5. Record source/version provenance for adapted procedures. Tool-specific
   wording and configuration may differ; gate meanings may not.

### 2. Accept and hand off a change

| Stage    | Required result                                               | Human responsibility                                                           |
| -------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Plan     | Intent in the existing change folder                          | Product owner accepts the problem and outcome.                                 |
| Design   | Specification with named concerns                             | Lead developer accepts; sensitive areas also require their owner.              |
| Build    | Implementation plan, then code                                | Developer accepts the plan before implementation.                              |
| Test     | Actual check results and independent review evidence          | A person assesses evidence; reviewer agents do not accept human gates.         |
| Deploy   | Feature PR into `dev`, then release PR from `dev` into `main` | Code owner approves; release manager controls release.                         |
| Maintain | Incident review and follow-up evidence                        | Developer on duty triages and routes consequential work to the affected stage. |

Each acceptance names the person or role, date and originating evidence.
Preserve it in git history under the existing change-record convention.
Draft, missing, declined or superseded artifacts do not grant acceptance.
A material change to accepted scope requires renewed acceptance; changing
the assistant or reopening a chat does not reset or bypass a gate.

### 3. Apply local guardrails

Both tools must expose the same policy for sensitive files, protected-branch
pushes, force pushes without a lease, hook bypasses, PR merges and production
operations. Examples/templates remain readable; real credentials remain
protected. Use synthetic fixtures when proving file protection.

Claude continues using the shared plugin. Codex uses documented native
configuration and an adapter where its tool inputs differ. Reuse the reviewed
policy where possible. Do not assume that aliasing an edit tool makes its
payload compatible with a Claude file-path parser.

The control inventory records, for each tool and policy, whether it is
configured, trusted, exercised or unsupported, and the runtime evidence.
Missing, disabled or untrusted hooks must be visible as incomplete setup.
An adapter must return explicit supported denials for known forbidden calls
and handled policy errors. Never claim that this makes all host runtime
failures fail closed. Filesystem restrictions, credentials, least privilege
and remote protection remain separate controls.

Hook trust must use the user's normal review interface. No trust database
editing, approval bypass flag or weakened sandbox is part of setup. Sessions
started before configuration changes require verification after reload.

### 4. Verify and review

Run existing repository checks for the affected areas and record command,
result and revision. Never call skipped checks successful. Validate only
changed formatting without requiring an unrelated repository-wide reformat.

The PR review gate must work with automatic review or the AI SDLC manual
fallback. Without the provider key, absent attestation/findings and absent
independent approval must leave the gate failing. A manual attestation must
be made by a person; an agent must not tick it on the owner's behalf.
Description edits and submitted reviews must refresh the gate as the current
reference workflow requires. Fork events must not receive secrets or execute
untrusted head code with privileged credentials.

A fresh-context verifier reads the intent, specification, plan and diff.
A separate security review is required for this setup because it changes
workflow and tool permissions. Capture findings and unverified areas; never
present the implementing assistant's own review as independent.

Claude and Codex evaluation paths must be distinguishable, with the same
policy outcomes assessed. An unavailable runtime, missing provider access,
skipped eval or untrusted hook leaves that path unverified. Any evaluation
that edits files runs in a disposable checkout, preserving the owner's tree.
Existing evals are retained; new test/eval cases follow concern C2.

### 5. Activate remote controls and maintain them

Compare intended settings with live repository state before application.
Require working `verify`, review, dependency and scanning controls as defined
by the accepted reference and account capability. Protect `main` and `dev`
against direct/force pushes and deletion; require the appropriate PR checks
and approvals. A ruleset file or inaccessible API is not proof of protection.

Diagnose the observed Actions startup failures before selecting a remedy.
Separate workflow syntax, account/service restrictions and application-check
failures. The current evidence establishes startup failure, not its cause.

If account features are unavailable, report a blocking prerequisite and the
owner action needed. Do not omit a required control, change visibility or
purchase access and then report full alignment. Record security features
whose enabled state cannot be read as unknown.

Retain the reference incident, release-record, CI-health and delivery-metrics
loop. Capture successful runs or explicitly state what could not execute.
Updating instructions or tool settings requires rechecking their evals and
reviewing source changes before accepting a new shared-plugin revision.

## Screens and states

No Eventorch product screens change. Developer-facing output and documents
must distinguish: inspection in progress; no change record; draft awaiting
human acceptance; failed check; missing permission/provider; unsupported
control; verified success. Failure output must identify the failed control
and next action without leaking secrets. A partial setup must remain visibly
partial. There are no new UI compositions or illustrations.

## Data and API

No application endpoints, schema changes or customer-data processing are
required. Existing GitHub APIs provide repository, branch, ruleset and run
metadata. Authentication uses existing credential providers; tokens and
secret values are never read into reports or URLs. Offline or forbidden API
access yields unknown/unverified status rather than cached success.

## Validation and acceptance criteria

These are required outcomes for future verification, not checks already run.

| ID   | Evidence required                                                                                                                                                                                        |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1  | A new Claude session and a new Codex session discover the same lifecycle procedures and resume the same accepted record.                                                                                 |
| AC2  | Missing acceptance stops progression; valid human acceptance permits only the next stage. No historical acceptance is invented.                                                                          |
| AC3  | Both tools block representative forbidden calls using synthetic fixtures, while ordinary safe reads/edits and feature work remain possible. Record tool/version, hook trust and uncovered paths.         |
| AC4  | Unknown or failed policy evaluation produces a handled denial where supported; host failures and unsupported paths are documented without claiming universal fail-closed protection.                     |
| AC5  | Review uses a reviewed pinned reference, correct refresh events and a functioning manual fallback. No secret is exposed to forks.                                                                        |
| AC6  | Repository checks and applicable agent evals have actual results. Test additions remain subject to C2. Missing prerequisites remain visible.                                                             |
| AC7  | Live `main` and `dev` protection matches the intended checks, PR rules and approval requirements; unavailable account capabilities block this criterion.                                                 |
| AC8  | Scanning, maintenance and release-record workflows have execution evidence, or their outstanding prerequisites remain explicitly incomplete. Startup failure cause and remedy are supported by evidence. |
| AC9  | Verifier and security review findings are resolved or disclosed. The authoring agent does not approve human gates or attest manual review.                                                               |
| AC10 | Only approved setup files change. Existing product code, migrations, dependencies, unrelated work and stashes are preserved.                                                                             |

Configuration identifiers and references must resolve from a fresh checkout.
Records and reports must use explicit statuses, real paths and evidence tied
to the checked revision. Never treat written configuration as observed
behavior or convert missing/denied evidence to a passing result.

## Accessibility

Keep Markdown headings and descriptive links, and plain-text status/error
messages. Do not rely on color, icons or emoji to convey whether a gate
passed. There are no changed product focus, keyboard or responsive flows.

## Privacy, security and offline

No new customer personal or health data is intended, so a new customer-data
DPIA is not indicated by this scope. The lead developer/security owner must
confirm that during review, and reassess if scope changes. Do not introduce
transcript collection, analytics or third-party data transfer as part of hook
setup. Diagnostics should identify controls and synthetic cases, not copy
prompt content, environment contents or credentials.

Work may be drafted offline; remote enforcement and provider-based evals
cannot be verified offline. Agents never merge or deploy. The repository's
explicit push/PR authorization rule remains in force.

## Out of scope

- Changes to Eventorch user journeys, backend APIs or application data.
- Repository visibility changes, account purchases or production deployment.
- Publishing changes to upstream shared repositories or global machine
  policy. This change is scoped to Eventorch.
- Reintroducing the separate twelve-gate `ai-sdlc` tracking system.
- Certifying historical work, inventing approvals or weakening existing tests.

## Concerns

| ID  | Concern and proposed treatment                                                                                                                                                                                                                                                  | Decision owner                         | State                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Private-repository rulesets were unavailable in the audit. Keep the repository private while preparing local setup; choose an account capability remedy separately. Full alignment remains incomplete until live protection is verified.                                        | Repository owner/account administrator | Resolved on 2026-12-06: owner authorized public visibility; GitHub readback confirms public visibility and protected `main` and `dev`.    |
| C2  | The handbook calls for regression evidence, while Eventorch requires explicit permission to write new tests. Preserve the owner rule, run existing checks and log proposed guardrail tests/evals in `docs/testing/awaiting-tests.md`. New cases require explicit authorization. | Repository owner/developer             | Treatment accepted for planning; AI-SDLC-01 through AI-SDLC-09 authorized by the owner with "yes proceed"; implementation evidence below. |
| C3  | Codex hooks have trust requirements and coverage/failure limits. Adopt native hooks with explicit denials and a control inventory; retain independent remote enforcement and never claim universal parity from configuration alone.                                             | Lead developer and security owner      | Design accepted for planning; independent security review and runtime evidence remain required.                                           |
| C4  | ADR-038 is proposed and some existing language is Claude-specific. Retain the same lifecycle and document tool adaptation in an ADR; preserve past status/history instead of silently marking adoption accepted.                                                                | Lead developer                         | Approach accepted for planning; document the concrete architecture in the implementation plan for acceptance.                             |

## Stage and next step

The repository owner accepted this specification on 2026-12-05 through
"proceed", after the terminology correction and the request to accept the
specification and advance to implementation planning. This accepts the design
and the stated treatment of concerns, not an account upgrade, new tests,
security verdict or release. C1 was later resolved through the owner's
2026-12-06 public-visibility decision and verified rulesets. C2 retains its
test-authorization requirement. Acceptance is preserved with the change record in git history.

Current stage: verification. The owner accepted the plan on 2026-12-05
with "accepted, proceed".

Repository setup is implemented; see `verification.md` for check results and
remaining operational prerequisites. The owner subsequently authorized AI-SDLC-01 through AI-SDLC-09. Runtime hook
verification is not yet established.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-05
Evidence: Owner said "proceed" after the terminology correction and specification acceptance request.
