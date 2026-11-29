# ADR-023: Single dependency editor

## Status

Accepted

## Context

Timeline & Dependencies exposed separate actions for reviewing AI suggestions,
setting up links, editing saved links, and generating another suggestion set.
These actions split one planner task across multiple entry points. Regeneration
also repeated work the planner could already complete by editing the links.

## Decision

- Keep the initial suggestion draft prepared automatically after all active
  package plans are approved. It remains provisional and never changes saved
  dependency links without the planner's explicit selection.
- Use one dependency action in the Timeline & Dependencies workspace. It opens
  the dependency editor, where the planner can select prepared links during
  initial setup or edit saved links later.
- Remove the separate suggestion-review entry point and user-triggered
  suggestion regeneration. The editor can still add package and service links
  directly.
- If the prepared draft cannot be loaded or generated, keep saved links intact
  and let the planner continue with manual setup. Do not create a new draft as
  an edit-time recovery step.
- Keep server-side permission, version, and graph validation before applying
  selected suggestions or saving links.

## Consequences

- The initial prepared links remain visible on the graph and are available in
  the same editor the planner uses to set up dependencies.
- Once setup is complete, editing does not start another AI workflow; the
  planner changes the saved package or service links directly.
- A failed initial preparation can be recovered by adding links manually. The
  planner cannot request a replacement suggestion draft from this workspace.

## Superseded decisions

This ADR supersedes the separate suggestion-review and edit-time regeneration
entry points described in ADR-017 and ADR-022. Their decisions on provisional
AI output, explicit planner selection, server validation, authorization, and
critical-path calculation remain in force.
