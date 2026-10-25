# Illustrated inline notices

Date: 2026-10-25
Status: Accepted

## Context

`InlineNotice` appears across the planner, client portal, and shared document
surfaces. Its small tone icons provide little visual distinction from ordinary
control icons, while page and panel outcomes already use the licensed GitLab
illustration set adapted to Eventorch's light and dark semantic tokens.

## Decision

Every `InlineNotice` uses a tone-matched illustration in place of its status
icon. A notice may provide a more specific illustration when its message
describes a distinct state, such as a completed package readiness plan. The
illustration remains decorative to assistive technology; visible text and the
existing status tone continue to communicate the message.

Interactive controls and navigation continue to use `@eventorch/icons`.
Illustration artwork remains in `@eventorch/ui/src/illustrations`, with the
GitLab MIT licence and source attribution retained alongside the adapted art.

## Consequences

Inline notices reserve a 48px visual slot. Their text and actions remain
responsive, and the component retains its existing role, tone colors, and
recovery behavior. New notice artwork must use semantic theme variables and
must not import the raw GitLab catalogue into application code.
