---
name: review-incident
description: Write a blameless evidence-based review of a production incident, failed release, CI-health alert, or repeated engineering failure and record follow-up actions.
---

# Review an incident

1. Read `AGENTS.md` and related incident reviews. Gather timelines, affected
   users and systems, observed behavior, recovery actions, and supporting
   logs. Separate facts from hypotheses.
2. If personal data may have been exposed, notify the owner and follow the
   applicable incident-response process immediately. Do not put sensitive
   records, credentials, or tokens in the review.
3. Identify the system conditions that allowed the event and why existing
   controls did not catch it. Avoid assigning blame to a person.
4. Write `docs/incidents/<date>-<short-title>.md` using
   [the incident template](templates/incident-template.md), then index it in
   `docs/incidents/README.md`.
5. Record the smallest effective follow-up: product fix, existing check,
   authorized workflow regression check, review rule, or operational action.
   Do not create new tests without owner authorization.
6. Report the evidence, cause, follow-up owner, and unresolved questions.

## Template

Use `templates/incident-template.md`.
