# Coordination Slice 2 — Award → Delivery → Acceptance (design spec)

**Parent plan:** `docs/product/coordination-service-lifecycle-redesign.md` (Slice 2).
**Depends on:** Slice 1 (Service Workspace) — built, green, awaiting review.
**Lifecycle stage:** Coordination (5C). No Control/Culmination/Closeout work.
**Date:** 2026-08-07. **Branch (proposed):** continues on
`feature/coordination-service-workspace` or a fresh
`feature/coordination-delivery-acceptance` — owner's call at build time.

---

## 1. Goal

Close the journey's dead-end at award. Today a vendor engagement can reach
`CONTRACTED` and then nothing drives it to done, and a package's deliverables
can only be *jumped straight to accepted* by hand. Slice 2 makes a provider's
work **submittable, acceptable, and — by default — self-closing**: a deliverable
that is submitted and left untouched **auto-accepts after a tunable window**, and
that acceptance **cascades to advance the engagement automatically** while the
**accountable package sign-off stays an explicit, guided human action**.

"Done" becomes quantified per **timing profile** (pre-event / event-day /
post-event), because when a deliverable is *due* — and how long it may sit before
it is deemed accepted — depends on where it lands on the event's timeline.

### What already exists (do NOT rebuild)

Verified in code on 2026-08-07:

- **Engagement lifecycle is complete.** `PackageDeliveryService.transitionEngagement`
  already enforces the linear, one-step, guarded chain
  `NEED_IDENTIFIED → … → CONTRACTED → IN_DELIVERY → DELIVERED → ACCEPTED → CLOSED`
  (+ `CANCELLED`), stamping `acceptedAt` / `closedAt`. Endpoint:
  `PATCH …/service-engagements/{id}/status`.
- **Package acceptance already couples to deliverables.**
  `DeliveryPackageCommandService.transition(→ACCEPTED)` runs
  `ensureDeliverablesAccepted` (every deliverable `ACCEPTED` or `WAIVED`);
  `READY`/`ACTIVE` run `validateReady`. **`READY` is already meaningful
  server-side.**
- **`PackageDeliverableStatus`** already has every state we need:
  `DEFINED, IN_PROGRESS, SUBMITTED, CHANGES_REQUIRED, ACCEPTED, WAIVED`.
- **A `@Scheduled` job precedent exists:** `PlanningIssueDeadlineNotificationJob`
  (tenancy-aware deadline sweep) — the template for the deemed-acceptance job.
- **`PackageScheduleWindow`** enum already exists: `PRE_EVENT, EVENT_DAY,
  POST_EVENT` (currently only on `DeliveryPackage`).
- **Frontend wrappers exist** in `corporate-event-plan.service.ts`
  (`transitionEngagement`, `createDeliverable`, `acceptDeliverable`, …) with
  hooks in `use-corporate-plan.ts`.

### What is actually missing (the real Slice 2)

1. A deliverable **submit / request-changes / waive** lifecycle and a
   `submittedAt` timestamp (today only create + jump-to-accept exist).
2. **Deemed-acceptance** — does not exist at all.
3. **Event-aware per-deliverable timing profiles** and "quantified done."
4. **Cascade** — nothing derives engagement/package advancement from deliverable
   state.
5. **Wiring the Slice-1 workspace to drive all of the above** (its rail and
   deliverables panel are deliberately read-only today).

---

## 2. Locked product decisions (from brainstorming)

| # | Decision | Choice |
|---|----------|--------|
| 1 | Scope emphasis | **Automation-first** — deemed-acceptance + timing profiles are the headline; the manual deliverable controls are the thin enabling layer the clock needs. |
| 2 | Timing model | **Event-aware deadline + window** — the profile derives both the deadline and the deemed-acceptance window from the event date. |
| 3 | Timing home | **Per-deliverable** (`PRE_EVENT / EVENT_DAY / POST_EVENT`). **"Hybrid" is derived** — a *service* reads as hybrid when its deliverables span more than one window. Nothing stores "hybrid". |
| 4 | Deemed rules | **Default-on, per-deliverable tunable, with an explicit-sign-off escape hatch.** |
| 5 | Cascade | **Auto-advance the engagement** to `ACCEPTED`; **the package sign-off stays a guided human action.** |

