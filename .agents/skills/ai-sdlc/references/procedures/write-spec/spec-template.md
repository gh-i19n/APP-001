# <Title> specification

Status: Draft · Intent: [intent.md](./intent.md) · Date: <yyyy-mm-dd>

## Summary

<Two or three sentences: what is being built and for whom.>

## Behaviour

<Numbered journeys, step by step, including what the system does at each
step.>

## Screens and states

<For each screen or panel: purpose, content, actions, and its loading, empty,
error, unauthorised and success states. Name the shared components it reuses
and any new shared component it needs.>

## Data and API

<Each request: method, path, request and response shape, failures and how
each is shown. Mark anything the backend does not provide yet as a Backend
dependency.>

## Validation

<Fields, limits and cross-field rules.>

## Accessibility

<Headings, focus order, keyboard use, announcements, touch targets, WCAG 2.2
AA concerns.>

## Privacy, security and offline

<What data is shown to whom, what must never be cached, logged or sent to
analytics, whether a data protection impact assessment is needed, and the
offline phase this belongs to.>

## Out of scope

- <What this change deliberately does not do.>

## Concerns

- <Conflict, ambiguity or risk> — decided by <role>.

## Acceptance

Accepted by: <person or owner role>
Accepted on: <yyyy-mm-dd>
Evidence: <actual dated approval source; leave placeholders until accepted>

## Eventorch adapter rules

Read the root instructions first. Both assistants use the same accepted
change folder and human gates. Codex reads this procedure as Markdown; slash
commands shown above are Claude invocations, not Codex commands.
Do not re-request an acceptance already given for the current artifact.
New tests require owner authorization. No external messages, merges or
production operations are authorized by reading this procedure.
