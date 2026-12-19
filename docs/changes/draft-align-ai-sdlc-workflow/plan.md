> **Superseded:** The current direction is recorded in
> [draft-codex-native-ai-sdlc](../draft-codex-native-ai-sdlc/intent.md),
> [specification](../draft-codex-native-ai-sdlc/spec.md) and
> [plan](../draft-codex-native-ai-sdlc/plan.md). This file is retained as
> historical evidence.

# Generic AI SDLC workflow

Status: Accepted workflow baseline; current cleanup authorized · Date: 2026-12-11
Intent: [intent.md](./intent.md) · Specification: [spec.md](./spec.md)

## Current decision

The repository keeps the six-stage AI SDLC for Claude, Codex and people. The
owner has directed that all App-based PR creation and custom automated review
gates be removed. The owner creates, reviews and merges PRs themselves. This
decision replaces the earlier proposed App authoring and GitHub review-check
model; that model is not part of the workflow.

## Scope

- Remove the App PR workflow, custom review workflow, Claude PR-comment
  workflow that can push branch changes, gate checker and code used only by
  those workflows.
- Remove the Code Owners file that automatically requested the repository
  owner to review PRs.
- Remove only the regression cases that exercised the deleted custom review
  checker. Keep the AI SDLC stage, policy, formatting and evaluation checks.
- Keep the pull request requirement, normal `verify` and Dependency review
  checks, CodeQL scanning, branch deletion protection and force-push
  protection. Remove review approval, code-owner approval, stale-review,
  last-push approval, thread-resolution and custom review-check requirements.
- Remove the repository's `ai-sdlc-pr` Actions environment and its App
  settings. Delete the account's `APP-001 AI SDLC` App.
- Update the operating guide, instructions, PR template, ruleset files and
  change record to describe the owner-managed PR process.
- Preserve existing product code, product tests, ordinary CI and unrelated
  user changes.

## Work sequence

1. Inspect the active branch, working tree, current rulesets, workflows and
   references. Preserve unrelated work.
2. Remove the PR App and review-check implementation and update the docs.
3. Update local and live rulesets to keep CI and branch safety while removing
   review-only requirements. Remove the App and Actions environment.
4. Run the repository AI SDLC checks, formatting and workflow syntax checks.
   Read back the live rulesets, environment list and GitHub App settings.
5. Report exact results, including any external deletion still queued by
   GitHub. Do not create or publish a PR, push, merge, or modify product code.

## Validation

- Search active source and configuration for references to the deleted PR App
  and review check.
- Run `node --test scripts/ai-sdlc/*.test.mjs` and the changed-file format
  check.
- Parse local ruleset JSON and run actionlint on remaining GitHub workflows.
- Read back GitHub rulesets and Actions environments. Confirm required CI
  checks remain and there are no PR approval requirements or custom review
  status checks.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-11
Evidence: Owner instructed removal of the PR App and review gate and specified that they will create, review and merge PRs themselves.

The generic six-stage process remains usable. Owner-managed PRs are not blocked
by an automated review check or required approval. Ordinary CI and branch
safety controls remain in place. The App, its environment, its code and its
custom review tests are removed. The unrelated user edit remains untouched.