---

## 3. Domain model changes

Exactly **one entity grows** — `PackageDeliverable`. **No new engagement or
package states.** One new enum. One new Flyway migration.

### 3.1 `PackageDeliverable` (new fields)

| Field | Java type / column | Default | Meaning |
|-------|--------------------|---------|---------|
| `timingProfile` | `PackageScheduleWindow` / `timing_profile` (enum string, len 20, NOT NULL) | `PRE_EVENT` | where this output sits on the event timeline |
| `submittedAt` | `Instant?` / `submitted_at` | `null` | set when the deliverable enters `SUBMITTED`; starts the deemed clock |
| `deemedAcceptanceEnabled` | `boolean` / `deemed_acceptance_enabled` (NOT NULL) | `true` | escape hatch — `false` requires an explicit human accept |
| `deemedAcceptanceDays` | `int` / `deemed_acceptance_days` (NOT NULL) | `5` | tunable N |
| `acceptanceMethod` | `DeliverableAcceptanceMethod?` / `acceptance_method` (enum string, len 20) | `null` | audit: how it was accepted, once accepted |

Existing `acceptedBy` / `acceptedAt` are reused; on a **deemed** accept,
`acceptedBy` stays `null` and `acceptanceMethod = DEEMED`.

### 3.2 New enum `DeliverableAcceptanceMethod`

```
EXPLICIT   // a human accepted it
DEEMED     // the sweep accepted it after its window elapsed
```

`WAIVED` remains a *status*, not an acceptance method (it is not acceptance).

### 3.3 Migration `V134__deliverable_timing_and_deemed_acceptance.sql`

- `ALTER TABLE package_deliverables ADD COLUMN` for the five fields above, with
  the defaults so **existing rows backfill safely** (`timing_profile` →
  `PRE_EVENT`, `deemed_acceptance_enabled` → `true`, `deemed_acceptance_days` →
  `5`, the two nullable columns → `null`).
- New migration only — **no applied migration is edited** (latest is `V133`).

---

## 4. Deliverable lifecycle (backend)

Give `PackageDeliverable` a real, guarded state machine in
`PackageDeliveryService` (today only `createDeliverable` + `acceptDeliverable`
exist):

```
DEFINED ──► IN_PROGRESS ──► SUBMITTED ──► ACCEPTED
                               ▲  │
                               │  ▼
                        CHANGES_REQUIRED
   (any non-terminal) ─────────────────► WAIVED
```

Allowed transitions (rejects skips/reversals, mirroring the engagement guard):

| From | To |
|------|----|
| `DEFINED` | `IN_PROGRESS`, `SUBMITTED` |
| `IN_PROGRESS` | `SUBMITTED` |
| `SUBMITTED` | `ACCEPTED`, `CHANGES_REQUIRED` |
| `CHANGES_REQUIRED` | `SUBMITTED` |
| any non-terminal (`DEFINED/IN_PROGRESS/SUBMITTED/CHANGES_REQUIRED`) | `WAIVED` |
| terminal (`ACCEPTED`, `WAIVED`) | — |

**Side effects:**
- `→ SUBMITTED` stamps `submittedAt = now` (and re-stamps on re-submit after
  changes, restarting the clock).
- `→ ACCEPTED` (explicit) sets `acceptedBy = currentUser`, `acceptedAt = now`,
  `acceptanceMethod = EXPLICIT`.
- `→ CHANGES_REQUIRED` clears `submittedAt` (the clock stops).
- `→ WAIVED` records who/why in the activity trail; counts as "done" for
  cascade and for `ensureDeliverablesAccepted`.

**This slice:** the planner hand-records the vendor's submission (`submit`).
Vendor *self*-submit via the portal is Slice 5.

### 4.1 Endpoints (`PackageDeliveryController`)

Match the existing discrete-verb `/accept` convention rather than a generic
`/status`:

