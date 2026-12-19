# AI SDLC workflow

Eventorch follows six delivery stages. Codex and the repository owner use the
same change records, acceptance gates and engineering rules. Start in Codex
with `$ai-sdlc`, or ask in ordinary language. The repository skills are in
`.agents/skills/`.

## The six stages

| Stage        | Work and evidence                                                                                                                                                                                                                                        | Gate                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Plan**     | `$write-intent` creates `docs/changes/<issue>-<slug>/intent.md`, describing the problem, outcome, users and scope.                                                                                                                                       | Product owner accepts the intent.                                                                                     |
| **Design**   | `$write-spec` records expected behavior, states, data/API effects, accessibility and security/privacy concerns.                                                                                                                                          | Lead developer accepts the specification and resolves concerns.                                                       |
| **Build**    | `$write-plan` lists files, sequence, risks and checks. Run `node scripts/ai-sdlc/check-change.mjs --record <folder> --stage build` before a substantial implementation.                                                                                  | Developer accepts the plan before code is written. Update the plan if implementation departs from it.                 |
| **Test**     | `$verify-change` runs required checks and gathers evidence. Request a fresh read-only verifier and a separate security review where the change requires them. Record missing tests in `docs/testing/awaiting-tests.md` unless the owner authorizes them. | The evidence supports review; an assistant cannot accept a human gate.                                                |
| **Deploy**   | Prepare a clear summary and verification evidence for the owner. Feature PRs target `dev`; a release PR goes from `dev` to `main` and uses `$prepare-release`.                                                                                           | The repository owner creates, reviews and merges PRs. No automated PR authoring or AI review gate is configured here. |
| **Maintain** | `$review-incident` records what happened, impact, evidence, contributing conditions and follow-up actions. CI health alerts are deterministic and reviewed by a person.                                                                                  | The developer on duty owns incident follow-up.                                                                        |

Small fixes such as a typo, one-file bug fix or dependency update may start at
Build without a change record, as allowed in `AGENTS.md`. Do not use this
exception to skip acceptance for substantial work.

## Use the Codex skills

The main entry is `$ai-sdlc`. Use a direct skill when the needed step is
already clear:

- `$write-intent`, `$write-spec`, `$write-plan`
- `$write-adr`, `$verify-change`, `$open-pull-request`
- `$prepare-release`, `$review-incident`

Each skill includes its procedure and links to a single template. Existing
accepted change records are resumed without asking for the same acceptance
again. The checker validates that required records are present and marked
accepted; it cannot authenticate the person who accepted them.

## Local hooks

`.codex/hooks.json` registers two local hooks:

- **PreToolUse** checks supported Codex file and command payloads for
  credential paths, protected branch pushes, merge commands and production
  deploy commands.
- **PostToolUse** runs Prettier on supported frontend files changed through
  `apply_patch`, `Edit` or `Write` tools.

Codex only runs project hooks after the owner reviews and trusts the current
hook definitions. In Codex CLI, use `/hooks` to inspect and trust them. If a
hook changes, review its new definition again. The policy and formatter
handler tests exercise the scripts directly; they do not prove that the active
Codex session loaded or trusted the hooks.

These handlers are local guardrails. The policy parser is not a shell
sandbox, hooks may be disabled or fail, and they do not replace server-side
authorization, CI, or GitHub controls. Do not treat a local hook as proof that
a push, review or deployment is protected remotely.

## CI and optional evaluations

GitHub Actions runs the deterministic repository checks, ordinary application
build and lint checks, dependency review, CodeQL and release workflow. The
workflow setup does not install a coding-agent plugin, run a model evaluation,
or require a provider API key. CI health alerting uses arithmetic over workflow
results and opens or updates an issue for a person to review.

Optional model-based behavior evaluations are manual and local. Read
[`evals/README.md`](../../evals/README.md) first. They use Codex CLI in a
temporary clone with a per-task read-only or workspace-write sandbox, disabled
hooks and MCP tools, and a 15-minute timeout. A Codex account is used for
authentication; account charges may apply. The runner cannot enforce a
per-task spending cap. Evaluation results are not a substitute for repository
CI or product-level regression checks.

## Change gates and verification commands

The accepted `intent.md`, `spec.md` and `plan.md` must be separate and remain
the source of truth for substantial work. Before implementation, verify the
record:

```sh
node scripts/ai-sdlc/check-change.mjs --record docs/changes/<issue>-<slug> --stage build
```

Run workflow checks and changed-file formatting with the commands in
[`development-guide.md`](development-guide.md). Report which commands ran,
their actual results, and any hook trust or live application behavior that
could not be verified. Do not call an unrun or failed check successful.

## Related decisions

- [ADR-039](../adrs/ADR-039-generic-ai-sdlc-tool-adapters.md) records the
  earlier multi-tool setup and is superseded by proposed ADR-040.
- [ADR-040](../adrs/ADR-040-codex-native-ai-sdlc.md) records the Codex-native
  direction.
- The [2026-12-05 alignment audit](ai-sdlc-alignment-audit-2026-12-05.md) is
  historical evidence of the repository before this setup was changed.
