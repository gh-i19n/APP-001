---
status: proposed
date: 2026-12-18
decision-makers: repository owner
consulted: repository owner through the accepted change specification
informed: repository contributors through the change review
---

# ADR-040: Codex-native AI SDLC

## Context and problem statement

Eventorch's six-stage delivery lifecycle is useful, but its active repository
setup depended on a company-owned coding-assistant plugin and model jobs. The
owner wants Eventorch to remain independent of that company account while
using Codex as the repository's coding assistant. The workflow must keep human
acceptance and owner-managed PRs without adding an automated PR or review gate.

## Decision drivers

- Keep Plan → Design → Build → Test → Deploy → Maintain and its human gates.
- Make the workflow discoverable directly in Codex through repository skills.
- Remove active dependency on the company plugin repository and its provider
  key.
- Keep ordinary deterministic CI, workflow regression checks and owner-managed
  PRs; do not add a model job or automated review blocker.
- Preserve prior records as history and preserve Eventorch's product AI
  provider integrations.

## Considered options

- Keep the existing multi-assistant plugin and add equivalent Codex
  instructions and adapters.
- Use repository-local Codex skills and Codex-native hooks, with optional
  model evaluations run manually in a disposable local clone.
- Move the workflow into a separate personal plugin repository.

## Decision outcome

Chosen option: "Use repository-local Codex skills, reviewed local hooks, and
manual isolated evaluations." Keep the six-stage policy in `AGENTS.md` and
the direct `.agents/skills/` procedures. Use `.codex/hooks.json` for local
file/command guardrails and frontend formatting. Keep deterministic workflow
checks in ordinary CI. Do not run provider evaluations in GitHub Actions or
add an automated PR-authoring or AI-review gate.

### Consequences

- Good, because Eventorch no longer needs the company plugin location or its
  provider key to use the development workflow.
- Good, because the same accepted records and approval gates remain visible
  in the repository and usable across Codex sessions.
- Bad, because project hooks require owner trust, are not a complete sandbox,
  and cannot prove remote branch protection.
- Bad, because local model evaluations have no dependable per-task turn or
  spending cap; the runner applies sandbox profiles and a wall-clock timeout.
- Existing in-product model provider configuration remains outside this
  repository-tooling decision.

### Confirmation

Review the operator guide and workflow regression checks. Confirm that active
workflows contain no coding-agent plugin install or provider model job, that
ordinary CI still runs deterministic checks, and that the owner remains the
only PR author/reviewer/merger required by the repository process. Hook trust
and live Codex skill discovery must be reported only after observing them in a
fresh Codex session.

## Pros and cons of the options

### Keep a multi-tool plugin and adapters

- Good, because multiple coding assistants would share a published procedure
  package.
- Bad, because it keeps Eventorch operationally tied to the company plugin and
  requires ongoing cross-tool maintenance.

### Use a separate personal plugin repository

- Good, because multiple projects could consume a centrally versioned
  workflow.
- Bad, because Eventorch needs no shared installation boundary, and this adds
  hosting, versioning and installation work before a second consumer exists.

## More information

- [Accepted change specification](../changes/draft-codex-native-ai-sdlc/spec.md)
- [AI SDLC operator guide](../engineering/ai-sdlc-workflow.md)
- [Superseded ADR-039](ADR-039-generic-ai-sdlc-tool-adapters.md)
