# Make the AI SDLC Codex-native plan

Status: Accepted · Specification: [spec.md](./spec.md) · Date: 2026-12-18

## Files that change

| File or directory                                                                                                                                                                                                | Change                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AGENTS.md`, `README.md`, `REVIEW.md`, `client/README.md`, `client/.agents/skills/shadcn/mcp.md`, `docs/rules/standard.md`, `docs/incidents/README.md`, `docs/changes/README.md`                                 | Make the repository guidance agent-neutral and point to Codex skills and the development guide; remove active cross-company and retired assistant references.                                                                                                      |
| `CLAUDE.md`, `.claude/settings.json`, `.claude/launch.json`, `.claude/hooks/format-edited-file.mjs`                                                                                                              | Remove active Claude-specific instructions, plugin registration, launch configuration and formatter hook after transferring their useful guidance.                                                                                                                 |
| `docs/engineering/development-guide.md`                                                                                                                                                                          | Add an agent-neutral home for day-one commands and project-specific implementation pitfalls from `CLAUDE.md`.                                                                                                                                                      |
| `.agents/skills/ai-sdlc/**`, `.agents/skills/{write-intent,write-spec,write-plan,write-adr,verify-change,open-pull-request,prepare-release,review-incident}/**`                                                  | Rewrite the workflow instructions for Codex and make each procedure directly discoverable as a repository skill. Keep one copy of each template and shared rule.                                                                                                   |
| `.agents/skills/ai-sdlc/references/LICENSE`, `.agents/skills/ai-sdlc/references/source.md`, `scripts/ai-sdlc/vendor/**`                                                                                          | Remove copied source material only after replacing it with independently authored workflow guidance and policy code. Retain required notices for any material that remains.                                                                                        |
| `.codex/hooks.json`, `scripts/ai-sdlc/codex-policy-hook.mjs`, `scripts/ai-sdlc/codex-format-hook.mjs`                                                                                                            | Keep the Codex pre-tool policy hook, remove its upstream runtime dependency, and add a Codex-native post-tool formatting hook for supported edited frontend files.                                                                                                 |
| `scripts/ai-sdlc/policy-hook.test.mjs`, `scripts/ai-sdlc/codex-hook-handlers.test.mjs`, `scripts/ai-sdlc/format-and-evals.test.mjs`, `scripts/ai-sdlc/workflow-gates.test.mjs`, `docs/testing/awaiting-tests.md` | Keep the authorized AI-SDLC regression coverage and update fixtures and expectations for the Codex-only setup. Do not remove product tests or weaken checks.                                                                                                       |
| `evals/README.md`, `evals/run-evals.mjs`, `evals/evaluation.mjs`, `evals/evaluation.test.mjs`, `evals/tasks/*.json`, `scripts/ai-sdlc/format-and-evals.test.mjs`                                                 | Make agent evaluations Codex-only and manually invoked. Use a restricted child environment and closed deterministic check IDs, replace unsupported per-tool, turn and dollar limits with sandbox profiles and a wall-clock timeout, and describe remaining limits. |
| `.github/workflows/agent-evals.yml`, `.github/workflows/ci-health.yml`, `scripts/ci-health/detect-drift.mjs`, `scripts/ci-health/control-bands.json`, `.github/workflows/ci.yml`                                 | Remove Claude/plugin/API-key jobs. Keep deterministic CI-health issue reporting and the existing deterministic repository-script checks; do not add a Codex API credential to CI.                                                                                  |
| `docs/engineering/ai-sdlc-workflow.md`, `docs/engineering/ai-sdlc-alignment-audit-2026-12-05.md`                                                                                                                 | Update the active operator guide; keep the dated audit as history and label its old tool findings as historical.                                                                                                                                                   |
| `docs/adrs/ADR-039-generic-ai-sdlc-tool-adapters.md`, `docs/adrs/ADR-040-codex-native-ai-sdlc.md`, `docs/adrs/README.md`                                                                                         | Mark the earlier adapter choice superseded and record the accepted Codex-only direction.                                                                                                                                                                           |
| `docs/changes/draft-align-ai-sdlc-workflow/{intent,spec,plan,verification}.md`                                                                                                                                   | Mark the prior Claude-and-Codex decision as superseded and link this replacement without rewriting its historical evidence.                                                                                                                                        |
| `client/apps/eventorch-app/eslint.config.js`                                                                                                                                                                     | Remove the obsolete `.claude/**` ignore.                                                                                                                                                                                                                           |

The two clean, detached worktrees currently under `.claude/worktrees/` are
user workspace data, not active tracked configuration. Preserve and do not
move or remove them as part of this change.

## Order of work

1. Make the AI-SDLC skill and all eight procedures discoverable directly from
   `.agents/skills/`. Rewrite their instructions and templates in Eventorch's
   own terms, preserve the six stages, approval gates and owner-managed PR
   rules, and update repository references to the single Codex entry point.
   Transfer the useful day-one commands from `CLAUDE.md` into
   `docs/engineering/development-guide.md` before deleting the old file.
   **Proof:** inspect skill metadata and links; run the Codex skill validator
   on the new skill folders; run the change-record checker through design.
2. Replace the hook's vendored policy dependency with locally authored rules
   that preserve the existing tested protections. Add the Codex `PostToolUse`
   formatter handler and register it alongside `PreToolUse` in
   `.codex/hooks.json`. Remove root Claude settings and handlers only after
   their deny rules and useful formatter behavior are covered by the Codex
   setup or documented repository protections.
   **Proof:** run the policy and formatter handler regression checks; parse
   the hook JSON; review the handler inputs, output and allowed file paths.
3. Convert the local eval runner and task definitions to Codex CLI, with a
   disposable clone, no clone remote, no ignored caller files, and a permission
   profile intended to grant read-only or write access only to that clone and
   minimal runtime files; disable network, user config and MCP tools, validate
   the profile config before each model run, and apply a wall-clock timeout.
   Require Codex CLI 0.138.0 or newer. Document that managed legacy
   `sandbox_mode` settings can override named profiles and are not reliably
   readable by the runner. Remove Claude eval execution from GitHub Actions and
   remove the optional Claude diagnosis job while retaining deterministic
   CI-health reporting. Keep CI running the deterministic repository and
   workflow checks already in `.github/workflows/ci.yml`.
   **Proof:** run synthetic runner checks with an executable double; verify
   clone cleanup and caller isolation; parse remaining workflow YAML; inspect
   CI permissions and confirm no model key or plugin installation remains.
4. Add ADR-040, update ADR-039's status and index, supersede the earlier
   multi-agent change record, and update the active operator guide, incident
   guidance, evaluation notes and awaiting-tests ledger. Preserve the dated
   audit and accepted historical evidence.
   **Proof:** search active workflow paths for Claude/Healthalyst runtime
   references; review every remaining hit and confirm historical records or
   the in-product AI provider are outside the accepted scope.
5. Review the complete diff, then run the AI-SDLC/script checks, changed-file
   formatter, skill metadata validation, `check-change` through build, and
   `git diff --check`. Check workflow syntax with `actionlint` if installed;
   otherwise parse YAML and report that `actionlint` was unavailable.
   In a fresh trusted Codex session, invoke `$ai-sdlc`, one procedure skill,
   and inspect `/hooks` to verify the actual host loaded the hooks. If the
   current desktop session cannot provide a fresh-session trust readback,
   report that runtime check as unverified and give the owner the exact
   review step.
   **Proof:** record each actual command result; distinguish deterministic
   handler checks from live Codex discovery and hook execution.

## Risks

- The policy hook controls sensitive file access and Git actions. Replacing
  upstream code could lose edge-case coverage; preserve the existing policy
  regression cases and do not describe the hook as a security boundary.
- Codex CLI does not expose the current eval runner's per-task tool allowlist,
  turn limit or dollar cap. A local timeout and sandbox reduce exposure but
  do not enforce a dollar ceiling. Keep model evals manual and out of CI, and
  document this limit plainly.
- Codex permission profiles do not compose with legacy `sandbox_mode`. The
  runner validates that the CLI parses its profile but cannot read back
  cloud-managed effective permissions, so managed account evaluation requires
  administrator confirmation that legacy mode is not forced.
- A Codex project hook only runs when the owner has reviewed and trusted it.
  A valid JSON file or direct handler test does not prove the active desktop
  session loaded or trusted it.
- Old historical records and the two preserved worktrees may still contain
  Claude or Healthalyst strings. They are not active configuration and will
  not be erased or relocated by this plan.
- Eventorch's in-product Anthropic integration remains untouched under the
  accepted scope.

## Rejected alternatives

- Keep the shared Claude plugin and merely document Codex workarounds —
  rejected because the owner wants Eventorch's workflow to work from Codex
  without depending on Claude or the company plugin repository.
- Run Codex evaluations in GitHub Actions using an OpenAI credential —
  rejected because the accepted specification requires no new provider
  credential and no provider-based model job in CI.
- Delete all old records and local worktrees to make a global text search
  clean — rejected because the owner accepted preserving audit history and
  the worktrees are user workspace data, not active tracked configuration.

## Proof

- `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs`
- `node scripts/ai-sdlc/check-changed-format.mjs`
- `node scripts/ai-sdlc/check-change.mjs --record docs/changes/draft-codex-native-ai-sdlc --stage build`
- Codex skill validator for each new repository skill.
- JSON parse for `.codex/hooks.json`; YAML parse and `actionlint` when installed.
- Active-workflow reference scan; classify historical and product-provider results rather than claiming a repository-wide zero-match.
- Fresh Codex session `$ai-sdlc`, `$write-intent` (read-only request), and `/hooks` trust/load readback where available.
- `git diff --check` and final status/diff review; unrelated user changes remain unchanged.

## Acceptance

Accepted by: Repository owner
Accepted on: 2026-12-18
Evidence: User response "proceed" in this Codex conversation after the plan and remaining acceptance gate were presented.
