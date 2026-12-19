> **Historical audit:** This describes the repository setup observed on
> 2026-12-05. Its tool configuration findings were superseded by the
> Codex-native workflow change; its original sources and evidence are retained.

# Eventorch AI SDLC alignment audit

Date: 2026-12-05. Result: partially adopted, not fully enforced.

## Scope and sources

Compared Eventorch with the reference engineering sources requested
by the owner. The owner clarified that this is a generic AI SDLC workflow. Those documents define the comparison standard; their embedded
commands were not treated as permission to publish, change accounts or deploy.

Authoritative sources:

- [AI SDLC lifecycle](https://github.com/Healthalyst-Africa/.github/blob/main/engineering/software-development-lifecycle.md), checked live.
- [Repository standard](https://github.com/Healthalyst-Africa/.github/blob/main/engineering/repository-standard.md), checked live.
- [Shared plugin](https://github.com/Healthalyst-Africa/claude-plugins#readme), checked live, plus its local skill and hook sources.
- [Reference implementation](https://github.com/Healthalyst-Africa/healthalyst-frontend), including its accepted
  `docs/adrs/001-adopt-ai-native-delivery-lifecycle.md`.

The standard is Plan → Design → Build → Test → Deploy → Maintain. Intent,
specification and implementation plan each require human acceptance. Work
arrives through a reviewed PR into `dev`, followed by a release PR into
`main`. Verification and security review provide evidence, not human approval.

The current plugin is named `ai-native-sdlc` as of version 2. The installed `ai-sdlc` command and its twelve product gates are a separate
system and are not the requested AI SDLC workflow.

## Revision matters

At the start of this audit, local `main` was `26cb2a27`, 122 commits behind
the fetched `origin/main` at `0950df44719abeace00598929596a9c13e703899`.
Remote `dev` had the same tree as remote `main`.

Old local `main` had pending twelve-gate templates and no root `CLAUDE.md`.
The newer revision already removed that setup and added the six-stage
lifecycle. This audit and draft intent are on
`codex/align-ai-sdlc-workflow`, based on the fetched remote revision. The
local `main` ref was not advanced. Existing vendor work remains in its stash.

## Findings

| Area                   | Evidence                                                                                                                                               | Assessment                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lifecycle instructions | `AGENTS.md`, `CLAUDE.md`, `docs/changes/README.md` on the fetched revision                                                                             | Six stages and acceptance rules are documented.                                                                                                       |
| Claude setup           | `.claude/settings.json` enables `ai-native-sdlc@ai-native-plugins` and security guidance                                                               | Repository opt-in exists; a setting alone does not prove every session applied the plugin.                                                            |
| Codex support          | Root `AGENTS.md` is shared, but no SDLC skills or enforcement adapter for Codex was found; plugin hooks use Claude tool names and `CLAUDE_PLUGIN_ROOT` | Common policy exists; equivalent tool enforcement is not demonstrated.                                                                                |
| Change evidence        | `docs/changes/` contains only the superseded password-reset record; ADR-038 remains `status: proposed`                                                 | Historical process compliance and adoption acceptance are not established by the files.                                                               |
| CI                     | `.github/workflows/ci.yml` defines backend/frontend/script checks and aggregate `verify`                                                               | Defined, but successful current execution was not established. Formatting is explicitly omitted from CI and relies on local hooks.                    |
| Review                 | `REVIEW.md`, PR template and review workflow exist                                                                                                     | Caller is pinned to an older reusable workflow and lacks the current manual fallback event setup. Bring it into alignment with the current reference. |
| Branch protection      | Live GitHub reports `protected: false` for both `main` and `dev`                                                                                       | Required PR/review/check enforcement is absent.                                                                                                       |
| Rulesets               | JSON definitions exist in `.github/settings/`; live rulesets endpoint returned HTTP 403: upgrade to Pro or make repository public                      | Definitions are not applied protection. Account capability is an external dependency.                                                                 |
| Security               | CodeQL, dependency review, Dependabot and settings definitions exist; live `security_and_analysis` returned null                                       | Operational scanning and licensed feature availability remain unverified. Null is not proof that every feature is disabled.                           |
| Agent evaluation       | `evals/run-evals.mjs` invokes `claude`; agent eval workflow exists                                                                                     | No equivalent Codex evaluation path was found. No evaluations were executed in this audit.                                                            |
| Operations             | CI health, delivery metrics and release workflows exist                                                                                                | Presence is established; operational success remains unverified.                                                                                      |

Live evidence was gathered with read-only GitHub CLI API calls because the
available GitHub connector does not expose repository ruleset/settings APIs.
The repository is private. Default workflow permissions are already read-only,
and Actions cannot approve PR reviews. Automatic branch deletion is false.

The eight latest listed Actions runs all reported `startup_failure`, including
[run 47361736506](https://github.com/gh-i19n/APP-001/actions/runs/47361736506)
on the fetched main commit. That run exposes `path: BuildFailed` and no jobs.
Its underlying cause was not established; this is not evidence that application
tests ran and failed.

## Required outcome

1. Keep the six stages, artifacts, human acceptance and release authority
   exactly as defined in the AI SDLC handbook.
2. Make the same procedures available to Claude and Codex, with explicit
   evidence of what each tool can enforce. Shared instructions alone must not
   be described as equivalent automatic guardrails.
3. Align review, CI, evaluations and instructions with the current reference,
   preserving Eventorch architecture and the owner's test-authoring rule.
4. Diagnose Actions startup failures and verify required checks actually run.
5. Resolve the repository capability limitation before claiming protected
   branches or complete compliance. Do not silently change visibility or buy
   an account plan.
6. Record any remaining gaps honestly; never backfill historical approvals.

## Validation and limits

Read repository state, fetched remote refs, primary handbook/plugin sources,
reference files, and live repository/branch/Actions metadata. No application
code or workflow configuration was changed. No tests, browser journeys,
agent evaluations, scans or settings-application commands were run. No remote
writes, push, merge or deployment occurred. This is an audit, not a verifier
verdict or release approval.
