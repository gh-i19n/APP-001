# Frontend architecture migration evidence

Date: 2026-10-25

Status: architecture implementation finished; existing check failures and runtime limits remain below. This is not release approval.

## Implementation

- Moved the planner, client portal and supplier portal route trees into `src/app`.
- Assigned planner workflows to explicit feature owners with application runtime composition in `src/infrastructure`.
- Split corporate planning requests and hooks into seven capability owners and moved cache identities into seventeen feature owners.
- Extracted shared brief and Big Idea documents with controlled editor/review interfaces. The client portal no longer imports planner source.
- Separated UI primitives and compositions, consolidated action behaviour, extracted one icon family and adapted eight licensed illustrations to Eventorch theme tokens.
- Added shared environment/API packages and architecture import rules.
- Organised public portal package internals by workflow and extracted the supplier quote-request service, validation and workflow hook.
- Updated package exports, app aliases, workspace scripts, Docker package selection and Vitest path configuration.
- Retained distinct planner sessions, supplier sessions and public token links.

Architecture and package responsibilities: [code organisation](code-organization.md). Rationale: [architecture decision](architecture/decisions/0001-feature-owned-frontend.md).

## Preservation evidence

Read-only comparisons against a source snapshot taken before edits established:

- All 69 existing page route paths remain present.
- All 92 original query identities retain their tuple values, including supplied/default arguments.
- Eight existing session/proxy handlers and the shared authorization predicates retain their implementations after import relocation and formatting.
- 131 corporate planning request methods retain their implementations; the dashboard snapshot loader was extracted separately.
- The pre-existing workspace layout edit, FactPanel implementation and Gantt scale logic remain intact.
- All 23 existing test files retain their assertions; imports and mock module paths were relocated.
- All nineteen files flagged by the formatting check are unchanged from the snapshot.

These are static preservation checks, not proof of authenticated runtime behaviour. Existing backend, Compose and CI changes were preserved.

## Command results

| Check                                                                          | Result                                                                                                            |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm install --offline --frozen-lockfile --ignore-scripts`                    | Passed; workspace manifests and lockfile agree                                                                    |
| `pnpm lint`                                                                    | Passed, 11 workspace tasks                                                                                        |
| `pnpm build`                                                                   | Passed, all three application production builds                                                                   |
| `pnpm typecheck`                                                               | Failed: the same 15 existing planner test-file diagnostics recorded before edits; 11 other workspace tasks passed |
| `pnpm test`                                                                    | Failed in UI tests; the pipeline stops before downstream planner tests                                            |
| `pnpm --filter @eventorch/ui test`                                             | 22 passed, 2 failed                                                                                               |
| Planner tests with localhost public API/WebSocket configuration                | 95 passed, 27 failed                                                                                              |
| `pnpm check-format`                                                            | Failed on 19 unchanged files                                                                                      |
| `git diff --check`                                                             | Passed                                                                                                            |
| Planner Turbo Docker prune against a source context excluding generated output | Passed; all required workspace packages included                                                                  |

The Docker image itself was not built. The successful production build does not clear the standalone TypeScript check, which includes test files.

The fifteen TypeScript diagnostics concern eleven missing exports and three implicit parameters in the existing Messages model tests, plus an incomplete delivery-package fixture (`healthReason`). The two UI failures concern FactPanel height and a Gantt weekend tick expectation; the corresponding implementations are unchanged. Planner test failures include stale Messages helper imports, date/display expectations, navigation/stakeholder expectations, a missing QueryClient test wrapper, blank-service validation expectations and deliverable action expectations. No assertion was weakened or removed to make these checks pass.

## Browser evidence

Used real local production servers on ports 3003, 3004 and 3008, then stopped those servers after inspection.

- Planner sign-in, registration and password-recovery pages rendered at 320px without horizontal overflow.
- A protected planner `/events` request redirected to sign-in.
- Supplier sign-in/recovery rendered at 320px; registration rendered at desktop width. No horizontal overflow was observed on these inspected pages.
- Supplier workspace and request routes showed the signed-out recovery state. Session/request API responses were 401 without a session.
- Planner and supplier unknown routes returned 404 and the illustrated recovery screen at 320px without horizontal overflow.
- The client portal showed a connection-error explanation and retry action when its localhost backend request failed. This does not verify how a running backend classifies an invalid token.
- The planner theme menu switched the document to dark mode.
- Console/network inspection found expected unauthenticated 401 responses, unavailable localhost backend requests and missing favicon requests. No hydration or uncaught JavaScript exception was observed in these inspected journeys.

The local backend was unavailable. Signed-in planning, supplier quote submission, client approvals, realtime updates and permission changes were not exercised against live data. No automated end-to-end suite exists yet. These limits remain separate from the successful production builds and static preservation checks.
