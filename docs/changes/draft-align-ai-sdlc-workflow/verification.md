# Generic AI SDLC setup verification

Date: 2026-12-05. Branch: `codex/align-ai-sdlc-workflow`.
Status: repository setup implemented and reviewed; full operational alignment incomplete.

## Implemented scope

- Generic six-stage procedures, source-pinned templates and reviewer guides.
- Native Codex hooks with explicit supported denials and documented coverage.
- Review workflow pinned to the reviewed manual fallback, refresh events and
  compatible human-attestation template.
- Changed-file formatting in CI, explicit policy ownership and an accepted ADR.
- Evaluation isolation in disposable clones. Frontend tasks provision their
  clone dependencies from an offline store before the model executes.
- Explicit missing-runtime and unsupported-Codex-eval prerequisites.

No application code, dependency versions, lockfiles, migrations, remote
settings or production configuration changed. No new tests were authored.
The owner's prior work remains in its original stash.

## Checks observed

| Check                             | Observed result                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| JavaScript entrypoint syntax      | `node --check` passed for the adapter, formatter and eval runner.                                                                    |
| Hook/provenance metadata          | JSON parsed; vendor policy bytes match reviewed source.                                                                              |
| Workflow syntax                   | All three changed YAML files parsed with installed PyYAML. This does not validate live Actions execution.                            |
| Changed-file formatting           | All matched files use Prettier code style.                                                                                           |
| Existing repository script checks | 26 tests, 26 passed, 0 failed.                                                                                                       |
| Frontend lint                     | 11 successful tasks, 11 total.                                                                                                       |
| Full backend gate                 | `./gradlew check`: 241 tests completed, 64 failed; BUILD FAILED. Compilation passed.                                                 |
| Frontend types                    | 12 successful tasks, 12 total.                                                                                                       |
| Frontend test gate                | Failed in `@eventorch/ui`, existing `gantt-scale.test.ts` weekend assertion; UI result: 1 failed, 23 passed. Turbo stopped the gate. |
| Frontend build                    | 3 successful tasks, 3 total, using documented CI placeholders.                                                                       |
| Whitespace                        | `git diff --check` passed.                                                                                                           |

Long checks were interrupted by a chat instruction update before their final
results could be collected. They were restarted with persistent logs under
`/tmp/eventorch-ai-sdlc-checks-20261205/`; uncollected results are not claimed.

Direct synthetic adapter payloads allowed template paths and safe Git reads,
and denied credential paths, patch rename to a sensitive target, a protected
push string and malformed patch input. Additional payloads for direct and quoted-substitution `strings`,
`source` and `cat` targeting the local application credential filename returned
exit 2. No corresponding read/push/merge/deploy command was executed. These
observations prove adapter responses, not Codex host interception.

Both provider prerequisite paths ran without paid model execution. Claude
reported unavailable runtime and exited nonzero. Codex reported NOT VERIFIED
for unproven allowed-tool/turn/dollar mappings and exited nonzero. Neither is
a successful provider evaluation.

## Independent reviews

- Fresh verifier: initially found missing frontend dependencies in eval clones
  and a product-specific template example. Both were fixed. Recheck verdict:
  **Pass for reviewed repository implementation; no Important findings**.
- Security reviewer: identified a missing reader vocabulary in the local
  credential-file shell exclusion. The adapter now mirrors upstream readers
  and handles input redirection. Final recheck verdict: **No blocking findings**. Quoted command-substitution handling was also corrected and rechecked.

Neither review is a human gate acceptance or a release approval.

## Acceptance evidence and gaps

| Criterion | Evidence or remaining gap                                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1       | Procedures exist with valid router links; this repository skill now appears in the supplied Codex skill inventory. New-session behavior in both hosts remains unverified.                                   |
| AC2       | Intent, specification and plan record the actual owner's successive acceptances. Missing-acceptance behavior is a documented procedure; no new behavioral eval was authorized.                              |
| AC3–AC4   | Direct adapter denials observed. Native trust and host interception remain unverified. Coverage and host fail-open limits are disclosed.                                                                    |
| AC5       | Pinned review caller, events and template configured. No authorized live PR exercise performed.                                                                                                             |
| AC6       | Format, lint, types, build and 26 script checks passed. Backend/frontend test gates failed in untouched application/test source. Provider evaluations remain incomplete for their documented prerequisites. |
| AC7       | Live branches report `protected: false`; rulesets endpoint returns 403. Exact review check context remains unobserved; intended ruleset files remain unchanged.                                             |
| AC8       | Existing maintenance/scanning/release workflows retained. Startup-failure run 47361736506 has zero jobs and zero check runs; cause unresolved. No successful operational execution claimed.                 |
| AC9       | Verifier passed; security reviewer reports no blocking findings. Human attestations remain unchecked.                                                                                                       |
| AC10      | Scoped diff reviewed; no application source, migrations or lockfiles changed. Build-generated next-env files restored to their previously clean state. Original stash preserved.                            |

## Not verified and owner prerequisites

- Native Codex hook review/trust and new-session interception. Use the normal
  hook review interface; no trust bypass or trust-database edit was used.
- Claude runtime/plugin execution and safe bounded Codex provider evaluation.
- GitHub account capability and remote activation. No upgrade, repository
  visibility change, settings write, workflow dispatch, push or PR occurred.
- Live review fallback, remote required contexts and successful security scans.
- New regression cases are recorded in `docs/testing/awaiting-tests.md` for
  explicit owner selection. No missing evidence is treated as success.

No product screen changed, so product browser screenshots and mobile journey
checks are not applicable. This report is not a production release decision.

## Final repository gate status

The full check failures are in application/test files outside this setup's
changed paths. No source or test was edited to make them pass. Backend failure
types include assertions and null-pointer failures; no broad root cause is
asserted. The frontend failure is `axisTicks > marks weekends` in
`client/packages/ui/src/components/gantt/__tests__/gantt-scale.test.ts`.
Its failing gate does not establish results for work Turbo cancelled.
Required test gates are not green, so this is not a release-ready repository.

Scoped setup changes are committed locally after the required checks were
run, with these failures explicitly retained as evidence. No remote action
or deployment is part of that commit.
