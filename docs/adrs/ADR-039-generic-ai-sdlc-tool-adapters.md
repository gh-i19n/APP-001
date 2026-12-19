---
status: superseded
date: 2026-12-05
decision-makers: "@gh-i19n"
---

# ADR-039: Generic AI SDLC procedures with native tool adapters

> Superseded by [proposed ADR-040](ADR-040-codex-native-ai-sdlc.md) in the
> Codex-native workflow change. This preserves the history of the accepted
> 2026-12-05 decision; the replacement becomes effective when accepted.

## Context and problem statement

Eventorch already documents six delivery stages, but its Claude plugin does
not establish equivalent Codex execution controls. GitHub protection is not
active, and source configuration alone cannot prove an enforced workflow.

## Decision drivers

- One generic lifecycle and shared change records for either assistant.
- Human acceptance and release authority remain explicit.
- Portable repository setup with source provenance and observed evidence.

## Considered options

- Shared instructions alone.
- A second lifecycle tracker or a newly published shared plugin.
- Reviewed procedure copies, a retained Claude plugin and native Codex hooks.

## Decision outcome

Use repository-local generic procedures and a native Codex adapter around
reviewed pure policy functions. Retain the Claude plugin, six stages and
accepted records. Keep adaptations separate from unmodified vendored policy.
Record trust, coverage and actual execution separately from configuration.

The owner accepted this prospective architecture in the implementation plan
with "accepted, proceed" on 2026-12-05. This does not accept ADR-038
retroactively or approve a release, account purchase or repository visibility
change. The plan and this decision are preserved with this change in git history.

### Consequences

- Both assistants can resume the same intent, specification and plan.
- Source copies and their MIT license require deliberate review on updates.
- Codex hooks need normal trust review and do not cover every tool path or
  runtime failure. They complement least privilege and remote protection.
- Unsupported provider eval limits and unavailable GitHub features remain
  incomplete prerequisites; they cannot be reported as compliance.

### Confirmation

Use the control inventory and evidence in
`docs/changes/draft-align-ai-sdlc-workflow/verification.md`.
Passing independent review does not replace human gate acceptance.

## More information

- [Accepted plan](../changes/draft-align-ai-sdlc-workflow/plan.md)
- [Operator guide](../engineering/ai-sdlc-workflow.md)
- [Historical setup audit](../engineering/ai-sdlc-alignment-audit-2026-12-05.md)
