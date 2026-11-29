# Awaiting tests

Tests a change needs but that nobody has written yet. This is the
awaiting-tests log described in `docs/rules/standard.md` (rule 4): add an
entry instead of writing a new test, and write it only when the repository
owner picks the entry. Remove an entry when its test lands.

## Coverage removed on 2026-11-29

On 2026-11-29 the repository owner asked for the frontend test files that
failed on `main` to be deleted, so CI's `verify` check can pass while the
HealthAlyst lifecycle is adopted. Deleting whole files also removed tests
that were passing. Every behaviour they covered is listed here so it can be
rebuilt through the lifecycle, each with a decision to make first.

### `client/apps/eventorch-app/src/modules/events/_views/collaboration/__tests__/messages-model.test.ts`

**Decision first:** is the package message "lane" and escalation design still
wanted? The test described functions that were never built
(`buildPackageConversations`, `laneThread`, `resolveMessageRecipients` and
eight more). If yes, it needs an intent and spec. If no, rewrite the
conversation tests against `buildThreadConversations` and
`filterThreadConversations` in `messages-model.ts`.

| Behaviour                                                              | Was passing |
| ---------------------------------------------------------------------- | ----------- |
| Uses clock time for today and a date for older activity                | Yes         |
| Flags blocked, review and at-risk packages from real package state     | Yes         |
| Sorts conversations by latest activity; empty threads stay selectable  | No          |
| Searches package, participant and message text together                | No          |
| Orders a thread oldest-first and summarises participants               | No          |
| Keeps only a still-available conversation selected                     | No          |
| Notifies reachable planning-team members without manual selection      | No          |
| Keeps each escalation lane to its flagged requests and replies         | No          |
| Routes lane requests to the lane target, otherwise the team            | No          |
| Gates package chat on package-team membership, not event role          | No          |

### `client/apps/eventorch-app/src/modules/events/_views/navigation/__tests__/stakeholder-overview.test.tsx`

**Decision first:** the component never matched this test. Its own comment
says the client keeps an organisation icon, but it renders an avatar with a
hard-coded placeholder image (`https://github.com/shadcn.png`) for every
stakeholder. The fix belongs in the code; choose the copy for a missing
person ("unassigned — assign…" or "unassigned, assign…").

| Behaviour                                                                 | Was passing |
| ------------------------------------------------------------------------- | ----------- |
| People render as avatar fallbacks; the client gets an organisation icon   | No          |
| Missing people get a neutral placeholder and warning-coloured copy        | No          |

### `client/apps/eventorch-app/src/modules/events/_views/planning/__tests__/open-items-panel.test.tsx`

**Decision first:** was the weighted-readiness percentage removed on purpose
(commit d49b0a38, 2026-08-05)? If not, restore it in the code. The other nine
behaviours were passing and only need re-adding.

| Behaviour                                                                 | Was passing |
| ------------------------------------------------------------------------- | ----------- |
| Renders each open item with its label                                     | Yes         |
| Resolves an issue with the typed answer                                   | Yes         |
| Renders and submits a boolean answer as a boolean value                   | Yes         |
| Renders an empty-workstream gap with an Add service action                | Yes         |
| Shows an empty state when there are no items                              | Yes         |
| Coerces numeric values by value type                                      | Yes         |
| Keeps SELECT rendering decoupled from numeric coercion                    | Yes         |
| Shows inline constraint errors and does not resolve                       | Yes         |
| Renders an unknown control as a labelled fallback                         | Yes         |
| Filters persisted resolved items and calculates weighted readiness        | No          |

## Needed by recent changes

| Area                                   | Behaviour to cover                                                                                       | Why it matters                                   |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `PasswordResetService`                 | Single-use redemption under concurrent confirms; throttle under concurrent requests; expiry; revocation  | Security guarantees verified only by hand so far |
| `PasswordResetController`              | Same response for known and unknown emails; 400 for bad tokens and over-72-byte passwords               | Account enumeration and error mapping            |
| `CompleteStageService`                 | Coordination is blocked without an approved baseline                                                     | New gate from 4dbb6a23 has no test               |
| `CoordinationControlHandoverService`   | A retry without a baseline throws                                                                        | New guard from 4dbb6a23 has no test              |
| Forgot and reset password views        | Sent state, missing token, rejected token, mismatch, success                                             | User journey verified only by hand so far        |
