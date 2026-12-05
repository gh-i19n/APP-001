# Generic AI SDLC workflow

Eventorch uses Plan → Design → Build → Test → Deploy → Maintain.
This is a generic workflow. Source URLs and license notices identify the
upstream material; they do not brand the workflow.

## Start or resume

1. Read `AGENTS.md`, `CLAUDE.md` and the current change folder.
2. Resume the accepted stage. Record human acceptances with source and date.
3. Claude uses the `ai-native-sdlc` plugin. Codex reads
   `.agents/skills/ai-sdlc/SKILL.md` and the procedure for the current task.
4. Follow the accepted plan. New tests need explicit owner authorization.
5. Record actual checks and independent reviews. Publish only when authorized.

The integration branch is `dev`; production is `main`. Agents never merge.
Missing acceptance stops progression. A reviewer agent supplies evidence,
not human acceptance. A draft artifact is not an approval.

## Codex hook trust and coverage

The native configuration is `.codex/hooks.json`. Review its handler and the
vendored source before trusting it. In a fresh local Codex session use
`/hooks`, or the desktop hook-review interface, to review and trust the
current definitions. After updates, repeat normal trust review. Do not edit
the trust database or use a bypass flag. A session started before configuration
changes does not demonstrate the new hook is active.

The adapter handles supported local tool payloads: shell commands, native
patch targets including renames, explicit file/path fields and direct merge
or protected-branch mutation tool names. Shell checks reuse the reviewed
upstream policy. Eventorch adds local application credential-file exclusion,
symlink resolution for explicit file paths, malformed-input denial and
nonempty interactive-input denial. Ordinary polling and Ctrl-C remain possible.

Unknown tool payloads and arbitrary programs, shell aliases/scripts, API
variants and interactive sessions are not a complete security boundary.
Hosted tools can bypass local hook paths. Shell filename aliases/symlinks and
unknown MCP mutation names are not comprehensively interpreted. A hook host
error or timeout can allow execution even though handled adapter errors emit
an explicit denial. Retain OS permissions, credential limits, server checks
and remote protection. Never claim universal fail-closed behavior.

Use only synthetic fixtures and harmless blocked-command strings to observe
interception. Do not attempt a real protected push, merge or production action.
Directly invoking the adapter proves a policy response, not host interception.

## Control inventory

Snapshot date: 2026-12-05. See the change record verification report for
actual checks and independent verdicts. Native runtime and remote controls
remain unverified where the inventory says so.

| Control                | Claude                                                      | Codex                                                     | Evidence required                                      |
| ---------------------- | ----------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------ |
| Six-stage procedures   | Plugin configuration exists                                 | Local skill configured                                    | New-session discovery and shared-record resumption     |
| Human gates            | Repository policy                                           | Same policy and record                                    | Human acceptance source, date and git history          |
| File/Git guardrails    | Plugin enabled; runtime not observed                        | Native hook configured; trust/runtime not observed        | Actual intercepted synthetic calls in each host        |
| Malformed policy input | Upstream behavior requires verification                     | Explicit denial adapter                                   | Payload response and separate host-error limits        |
| PR review              | Automated workflow plus required manual fallback configured | Provider-neutral manual path                              | Successful latest-commit gate on an authorized PR      |
| Provider evals         | Existing tasks retained; runtime/key required               | NOT VERIFIED; restriction/turn/budget mapping unavailable | Bounded, trusted execution without relaxed permissions |
| Required branch checks | Intended JSON exists                                        | Same remote control                                       | Live protected branch and resolved required contexts   |
| Security scans         | Workflows exist                                             | Same remote control                                       | Available license and successful uploaded results      |
| Operations             | Existing workflows retained                                 | Same remote control                                       | Actual CI-health, metrics and release-record runs      |

The audit observed `protected: false` on `main` and `dev`. Ruleset access
returned HTTP 403 requiring an account upgrade or public repository. Keep
the repository private unless the owner explicitly decides otherwise.
Read-only metadata still exposes startup-failure runs with zero jobs; its
cause is unresolved. Do not infer a failed application test or billing cause.

## Checks and evaluations

Run changed formatting with `node scripts/ai-sdlc/check-changed-format.mjs`.
CI passes a full base SHA and checks changed supported files only. The normal
backend/frontend/script gates remain required. Report failures honestly.

Read `evals/README.md` before running provider tasks. The runner uses
committed source in disposable local clones and never resets this checkout.
Clone isolation is not a sandbox. Use normal runtime authentication; never
copy application environment files or bypass hook trust. Codex selection
currently fails visibly until equivalent task limits are demonstrated.

## Remote activation and completion

Remote configuration changes remain pending owner authorization and account
capability. First inspect intended settings and live state. Confirm the exact
resolved review-job context from a real run before adding it to the rulesets.
Do not guess a context, silently drop a required check or apply unavailable
settings. Use the existing settings script's preview when those prerequisites
are resolved, then review the exact changes before applying them.

The PR template leaves manual review and AI-assistance boxes unchecked.
A person writes the findings and attests. Missing provider access is not
successful review. Repository setup does not establish full alignment while
hook trust/runtime, evals, required checks or remote protection lack evidence.

## Source updates and recovery

Procedure provenance is in `.agents/skills/ai-sdlc/references/source.md`.
Policy provenance is in `scripts/ai-sdlc/vendor/source.json`. Review upstream
diffs, update pins and licenses deliberately, then repeat relevant checks,
trust review and evaluations. Source functions are a guardrail, not a complete
shell parser. Provider-specific adapters must not weaken shared policy.

If an adapter blocks legitimate work, record its tool shape without secret
content and fix the narrow handler through a reviewed change. If reverting
this setup is required, revert only its files and preserve unrelated work.
Do not bypass checks to obtain a green result. Incident reviews feed the next
intent through the same six stages.
