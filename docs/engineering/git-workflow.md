# Git Workflow Recommendations

Eventorch's actual commit history doesn't yet reflect the quality of the underlying engineering — recent commit messages on `main` (e.g. "fix: redisign the entire dashbaord for best user experience, removed the papaer background," repeated three times, and "fix: several fixes, but the most important is the budget system impl and corrections") bundle unrelated changes under vague, typo-laden messages. This is a real, fixable gap: the code demonstrates senior-level judgment; the commit history doesn't yet advertise it. A clean git history is free, durable portfolio evidence — every commit is something a reviewer or interviewer can open independently.

This document proposes a going-forward convention, illustrated against the real uncommitted work currently on the `re-design` branch (the cross-event portfolio collaboration feature — see [`workflows/portfolio-collaboration.md`](./workflows/portfolio-collaboration.md)) as a worked example, since it's a genuinely good, self-contained unit of work already sitting in the working tree.

## Branch naming

Use `type/short-description`, matching the type prefixes already used informally in commit messages (`fix:`, `feat:`) but making them a branch-level convention too:

```
feature/org-wide-work-portfolio
feature/multi-recipient-approval
fix/concept-review-cascade-delete
refactor/split-corporate-event-plan-controller
docs/engineering-case-study
```

Avoid branch names that describe the *file* touched ("update-event-list") in favor of names that describe the *capability* delivered — a branch name should survive being read six months later with no other context.

## Commit structure

**One logical change per commit.** The current uncommitted diff (portfolio collaboration) actually decomposes cleanly into a real example of well-scoped commits, if it were split:

```
feat(planning): add org-wide WorkItem and PlanningIssue port queries

Add findByOrganizationIdAndAssignedToOrderByDueDateAscCreatedAtDesc and
findByOrganizationIdAndContextTypeAndReportedBy to WorkItemPort, and
findOpenIssuesForOrganization to PlanningIssuePort. PlanningIssue has no
organizationId column, so the repository implementation joins through
Event by organizationId.
```

```
feat(planning): add PortfolioWorkService for cross-event aggregation

Kept as a standalone service rather than folded into EventService or
EventCollaborationService, since EventService already depends on
EventCollaborationService for lifecycle side effects — merging portfolio
orchestration into either risks a circular dependency.
```

```
feat(planning): expose org-wide collaboration via OrgCollaborationController

GET /api/v1/organization/collaboration/{my-work,my-issues,unassigned-issues},
gated by @organizationPerms.isMember() since results are already
org-scoped by construction.
```

```
feat(events): add needs-attention and open-items portfolio widgets

Replaces the placeholder attention-placeholder.tsx (quarantined to
depricated/). Folds four signal sources (stage-gate readiness, blocked
services, unresolved org-wide conflicts, date risk within 14 days) into
one prioritized row per event.
```

Each commit here is independently reviewable, independently revertable, and the message explains *why*, not just *what* — the diff already shows what changed. Compare this to a single "fix: several fixes, but the most important is..." commit, which forces a reviewer (or future-you) to reverse-engineer intent from a diff with no seams.

**Commit message format**: `type(scope): short imperative summary`, blank line, body explaining the reasoning (not the mechanics — the diff shows those). Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`. Scope is the bounded context or module touched (`planning`, `identity`, `events`, `ui`).

## Pull request descriptions

Every PR should answer, in order: what problem this solves, why now, what the approach was (and what alternatives were considered, if any were), and what's explicitly out of scope. Using the portfolio-collaboration work as the worked example:

---

**Branch**: `feature/org-wide-work-portfolio`

**Title**: Add cross-event portfolio collaboration ("My Work" / "Needs Attention")

**Problem**
A planner running multiple events at once has no single view of what needs their attention — overdue work items, unclaimed conflicts, events approaching their date without being ready — without opening each event individually.

**Context**
The per-event collaboration model (`WorkItem`, `PlanningIssue`, activity feed) was built in an earlier slice and has proven solid, but every query and permission check in it assumes a single event. This extends that model to organization scope rather than replacing it.

**Solution**
A new `PortfolioWorkService` composes `EventCollaborationService`'s org-wide queries with `EventService`'s event lookups to enrich each cross-event item with its event's name/slug/status. Kept as a separate service specifically to avoid a circular dependency between `EventService` and `EventCollaborationService`. A new `OrgCollaborationController` exposes three read endpoints under `/api/v1/organization/collaboration`, gated by org membership rather than per-event ACLs (results are already org-scoped by construction). `PlanningIssue` has no `organizationId` column, so the org-wide issue query joins through `Event` — documented inline as a deliberate tradeoff against a schema change.

**Technical approach**
- Backend: `PortfolioWorkService`, `OrgCollaborationController`, two new `WorkItemPort` methods, one new `PlanningIssuePort` method, two new response DTOs.
- Frontend: `needs-attention-widget.tsx` and `open-items-widget.tsx` replace the earlier `attention-placeholder.tsx` (quarantined to `depricated/`), consuming `useMyWorkAcrossOrg`/`useMyIssuesAcrossOrg`/`useUnassignedIssuesAcrossOrg`.

**Testing**
- [ ] Unit tests for `PortfolioWorkService`'s enrichment/merge logic
- [ ] Unit test for the `PlanningIssuePort` org-wide JPQL join
- [ ] Manual verification: multi-event org account, confirm widget rows link to the correct event and signal

**Screenshots**
*(attach before/after of the catalog page with the new widgets)*

**Future improvements**
- Real-time push for portfolio widgets (currently poll-on-navigation via React Query) once Culmination live tooling establishes the SSE pattern for cross-event use.
- Consider denormalizing `organizationId` onto `PlanningIssue` if the JPQL join through `Event` becomes a query-performance concern at scale.

---

This structure — Problem / Context / Solution / Technical approach / Testing / Screenshots / Future improvements — is worth using as a durable template for every non-trivial PR, not just this one.

## Changelog entries

Eventorch doesn't currently maintain a `CHANGELOG.md`. Given the project's existing discipline around `.ai/memory/decisions.md` as an ADR log, the lowest-friction addition is a `CHANGELOG.md` at the repo root following [Keep a Changelog](https://keepachangelog.com) conventions, populated going forward (not retroactively reconstructed from the messy existing history):

```markdown
## [Unreleased]
### Added
- Cross-event portfolio collaboration: org-wide "My Work" and "Needs Attention" views (`OrgCollaborationController`, `PortfolioWorkService`).

### Fixed
- `concept_internal_reviews` foreign key now cascades on event deletion (V109).
```

Each entry should be a one-line, user-facing summary — not a commit-message dump. This becomes genuinely useful evidence in a portfolio context: a changelog with real entries at a real cadence signals sustained, deliberate engineering output better than a commit graph alone.
