---
name: write-spec
description: Define user-visible behavior, data, constraints, and acceptance criteria from an accepted intent before planning implementation.
---

# Write a specification

1. Find the change folder and confirm `intent.md` is accepted. If it is not,
   stop before design work and tell the owner what acceptance is missing.
2. Read repository instructions, relevant architecture decisions, product
   documentation, nearby code, and applicable UI or API patterns.
3. Write `spec.md` beside `intent.md` using
   [the specification template](templates/spec-template.md).
4. Describe expected behavior and outcomes, not code structure. Include
   loading, empty, error, unauthorized, and success states for every changed
   screen or async journey.
5. State data and API contracts, validation, accessibility, privacy and
   security needs, and explicit out-of-scope items. Mark missing backend
   behavior as a dependency instead of presenting it as already available.
6. List ambiguity, conflicts with repository rules, and decisions needed from
   the owner under Concerns. Do not decide them silently.
7. Keep `spec.md` in `Draft` until the lead developer accepts it. Record only
   real acceptance evidence. After acceptance, prepare the implementation
   plan.

Do not implement or add tests while writing the specification. Do not claim
that privacy, compliance, or security review happened unless there is evidence.
