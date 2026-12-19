---
name: ai-sdlc
description: Run Eventorch's six-stage AI SDLC, resume an existing change record, or choose the right workflow procedure for a feature, fix, release, decision, or incident.
---

# Eventorch AI SDLC

Read `AGENTS.md`, `docs/engineering/development-guide.md`, and the nearest
local instructions before work. Follow Plan → Design → Build → Test → Deploy →
Maintain. The owner accepts each required artifact; an assistant records only
acceptance the owner actually gave. Resume an existing record and do not ask
for an unchanged acceptance again.

| Work                           | Skill                                               |
| ------------------------------ | --------------------------------------------------- |
| Capture a requested change     | [$write-intent](../write-intent/SKILL.md)           |
| Define expected behavior       | [$write-spec](../write-spec/SKILL.md)               |
| Plan implementation            | [$write-plan](../write-plan/SKILL.md)               |
| Record an engineering decision | [$write-adr](../write-adr/SKILL.md)                 |
| Verify completed work          | [$verify-change](../verify-change/SKILL.md)         |
| Prepare owner-reviewed PR text | [$open-pull-request](../open-pull-request/SKILL.md) |
| Assess a release               | [$prepare-release](../prepare-release/SKILL.md)     |
| Learn from an incident         | [$review-incident](../review-incident/SKILL.md)     |

For a substantial change, use the following gates in order:

1. **Plan:** write `intent.md` and wait for owner acceptance.
2. **Design:** write `spec.md`, resolve concerns, and wait for lead-developer
   acceptance.
3. **Build:** write `plan.md`, wait for developer acceptance, then implement.
4. **Test:** run the checks required by the repository and report evidence.
5. **Deploy:** prepare evidence for the owner; the owner creates, reviews, and
   merges pull requests.
6. **Maintain:** review incidents and feed corrective actions back into the
   workflow.

Small one-file fixes may use the documented exception in `AGENTS.md`. Do not
invent a waiver. Before a substantial implementation, run:

```sh
node scripts/ai-sdlc/check-change.mjs --record <change-directory> --stage build
```

This checks recorded fields; it cannot verify who accepted them. New tests
need explicit owner authorization. List missing cases in
`docs/testing/awaiting-tests.md` until authorized.

Use the [operator guide](../../../docs/engineering/ai-sdlc-workflow.md) for
tool setup, hook trust, evaluation limits, and what remains manual. Local hooks
are guardrails, not substitutes for CI or GitHub controls.

The owner creates, reviews, and merges pull requests. Feature pull requests
target `dev`; release pull requests go from `dev` to `main`. Never claim the
owner's approval or merge.

For a finished change, ask a fresh read-only reviewer to use
[`verifier.md`](references/verifier.md). Ask a separate security reviewer for
changes involving authentication, permissions, uploads, external input,
dependencies, workflows, or personal data using
[`security-reviewer.md`](references/security-reviewer.md). Include untracked
files in both reviews.
