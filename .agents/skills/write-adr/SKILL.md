---
name: write-adr
description: Record a significant architecture or engineering decision, including options, trade-offs, consequences, and how the decision will be checked.
---

# Write an architecture decision record

1. Read `docs/adrs/README.md` and related decisions. Find the next available
   number and identify any decision this one replaces.
2. Describe the context, decision drivers, options, trade-offs, selected
   outcome, consequences, and how compliance will be checked.
3. Create `docs/adrs/ADR-NNN-<short-title>.md` from
   [the ADR template](templates/adr-template.md), then add it to the index.
4. Use `Proposed` until the owner accepts the decision under repository
   policy. Do not claim a proposal is accepted because it was written or
   reviewed by an assistant.
5. When replacing an accepted decision, link the records and mark the old one
   superseded. Preserve its decision history and evidence.

Use an ADR for hard-to-reverse choices, cross-module changes, new dependencies
or vendors, or new handling of personal data, as required by `AGENTS.md`.