| Method + path | Application call | Permission |
|---------------|------------------|------------|
| `POST …/deliverables/{id}/submit` | `submitDeliverable` | `MANAGE_ASSIGNED_DELIVERY` |
| `POST …/deliverables/{id}/request-changes` | `requestDeliverableChanges` | `ACCEPT_PACKAGE_OUTPUT` |
| `POST …/deliverables/{id}/waive` | `waiveDeliverable` (reason required) | `ACCEPT_PACKAGE_OUTPUT` |
| `POST …/deliverables/{id}/accept` | *(exists)* now sets `acceptanceMethod = EXPLICIT` | `ACCEPT_PACKAGE_OUTPUT` |
| `POST …/deliverables` | *(exists)* now accepts timing + deemed fields | `MANAGE_ASSIGNED_DELIVERY` |

`request-changes` and `waive` sit under the accepting authority
(`ACCEPT_PACKAGE_OUTPUT`) because they are acceptance decisions; `submit` is
delivery work (`MANAGE_ASSIGNED_DELIVERY`).

### 4.2 Create/edit deliverable — new inputs

`CreateDeliverableCommand` (and a matching update path, if we add editing this
slice) gains `timingProfile`, `deemedAcceptanceEnabled`, `deemedAcceptanceDays`.
Validation: `deemedAcceptanceDays >= 1`; `timingProfile` non-null (default
`PRE_EVENT` if omitted).

---

## 5. Deemed-acceptance (the headline)

### 5.1 Window math — a pure subsystem component

`DeemedAcceptanceEvaluator` (in `application/extraction/`, per the
subsystem-component contract): **stateless `@Component`, no repository access**,
takes a **preloaded** deliverable + its event and returns the deemed deadline
(and whether it is due now).

For a deliverable in `SUBMITTED`, `deemedAcceptanceEnabled = true`, submitted at
`S`, with event start `E`:

| `timingProfile` | Deemed deadline |
|-----------------|-----------------|
| `PRE_EVENT` | `min(S + N days, E)` — **capped at event start** so pre-event work never silently auto-accepts *after* the event has already relied on it. If `S ≥ E` (submitted late) or `E` is unknown, fall back to `S + N days`. |
| `EVENT_DAY` | `S + 24h` (~immediate). |
| `POST_EVENT` | `S + N days` (full window; the event has passed, no cap). |

A deliverable is **due** when `now ≥ deadline`. `deemedAcceptanceEnabled = false`
→ never due (explicit sign-off required).

### 5.2 The sweep — scheduled, persisted (not lazy)

**Chosen mechanism: a scheduled sweep that persists the flip.** Rejected
alternative: lazy "compute deemed state on read" — it can never *fire the
cascade*, never leave an audit record, and never warn the planner, and it
complicates every read path. The sweep is the only mechanism that makes
decisions 4 and 5 real.

- A **daily** application job (`DeemedAcceptanceJob`) mirrors
  `PlanningIssueDeadlineNotificationJob`'s tenancy handling: it runs outside a
  request, so it iterates across orgs/events rather than relying on
  `TenantContext`.
- It loads candidate deliverables (`status = SUBMITTED`,
  `deemed_acceptance_enabled = true`) joined to their event (for `E`), asks the
  evaluator which are due, and for each due one:
  - sets `status = ACCEPTED`, `acceptanceMethod = DEEMED`, `acceptedBy = null`,
    `acceptedAt = now`;
  - writes a `PACKAGE_DELIVERABLE_DEEMED_ACCEPTED` activity (system actor);
  - triggers the **cascade** (§6) in system context.
- **Idempotent:** a deliverable already `ACCEPTED`/`WAIVED` is never revisited.

### 5.3 Safety heads-up *(flagged trimmable)*

A deliverable within **48h** of its deemed deadline emits a "will auto-accept
soon" notification (reusing the deadline-notification path) so the planner can
intervene — accept explicitly, request changes, or disable deemed-acceptance.
**This is the one piece the owner may cut to keep the slice lean;** the core
loop works without it.

### 5.4 Config surface

Per-deliverable `deemedAcceptanceEnabled` + `deemedAcceptanceDays` are set at
create time and (if edit is in scope) adjustable while the deliverable is
non-terminal. There is **no** event- or org-level global setting this slice —
the per-deliverable field with a `5`-day default is the whole config story.

---

## 6. Cascade (auto engagement, guided package)

