# Generic AI SDLC workflow

Eventorch uses Plan → Design → Build → Test → Deploy → Maintain. This process
is shared by Claude, Codex and people working in the repository.

## Start or resume

1. Read `AGENTS.md`, `CLAUDE.md` and the current change folder.
2. Continue from the last accepted stage. Record human acceptance with its
   source and date; an assistant cannot supply acceptance.
3. Claude uses the `ai-native-sdlc` plugin. Codex reads
   `.agents/skills/ai-sdlc/SKILL.md` and the procedure for the current task.
4. Follow the accepted plan. New tests require explicit owner authorization.
5. Run relevant checks and report their actual results.

Small fixes may start at Build under the documented exception. Feature PRs
target `dev`; releases go from `dev` to `main`. The repository owner creates,
reviews and merges PRs. Assistants can prepare evidence and review findings,
but never represent them as the owner's review or merge on the owner's behalf.

## Stage evidence

| Stage    | Evidence                                                             | Human decision                                         |
| -------- | -------------------------------------------------------------------- | ------------------------------------------------------ |
| Plan     | Intent in `docs/changes/<issue>-<slug>/intent.md`                    | Product owner accepts the outcome.                     |
| Design   | `spec.md` with named concerns                                        | Lead developer accepts the design.                     |
| Build    | Accepted `plan.md` and implementation                                | Developer follows or updates the plan.                 |
| Test     | Relevant check results, screenshots when applicable, review evidence | A person reviews the evidence and accepts their gates. |
| Deploy   | Owner-created feature or release PR                                  | Owner reviews and decides whether to merge.            |
| Maintain | Incident review in `docs/incidents/`                                 | Developer on duty triages follow-up work.              |

A draft or passing check is not human acceptance. If scope changes, update the
accepted plan before proceeding. Small-fix and test-authorization rules in
`AGENTS.md` still apply.

## Codex hook trust and coverage

The native configuration is `.codex/hooks.json`. Review its handler and the
vendored source before trusting it. In a fresh local Codex session use
`/hooks`, or the desktop hook-review interface, to trust the current
configuration. After changes, repeat that review. Do not edit the trust
database or use a bypass flag. A session started before a configuration
change does not prove the new hook is active.

The adapter handles supported local tool payloads such as shell commands,
native patch targets, explicit file paths and direct protected-branch
operations. It adds application credential-file exclusion, symlink resolution
for explicit paths, malformed-input denial and nonempty interactive-input
denial. Unknown payloads, arbitrary programs, shell aliases, API variants,
interactive sessions, hosted tools and hook host failures are not fully
covered. Keep OS permissions, credential limits, server checks and remote
branch protection. Never describe the hooks as a complete security boundary.

Use synthetic fixtures and harmless blocked-command strings when checking
interception. Direct adapter invocation proves a policy response, not that a
host intercepted the call.

## GitHub controls

Live readback on 2026-12-11 confirms `Protect dev` and `Protect main` remain
active. Both keep the pull request requirement, `verify` and `Dependency
review` checks, CodeQL scanning, branch deletion protection and force-push
protection. Neither requires an approving review, code-owner approval, stale
review dismissal, last-push approval, review-thread resolution or an AI review
status check. The repository owner can create, review and merge their own PRs.

The AI SDLC PR App, its workflow and helper have been removed. The `Claude`
PR-comment workflow and `Claude review` workflow are disabled; Claude will no
longer run from PR review comments or push fixes to PR branches. The
`ai-sdlc-pr` Actions environment has been deleted. Developer Settings now
shows no GitHub Apps. No App key was stored as an Actions secret. Ordinary CI,
Dependency review, CodeQL and Agent eval workflows remain in place.

This removes the custom review blocker. It does not make unrelated formatter,
application, security or CI failures pass; report their actual results and fix
them through the same six-stage process.

## Checks and evaluations

Run the AI SDLC checks with:

```sh
node --test scripts/ai-sdlc/*.test.mjs
```

The tests use synthetic records and executable doubles; they do not prove
native hook interception, real provider execution or live GitHub enforcement.

Validate recorded prerequisites before advancing:

```sh
node scripts/ai-sdlc/check-change.mjs --record docs/changes/<issue>-<slug> --stage design
node scripts/ai-sdlc/check-change.mjs --record docs/changes/<issue>-<slug> --stage plan
node scripts/ai-sdlc/check-change.mjs --record docs/changes/<issue>-<slug> --stage build
```

The checker validates record shape, not identity or truth of human claims. Use
`node scripts/ai-sdlc/check-changed-format.mjs` for changed supported files.
The regular backend, frontend and repository-script gates remain in CI. Do not
call an unrun or failed check successful.

Read `evals/README.md` before running provider tasks. The runner uses committed
source in disposable local clones and does not reset this checkout. Clone
isolation is not a sandbox. Never copy application environment files or bypass
hook trust. Codex evaluation remains unverified until its task limits are
shown to match the Claude path.

## Maintenance

Procedure provenance is in `.agents/skills/ai-sdlc/references/source.md` and
policy provenance is in `scripts/ai-sdlc/vendor/source.json`. Review upstream
diffs, update pins and licenses deliberately, and repeat relevant checks,
trust review and evaluations. If a guardrail blocks legitimate work, record
the tool shape without secret content and fix the narrow handler through the
normal workflow. Incident reviews feed the next intent through the same six
stages.
