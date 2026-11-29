# Awaiting tests

Tests a change needs but that nobody has written yet. This is the
awaiting-tests log described in `docs/rules/standard.md` (rule 4): add an
entry instead of writing a new test, and write it only when the repository
owner picks the entry. Remove an entry when its test lands.

## Tests owed

| Area                                 | Behaviour to cover                                          | Why it matters                      |
| ------------------------------------ | ----------------------------------------------------------- | ----------------------------------- |
| `CompleteStageService`               | Coordination is blocked without an approved baseline        | New gate from 4dbb6a23 has no test  |
| `CoordinationControlHandoverService` | A retry without a baseline throws                           | New guard from 4dbb6a23 has no test |

## History

On 2026-11-29 three frontend test files that failed on `main`
(`messages-model`, `stakeholder-overview`, `open-items-panel`) were deleted on
`dev` at the owner's request. Merging `dev` into `vendor-portal` kept
`vendor-portal`'s rewritten copies of all three under
`client/apps/eventorch-app/src/features/`, so that coverage was not lost.
