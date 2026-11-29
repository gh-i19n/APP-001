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

## Coverage removed on 2026-11-29

### `client/apps/eventorch-app/src/features/collaboration/tests/messages-model.test.ts`

Deleted at the owner's request because its 14 type errors blocked the
pre-push hook. It imported eleven functions that were never built
(`buildPackageConversations`, `filterPackageConversations`,
`isPackageLeadRequest`, `laneThread`, `messageLaneOf`,
`notifiablePackageMemberIds`, `participantSummary`,
`resolveMessageRecipients`, `stripLaneFlag`, `stripPackageLeadFlag`,
`teamMembershipRole`).

**Decision first:** is the package message "lane" and escalation design still
wanted? If yes, it needs an intent and spec. If no, rewrite the conversation
tests against `buildThreadConversations` and `filterThreadConversations` in
`features/collaboration/utilities/messages-model.ts`.

| Behaviour                                                              | Was passing |
| ---------------------------------------------------------------------- | ----------- |
| Uses clock time for today and a date for older activity                | No          |
| Sorts conversations by latest activity; empty threads stay selectable  | No          |
| Searches package, participant and message text together                | No          |
| Orders a thread oldest-first and summarises participants               | No          |
| Keeps only a still-available conversation selected                     | No          |
| Notifies reachable planning-team members without manual selection      | No          |
| Flags blocked, review and at-risk packages from real package state     | Yes         |
| Keeps each escalation lane to its flagged requests and replies         | No          |
| Routes lane requests to the lane target, otherwise the team            | No          |
| Gates package chat on package-team membership, not event role          | No          |

## History

On 2026-11-29 three frontend test files that failed on `main`
(`messages-model`, `stakeholder-overview`, `open-items-panel`) were deleted on
`dev` at the owner's request. Merging `dev` into `vendor-portal` kept
`vendor-portal`'s rewritten copies of all three under
`client/apps/eventorch-app/src/features/`, so that coverage was not lost.
