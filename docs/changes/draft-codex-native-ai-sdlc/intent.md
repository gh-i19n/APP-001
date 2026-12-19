# Keep the AI SDLC and make it Codex-native

Status: Accepted · Issue: not linked · Author: Repository owner · Date: 2026-12-18

## Problem

The AI SDLC is useful, but the repository still has Claude-specific settings,
commands and automation. Eventorch is my personal product, and I want to use
Codex for this workflow without connecting Eventorch to Claude or a company
repository.

## Outcome

Codex can carry out the same six-stage AI SDLC, with the same change records,
human decisions and delivery rules. The workflow is available from this
repository and does not depend on Claude, an Anthropic API key, or a company
hosted plugin.

## Affected users and systems

- Users: the repository owner and Codex working in Eventorch.
- Applications: repository instructions, Codex skills and hooks, workflow
  documentation, evaluation and CI configuration.
- Backend: none.

## Constraints

- Preserve Plan → Design → Build → Test → Deploy → Maintain and existing human
  acceptance gates.
- The repository owner creates, reviews and merges pull requests. Do not add an
  automated PR author, review request or review gate.
- Keep ordinary CI and existing authorized AI-SDLC regression coverage. Do not
  change product behavior or remove product code as part of this workflow work.
- Do not require a Claude or Anthropic API key for repository workflow use.
- Preserve historical change records and legally required notices unless the
  content they cover has been independently replaced.

## Open questions

- The proposed specification keeps Eventorch's in-product Anthropic model
  provider unchanged; it treats that feature separately from the coding-agent
  workflow.

## Acceptance

Accepted by: Repository owner
Accepted on: 2026-12-18
Evidence: User request in this Codex conversation: keep the AI SDLC as it works
with Claude and make it work for Codex the same way, without Claude.
