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

Snapshot date: 2026-12-11. See the change record verification report for
actual checks and independent verdicts. Native runtime and remote controls
remain unverified where the inventory says so.

| Control                | Claude                                                      | Codex                                                                                                 | Evidence required                                       |
| ---------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Six-stage procedures   | Plugin configuration exists                                 | Fresh CLI session discovered skill; shared-record resumption unverified                               | New-session discovery and shared-record resumption      |
| Human gates            | Repository policy                                           | Same policy and record                                                                                | Human acceptance source, date and git history           |
| File/Git guardrails    | Plugin enabled; runtime not observed                        | CLI hook marked Trusted; desktop blocked a synthetic PreToolUse call. CLI runtime remains unverified. | Actual intercepted synthetic calls in each host         |
| Malformed policy input | Upstream behavior requires verification                     | Explicit denial adapter                                                                               | Payload response and separate host-error limits         |
| PR review              | Automated workflow plus required manual fallback configured | Provider-neutral manual path                                                                          | Successful latest-commit gate on an authorized PR       |
| Provider evals         | Existing tasks retained; runtime/key required               | NOT VERIFIED; restriction/turn/budget mapping unavailable                                             | Bounded, trusted execution without relaxed permissions  |
| Required branch checks | Main and dev rulesets active; review context pending        | Same remote control                                                                                   | Resolved review context and passing current-commit runs |
| Security scans         | Settings enabled; CodeQL has no analysis yet                | Same remote control                                                                                   | Successful uploaded results                             |
| Operations             | Existing workflows retained                                 | Same remote control                                                                                   | Actual CI-health, metrics and release-record runs       |

On 2026-12-06 the owner explicitly chose public visibility. The repository is
public, the configured `Protect main` and `Protect dev` rulesets are active,
and both branches report protected. Secret scanning, push protection and
Dependabot security updates are enabled; the default Actions token is
read-only. The prior 403 restriction is resolved.

Actions remain blocked by a separate account issue. A manually dispatched
`Delivery metrics` run created a job but no steps; its signed-in run summary
states: "The job was not started because your account is locked due to a
billing issue." This identifies the reason for that run. The earlier
`BuildFailed` startup failures had no jobs and may share the account cause,
but no retrospective GitHub diagnosis was available. The account owner must
clear the lock before live CI, review, scanning and maintenance runs can be
verified. All pinned action/reusable references resolve and local actionlint
passes.

## Checks and evaluations

Run the authorized workflow regressions with
`node --test scripts/ai-sdlc/*.test.mjs`. CI includes them in its existing
repository-script gate. These tests exercise public commands with synthetic
records and external executable doubles; they do not run paid model tasks.

Before each stage, validate the recorded prerequisites:

```sh
node scripts/ai-sdlc/check-change.mjs --record docs/changes/<issue>-<slug> --stage design
node scripts/ai-sdlc/check-change.mjs --record docs/changes/<issue>-<slug> --stage plan
node scripts/ai-sdlc/check-change.mjs --record docs/changes/<issue>-<slug> --stage build
```

Acceptance sections use `Accepted by:`, `Accepted on:` (YYYY-MM-DD) and
`Evidence:` fields, populated only from real human approval. The checker
validates records, not identity or the authenticity of those claims. It is
an explicit procedure step in both hosts, not a universal tool interceptor.

Run changed formatting with `node scripts/ai-sdlc/check-changed-format.mjs`.
CI passes a full base SHA and checks changed supported files only. The normal
backend/frontend/script gates remain required. Report failures honestly. The
2026-12-06 full run still has existing backend/frontend test failures outside
this setup; the owner explicitly excluded product repairs. Do not treat the
workflow regression results as a green application gate.

Read `evals/README.md` before running provider tasks. The runner uses
committed source in disposable local clones and never resets this checkout.
Clone isolation is not a sandbox. Use normal runtime authentication; never
copy application environment files or bypass hook trust. Codex selection
currently fails visibly until equivalent task limits are demonstrated.

## Remote activation and completion

Public visibility and repository settings were applied after the owner's
2026-12-06 authorization and read back from GitHub. The configured rulesets
currently require `verify`, `Dependency review` and CodeQL scanning. Confirm
the exact resolved review-job context from a real run before adding it as a
required check. Do not guess a context or silently drop a required check.
The existing settings script is the source for these settings; preview changes
before any later reapplication.

[Draft PR #27](https://github.com/gh-i19n/APP-001/pull/27) carries the setup
into `dev`. Its live checks are blocked before steps by the account billing
lock; the `AI SDLC review` job was skipped because the PR is a draft. The
observed context name alone does not prove the review gate works. Keep it out
of required statuses until a successful non-draft current-commit run is seen
after trusted-base integration.

The `AI SDLC review` job evaluates live PR/review metadata with
`scripts/ai-sdlc/check-review.mjs` from the trusted base revision. It uses
read-only credentials only to fetch metadata; no PR head code runs in that
job. Missing or stale human evidence fails. A current independent approval
or the author's explicit current-commit attestation plus findings can pass.
Because GitHub does not let a PR author approve their own PR, the author's
submitted `COMMENTED` review also counts when its body explicitly says the PR
was reviewed and its `commit_id` matches the current head. Ordinary comments,
bot reviews and stale reviews do not count. AI output never supplies human
review evidence.

Bootstrap constraint: the base branch must contain this checker before the
job can run. Its introduction PR will fail visibly if the base lacks it;
bootstrap requires the owner's reviewed integration decision. Do not add a
fallback that executes the head checker, bypasses the gate or fakes approval.
The job is configured locally; no successful remote run or required context
has yet been observed. Remote activation must confirm the resulting context.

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
