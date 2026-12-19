> **Superseded:** The current direction is recorded in
> [draft-codex-native-ai-sdlc](../draft-codex-native-ai-sdlc/intent.md),
> [specification](../draft-codex-native-ai-sdlc/spec.md) and
> [plan](../draft-codex-native-ai-sdlc/plan.md). This file is retained as
> historical evidence.

# Use the generic AI SDLC workflow consistently in Eventorch

Status: Accepted · Issue: not created · Originator: repository owner · Date: 2026-12-05

## Problem

The owner wants Eventorch to follow a generic AI SDLC workflow consistently
through Claude or Codex. The owner clarified that the workflow must use
generic terminology without organization branding.

The [audit](../../engineering/ai-sdlc-alignment-audit-2026-12-05.md) found that
the fetched Eventorch revision has adopted much of the six-stage workflow in
documents and configuration. Its branch protections are absent, recent Actions
runs have startup failures, and equivalent Claude/Codex enforcement has not
been established. The initially checked-out local main was also outdated.

## Outcome

Eventorch follows the generic six-stage AI SDLC workflow for work done through
Claude or Codex. Both use the same change artifacts, human acceptance gates,
verification evidence, review rules and release authority. Required controls
actually operate, and any external capability limitation is clearly recorded
rather than reported as completed compliance.

## Affected users and systems

- Repository owner, developers, reviewers, code owners and release manager.
- Claude and Codex sessions working on Eventorch.
- Repository instructions, change records, delivery checks, reviews,
  evaluations, branch protection and maintenance controls.
- No Eventorch customer workflow or runtime API behavior is requested.

## Constraints

- Preserve the exact six stages and acceptance responsibilities in the
  AI SDLC handbook. Tool adapters must not create a competing lifecycle.
- People accept gates; the authoring agent cannot approve its own work.
- Preserve existing product rules, architecture and unrelated work.
- Preserve the owner's requirement for explicit authorization before writing
  new tests; flag any resulting conflict in the specification.
- No historical approval may be invented. Acceptance of this intent does not
  accept the specification, implementation plan or release.
- No secrets or production credentials may be read or introduced into records.
- No new processing of customer personal or health data is intended.
- Account upgrades, repository visibility changes and production actions
  require an explicit owner decision.

## Open questions

- Owner: how should the private repository's unavailable ruleset capability
  be resolved? An account upgrade or visibility change cannot be assumed.
- Design must establish which automatic controls Codex supports and how to
  verify equivalent behavior without claiming Claude hooks run in Codex.
- Diagnose Actions startup failures before choosing a remedy.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-05
Evidence: Owner said "proceed" in this chat after the intent acceptance request.

Accepted by the repository owner on 2026-12-05 through the chat instruction
"proceed", in response to the request to accept this intent and advance to
specification. This acceptance is preserved with the change record in git history.

The specification was subsequently accepted on 2026-12-05. Current stage:
verification, following the accepted plan.
