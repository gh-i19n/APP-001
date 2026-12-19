---
name: write-intent
description: Capture a requested product change or maintenance problem in an intent record before designing it. Use when no matching change record exists.
---

# Write an intent

1. Read `AGENTS.md`, the development guide, and relevant change and incident
   records. Search for an existing record before creating another.
2. Clarify only decisions that cannot be established from the request or
   repository. Keep the questions together and brief; continue independent
   discovery while waiting for answers.
3. Create `docs/changes/<issue>-<slug>/intent.md`, or
   `docs/changes/draft-<slug>/intent.md` when there is no issue. Use
   [the intent template](templates/intent-template.md).
4. Describe the problem and desired outcome in the requester's terms. Keep
   solutions, screens, and implementation choices out of intent.
5. Leave the record in `Draft` until the product owner accepts it. Record the
   owner's actual acceptance in the Acceptance section with date and evidence.
6. After acceptance, the next step is a specification. Do not open an issue,
   contact anyone, or change external systems unless asked.

Never put credentials, tokens, or personal records in the change record. If
the change introduces a new way of collecting or sharing personal data, record
that concern for the specification and the owner's privacy decision.
