---
name: ai-sdlc
description: Run the generic six-stage AI SDLC workflow in Eventorch, including intent, specification, plan, implementation verification, ADRs, PR preparation, release readiness and incident reviews. Use for substantial changes and maintenance, and to resume accepted work across Claude and Codex.
---

# Generic AI SDLC workflow

Read `AGENTS.md`, `CLAUDE.md` and the existing change folder before acting.
Follow Plan → Design → Build → Test → Deploy → Maintain. People accept gates.
Resume the same record across tools. Acceptances already given remain valid
unless the artifact changes materially. Never infer missing acceptance.

| Task                     | Procedure                                                             |
| ------------------------ | --------------------------------------------------------------------- |
| Capture intent           | [write-intent](references/procedures/write-intent/SKILL.md)           |
| Specify behavior         | [write-spec](references/procedures/write-spec/SKILL.md)               |
| Plan implementation      | [write-plan](references/procedures/write-plan/SKILL.md)               |
| Record architecture      | [write-adr](references/procedures/write-adr/SKILL.md)                 |
| Verify implementation    | [verify-change](references/procedures/verify-change/SKILL.md)         |
| Prepare a PR             | [open-pull-request](references/procedures/open-pull-request/SKILL.md) |
| Assess release readiness | [prepare-release](references/procedures/prepare-release/SKILL.md)     |
| Review an incident       | [review-incident](references/procedures/review-incident/SKILL.md)     |

Read only the procedure needed for the current stage. Draft planning artifacts
are allowed before acceptance; implementation requires an accepted plan.
Before implementing substantial work, run
`node scripts/ai-sdlc/check-change.mjs --record <change-directory> --stage build`.
This checks recorded evidence; a person must still verify its provenance.
A small fix uses the repository's documented exception, not an invented waiver.

Delegate finished-work verification to a fresh, read-only reviewer using
[verifier](references/verifier.md), and use a separate
[security reviewer](references/security-reviewer.md) for sensitive changes.
Both report evidence; neither accepts human gates. Include untracked files.

Codex reads these procedures directly. Claude can use the installed
`ai-native-sdlc` plugin with the same repository rules. Never assume a Claude
hook runs in Codex. See [the operator guide](../../../docs/engineering/ai-sdlc-workflow.md)
for trust, coverage and outstanding prerequisites.

New tests require explicit owner authorization. Log missing cases instead.
The repository owner creates, reviews and merges pull requests. The assistant
prepares change evidence and a PR description; it does not create or publish
the PR unless the owner explicitly asks. Feature PRs target `dev`; releases
flow from `dev` to `main` with `prepare-release` evidence. Never claim the
owner's review or merge on their behalf.