A dedicated orchestration service (a new `AdvanceDeliveryLifecycleService`, or a
package-private method on `PackageDeliveryService` — implementer's call) runs
after **any** deliverable reaches `ACCEPTED`/`WAIVED`, whether via explicit
accept, waive, or the deemed sweep. It accepts an **optional actor** so the same
code serves a signed-in request and the system sweep, attributing activity
accordingly.

1. **Engagement (auto).** If the deliverable is linked to an engagement, and that
   engagement is `CONTRACTED` or beyond *and not terminal*, and **all** of its
   active deliverables are `ACCEPTED`/`WAIVED`, advance the engagement **stepwise
   to `ACCEPTED`** through the existing guarded transitions
   (`CONTRACTED→IN_DELIVERY→DELIVERED→ACCEPTED` as needed), stamping `acceptedAt`.
   - An engagement with **no** deliverables does **not** cascade (nothing to
     complete).
   - Reuses the existing transition guards; does not invent new engagement states.
2. **Package (guided, never silent).** When **all** active engagements on the
   package are `ACCEPTED` **and** all package deliverables are `ACCEPTED`/`WAIVED`,
   expose a **derived `readyToAccept` flag** on the coordination workspace
   response. The package is **not** auto-advanced — the workspace surfaces a
   guided "Accept package" action a human confirms (guided-lifecycle law).

**System-context note:** the sweep has no signed-in user; cascade activity is
attributed to a system actor and `acceptedBy` stays `null`.

---

## 7. Backend layering (which classes)

| Layer | Change |
|-------|--------|
| `domain/coordination/PackageDeliverable` | +5 fields (§3.1) |
| `domain/enums/DeliverableAcceptanceMethod` | new enum |
| `application/PackageDeliveryService` | `submitDeliverable`, `requestDeliverableChanges`, `waiveDeliverable`; `acceptDeliverable` stamps `EXPLICIT`; `createDeliverable` reads timing/deemed inputs; a `validateDeliverableTransition` guard |
| `application/AdvanceDeliveryLifecycleService` *(or method)* | the cascade (§6), actor-parameterised |
| `application/extraction/DeemedAcceptanceEvaluator` | pure window math (§5.1) — no repo access |
| `application/DeemedAcceptanceJob` | `@Scheduled` daily sweep (§5.2) |
| `application/port/CoordinationCommercialPort` | +finder(s): candidate submitted+enabled deliverables (tenancy-agnostic, joined to event); nothing in `domain` imports infra |
| `interfaces/PackageDeliveryController` | +3 endpoints (§4.1) |
| `interfaces/dto/CoordinationCommercialRequests` / `…MutationResponse` | request/response records for the new verbs + new create fields |
| `interfaces/dto/CoordinationCommercialWorkspaceResponse` + `CoordinationCommercialQueryService` | deliverable view gains `timingProfile`, `submittedAt`, `deemedAcceptanceEnabled`, `deemedAcceptanceDays`, `acceptanceMethod`, computed **deemed deadline / countdown**; package/engagement view gains derived **`readyToAccept`** |

Controllers stay thin (parse → one service call → DTO). All new compute
(`DeemedAcceptanceEvaluator`) obeys the subsystem contract (stateless, preloaded
aggregates, no repository injection). `@TransactionalEventListener` is **not**
used for the cascade — it is called inline by the accepting service/job, which
avoids the `REQUIRES_NEW` foot-gun and keeps the flow legible.

---

## 8. Frontend (surfacing layer)

All through existing `HttpAdapter` wrappers; `MainButton`, `cn()`,
`@eventorch/ui` primitives, token utilities only.

- **`corporate-event-plan.service.ts`** — add `submitDeliverable`,
  `requestDeliverableChanges`, `waiveDeliverable`; extend `createDeliverable`
  payload with timing + deemed fields.
- **`use-corporate-plan.ts`** — matching mutation hooks with cache invalidation
  of the coordination workspace query.
- **`types/coordination-commercial.ts`** — extend `PackageDeliverable` (timing,
  submittedAt, deemed fields, acceptanceMethod, computed deadline/countdown) and
  the package/engagement view (`readyToAccept`).
- **`service-deliverables-panel.tsx`** — becomes **actionable**: per-deliverable
  **Submit / Accept / Request changes / Waive** (each permission-gated), plus the
  timing profile, a **deemed countdown** ("Auto-accepts in 3 days" /
  "Requires explicit sign-off"), and an acceptance-method marker on accepted
  rows. **Fix the existing `REJECTED` → `CHANGES_REQUIRED` label/tone mismatch**
  in this file.
- **Deliverable create/edit** (`delivery-package-workspace-dialog.tsx` where
  deliverables are authored) — add timing-profile select, deemed toggle + N,
  due date.
- **`service-lifecycle-rail.tsx` / `service-workspace-view.tsx`** — reflect the
  auto-cascaded engagement state; show the planner's remaining action
  ("Mark in delivery"); when `readyToAccept`, present the guided package accept.
- **`accept-package-flow.tsx`** — a new **guided modal journey** modelled on
  `share-for-review-flow.tsx`: the trigger names the outcome ("Accept package &
  its outcomes"), a confirm step names exactly which engagements/deliverables are
  affected, and the terminal state is a **success modal** the user dismisses.
  Steps modelled as one `Step` union. Calls the existing package-transition
  (`→ ACCEPTED`) endpoint — no new backend for package accept.
- **`planner-language.ts`** — canonical labels for timing profiles, acceptance
  method, and the deemed states.

---

## 9. Testing & verification

**This overrides the writing-plans TDD default** (per `CLAUDE.md` Development
Workflow step 4 and the redesign doc's global constraints):

- **Implement first; write no new tests.** Log each candidate test to
  `.ai/state/awaiting-tests.md` (file/behaviour/why) and wait for the owner to
  pick which to write.
- **Existing suites must stay green.** Baseline is 82/85 app tests — three
  pre-existing, unrelated failures (two Concept nav/breadcrumb + one planning
  `ResolutionEngine`); do not weaken or count them.
- **Gates before any commit:** backend `./gradlew check`; frontend
  `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
- **Chrome-verify** the workspace on a real event (deliverable submit → accept,
  request-changes → resubmit, waive, the deemed countdown display, the guided
  package accept, dark/light, mobile, read-only permission path).
- **`V134` is a new migration** — verify it applies cleanly against the dev DB;
  never edit an applied migration.
- Nothing is pushed and no PR is opened without explicit per-turn owner approval;
  owner is sole author (no co-author/generated-by trailers).

---

## 10. Out of scope (deliberately)

- Vendor **self-submit** / proposal / proof-of-delivery portal (Slice 5).
- **Money loop** — awarded quote → package cost/commitment (Slice 6).
- **Dependency picker** and read-only graph (Slice 3).
- **Ownership hand-off** and the `READY` "Mark package ready" UI (Slice 4) —
  `READY` stays meaningful server-side; only its affordance is deferred.
- Any event- or org-level deemed-acceptance default setting (per-deliverable
  only, this slice).

---

## 11. Deferred / owner-vetoable calls (defaults taken)

Approved "as-is"; each is isolated so it can still be trimmed at build time:

1. **§5.3 48h heads-up notification** — included as recommended; the core loop
   works without it. Cut it to keep the slice lean.
2. **§6 engagement auto-advance target** — advances all the way to `ACCEPTED`
   (the option chosen in brainstorming). Could instead stop at `DELIVERED` and
   leave engagement `ACCEPTED` to a human, if the owner later prefers.
3. **§1 `READY` UI deferral to Slice 4** — recorded here so the cross-cutting
   "Mark package ready (#5)" item is not lost.

---

## 12. Self-review

- **Placeholders:** none — every new field, endpoint, permission, and touched
  class is named; the one genuinely open item (§11.1 heads-up) is explicitly
  marked optional, not left vague.
- **Internal consistency:** the domain model (§3), lifecycle (§4), deemed math
  (§5), and cascade (§6) all reference the same states and the same
  `PackageScheduleWindow` / `PackageDeliverableStatus` enums; the frontend (§8)
  consumes exactly the fields §3/§7 add.
- **Scope:** one entity change, one enum, one migration, three endpoints, one
  job, one evaluator, one cascade, and a bounded frontend surface — a single
  implementation plan's worth of work, not a decomposition candidate.
- **Ambiguity checks resolved explicitly:** pre-event cap when the event has no
  start date or a late submission (§5.1 fallback); engagements with no
  deliverables (§6.1 no-cascade); system vs user actor for the sweep (§6 note);
  `WAIVED` counts as done but is not an acceptance method (§3.2).
