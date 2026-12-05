# Awaiting tests

Tests a change needs but that nobody has written yet. This is the
awaiting-tests log described in `docs/rules/standard.md` (rule 4): add an
entry instead of writing a new test, and write it only when the repository
owner picks the entry. Remove an entry when its test lands.

## Tests owed

| Area                                 | Behaviour to cover                                   | Why it matters                      |
| ------------------------------------ | ---------------------------------------------------- | ----------------------------------- |
| `CompleteStageService`               | Coordination is blocked without an approved baseline | New gate from 4dbb6a23 has no test  |
| `CoordinationControlHandoverService` | A retry without a baseline throws                    | New guard from 4dbb6a23 has no test |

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

| Behaviour                                                             | Was passing |
| --------------------------------------------------------------------- | ----------- |
| Uses clock time for today and a date for older activity               | No          |
| Sorts conversations by latest activity; empty threads stay selectable | No          |
| Searches package, participant and message text together               | No          |
| Orders a thread oldest-first and summarises participants              | No          |
| Keeps only a still-available conversation selected                    | No          |
| Notifies reachable planning-team members without manual selection     | No          |
| Flags blocked, review and at-risk packages from real package state    | Yes         |
| Keeps each escalation lane to its flagged requests and replies        | No          |
| Routes lane requests to the lane target, otherwise the team           | No          |
| Gates package chat on package-team membership, not event role         | No          |

## History

On 2026-11-29 three frontend test files that failed on `main`
(`messages-model`, `stakeholder-overview`, `open-items-panel`) were deleted on
`dev` at the owner's request. Merging `dev` into `vendor-portal` kept
`vendor-portal`'s rewritten copies of all three under
`client/apps/eventorch-app/src/features/`, so that coverage was not lost.

## AI SDLC workflow cases awaiting authorization (2026-12-05)

No new tests or task cases were written for this setup. Owner selection is
required before authoring these cases.

| Proposed case | Area                    | Required behavior and reason                                                                                                                    |
| ------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| AI-SDLC-01    | Shared procedures       | Draft/missing acceptance stops progression; valid human acceptance resumes the same record in either tool.                                      |
| AI-SDLC-02    | Codex adapter           | Native shell, MCP paths and patch add/update/delete/rename targets preserve policy decisions.                                                   |
| AI-SDLC-03    | Codex adapter           | Malformed input, missing policy and unreadable context return explicit denial without echoing sensitive input.                                  |
| AI-SDLC-04    | File protection         | Environment templates remain accessible; real credential paths and symlink targets are denied.                                                  |
| AI-SDLC-05    | Git policy              | Protected pushes, plain force, check bypass and merge tools are denied without performing those actions.                                        |
| AI-SDLC-06    | Review gate             | Missing key plus missing attestation fails; valid findings or latest independent approval passes; edits and dismissed reviews refresh the gate. |
| AI-SDLC-07    | Changed format          | Only changed regular supported files are checked; paths with spaces, deleted files, symlinks and excluded files are handled safely.             |
| AI-SDLC-08    | Eval runner             | Disposable clones are cleaned after all outcomes; caller edits and ignored files are preserved; provider errors cannot pass.                    |
| AI-SDLC-09    | Codex eval prerequisite | Unsupported tool/turn/budget semantics yield nonzero NOT VERIFIED rather than broad execution.                                                  |
