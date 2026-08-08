# Coordination Service-Lifecycle Redesign — Implementation Plan

**Goal:** Make one external service's whole life legible and drivable from one
place — need → estimate → sourcing → award → commitment → delivery → acceptance —
and close the seams where today's journey dead-ends (award→delivery), duplicates
truth (manual cost estimate vs. awarded quote), and overloads a non-technical
planner (drawing dependency graphs).

**Architecture:** Coordination keeps its ADR-020 domain model (`DeliveryPackage`
owns outcome/commercial/accountability; `ServiceEngagement` is the external-work
unit; procurement RFPs source it). The redesign is mostly *re-composition and
guided flows over the existing model*, with targeted backend additions only
where the journey genuinely has no home today (delivery/acceptance, ownership
hand-off, vendor portal). Services becomes an index; a new **Service Workspace**
is the single surface where one service is worked; the dependency graph and
timeline become read-only "big picture" views fed by a guided picker.

**Tech stack:** Next.js (app router), React, `@eventorch/ui` (shadcn-grounded),
TanStack Query via `HttpAdapter`-backed service wrappers; Spring Boot 4 / Java
(Hexagonal/DDD) on the backend.

## Global constraints (apply to every task — from `CLAUDE.md`)

- **Scope:** Concept + Coordination only. Do not build into Control /
  Culmination / Closeout.
- **Buttons:** `MainButton` from `@eventorch/ui/lib/button` only — never the
  primitive `Button` / `<Button>`.
- **Classes:** compose every `className` with `cn()`; token-backed utilities
  only — no arbitrary `px`/`rem`/hex values.
- **Components:** ground in `@eventorch/ui`; props-based single components
  (Style-A), never compound assembly in feature code; extract a shared global
  component before duplicating markup.
- **Data:** service calls go through `HttpAdapter`-backed wrappers — no raw
  `fetch` in views.
- **Comments:** learner-facing comments on every touched function/component.
- **Testing workflow (OVERRIDES the writing-plans TDD default):** implement
  first; do **not** write new tests. Log each candidate test to
  `.ai/state/awaiting-tests.md` and wait for the owner to request specific ones.
  Existing tests must stay green. Verify every task with Chrome DevTools on the
  real NVIDIA event, plus `pnpm lint && pnpm typecheck && pnpm build`.
- **Git:** never push or open a PR without explicit per-turn approval; owner is
  the sole author (no co-author/generated-by trailers). Don't stage the owner's
  unrelated WIP files.
- **Baseline:** app tests are 82/85 — three pre-existing, unrelated failures
  (two Concept nav/breadcrumb + one planning `ResolutionEngine`). Do not weaken
  them; do not count them as regressions.

---

## Slice roadmap

Each slice ships working, testable software on its own. We detail one slice at a
time (owner reviews each result before the next is detailed/built).

| # | Slice | Touches | Depends on | Done when |
|---|-------|---------|-----------|-----------|
| **1** | **Service Workspace** — one page per service showing its whole life; extract the RFP panel to a shared component; Services & Vendors deep-link in | **Frontend only** | — | A planner opens any service and sees/acts on need→estimate→sourcing→award→delivery→acceptance in one place, reusing existing data + mutations |
| **2** | **Award → delivery → acceptance model** — the missing end of the journey: engagement moves Contracted→In delivery→Delivered→Accepted; deliverable acceptance with acceptance-criteria, **deemed-acceptance after N days**, and four **timing profiles** (pre-event / event-day / hybrid / post-event) | Backend + frontend | 1 | A vendor's work can be marked delivered and accepted (or auto-accepted), advancing both the engagement and the package; "done" is quantified per timing profile |
| **3** | **Guided dependencies, read-only graph** — a "Depends on / Blocks" picker per package; the graph + timeline become view-only big-picture | Frontend (reuses existing dependency mutations) | — | A planner sets dependencies from a form; the graph only *shows* them |
| **4** | **Ownership hand-off** — fix the assignment bug; assign → notify → the lead **accepts ownership** in My Work | Frontend + small backend | 1 | Assigning an owner reliably persists and produces an explicit accepted hand-off, not a silent dropdown |
| **5** | **Vendor portal** — tokenized magic-link pages (reusing the client-review token pattern) where a vendor accepts the engagement, submits proposals, and marks deliverables submitted with proof | Backend + frontend | 1, 2 | A planner sends a vendor a link; the vendor self-serves what the planner hand-records today |
| **6** | **Money loop** — an awarded vendor quote auto-becomes the package cost estimate/commitment | Backend + frontend | 1, 2 | The Vendors award and the package budget are the same fact; "Update cost estimate" is only for no-RFP cases |

**Cross-cutting cleanups folded into the slice that owns them:**
- "Mark package ready" (#5 in the review) — resolved in **Slice 2/4**: `READY`
  becomes meaningful (requires the readiness checklist to pass; it is the state
  the plan baseline locks), or is removed. Decision recorded when Slice 2 is
  detailed.
- Delivery-lead assignment bug (#3) — **Slice 4, Task 1** (debug + fix).

---

## Slice 1 — Service Workspace (frontend spine)

**Why first:** it's the highest-relief change, it's frontend-only (re-composes
existing data + existing mutations — zero backend risk), and it is the *spine*
every later slice docks into (acceptance, vendor portal, money loop all render
inside this workspace).

### Design

A new route `…/coordination/services/[serviceId]` renders **one service's whole
story** as a vertical narrative:

1. **Header** — eyebrow `Coordination · Service`, the owning package name
   (links to its Master Plan package via `?packageId=`), the service name as the
   title, the estimate (with the established `$0 → danger "needs estimate"`
   treatment), the current engagement stage as a quiet label, and a back link to
   the Services register.
2. **Lifecycle rail** — a quiet vertical list of the service's life stages, each
   marked done / current / upcoming with a one-line status, and the *current*
   stage surfacing its next action:
   `Defined → Estimated → Sourcing → Awarded → Committed → Delivered → Accepted`.
   (In Slice 1 the Delivered/Accepted steps are **read-only** status derived from
   existing data; Slice 2 makes them actionable.)
3. **Sourcing section** — the existing RFP working panel (status band, shortlist,
   proposal comparison, Recommend/Award, Confirm contract), **extracted from
   `vendors-view.tsx` into a shared component** so both surfaces render the exact
   same thing.
4. **Deliverables section** — this engagement's deliverables (the package's
   deliverables filtered by `serviceEngagementId`), each with its acceptance
   criteria and current status. Read-only accept in Slice 1.

Services register rows and the Vendors worklist both deep-link into this
workspace. Vendors stays as the *cross-service procurement queue*; the Service
Workspace is the *single-service* surface — they share the extracted panel, so
there is one source of truth for the RFP UI.

### Files

- **Create** `client/apps/eventorch-app/src/app/(dashboard)/events/[eventId]/coordination/services/[serviceId]/page.tsx`
  — thin route, mirrors the existing `services/page.tsx` pattern:
  `export default function Page() { return <ServiceWorkspaceView /> }`.
- **Create** `client/apps/eventorch-app/src/modules/events/_views/coordination/service-workspace-view.tsx`
  — the view (header + lifecycle rail + sourcing + deliverables).
- **Create** `client/apps/eventorch-app/src/modules/events/_views/coordination/rfp-builder/rfp-working-panel.tsx`
  — the shared per-service RFP panel extracted from `vendors-view.tsx`.
- **Modify** `client/apps/eventorch-app/src/modules/events/_views/coordination/rfp-builder/vendors-view.tsx`
  — render `<RfpWorkingPanel …/>` instead of the inline working-panel JSX.
- **Modify** `client/apps/eventorch-app/src/modules/events/_views/coordination/services-view.tsx`
  — the row `Source`/`View sourcing` action routes to the Service Workspace
  (`…/coordination/services/${engagementId}`) instead of Vendors.
- **Modify** the `@/modules/events` barrel to export `ServiceWorkspaceView`.

### Shared panel contract (the DRY boundary)

`RfpWorkingPanel` receives everything it needs by props so it has no page
context of its own:

```ts
interface RfpWorkingPanelProps {
  readonly need: {                    // the selected service need
    readonly engagement: ServiceEngagement
    readonly deliveryPackage: DeliveryPackage
  }
  readonly rfp: ProcurementRfp | null
  readonly currency: string
  readonly canManage: boolean         // GOVERN_COORDINATION gate
  readonly onPrepareRfp: () => void   // opens CreateRfpDialog (owned by caller)
  readonly onShortlist: () => void    // opens ShortlistRfpVendorDialog
  readonly onRecordProposal: (candidate: RfpCandidate) => void
  readonly onIssueRfp: (rfpId: string) => void
  readonly onRecommend: (rfpId: string, proposalId: string) => void
  readonly onAward: (rfpId: string, proposalId: string) => void
  readonly onConfirmContract: () => void
  readonly pending: {                 // per-action loading flags
    readonly issue: boolean; readonly recommend: boolean
    readonly award: boolean; readonly contract: boolean
  }
}
```

The dialogs (`CreateRfpDialog`, `ShortlistRfpVendorDialog`,
`RecordRfpProposalDialog`) stay owned by each *caller* (Vendors and the
Workspace), because they carry page-level open/close state; the panel only
raises intent via the `on*` callbacks. This keeps the panel pure and reusable.

### Tasks (each a reviewable unit; repo workflow, not TDD-first)

**Task 1 — Extract `RfpWorkingPanel` (pure refactor).**
- Move the selected-RFP working-panel JSX out of `vendors-view.tsx` into
  `rfp-working-panel.tsx` behind the `RfpWorkingPanelProps` contract above.
- `vendors-view.tsx` renders `<RfpWorkingPanel/>` and passes its existing
  handlers/state; behaviour is byte-for-byte identical.
- **Verify:** `pnpm typecheck lint build`; Chrome — Vendors page renders and
  behaves exactly as before (to-prepare state + an RFP-bearing state via the
  non-mutating XHR mock in `scratchpad/`); clean console.
- **Reviewer gate:** Vendors is visually and behaviourally unchanged.

**Task 2 — Build `ServiceWorkspaceView` + route.**
- Load the coordination workspace + procurement workspace; resolve the
  engagement/package/RFP/deliverables for `params.serviceId`.
- Render header + lifecycle rail + `<RfpWorkingPanel/>` + read-only deliverables.
- Cover states: populated (to-prepare and awarded via mock), loading (skeletons),
  error+retry, not-found (unknown serviceId → EmptyState back to Services),
  read-only (`GOVERN_COORDINATION`), dark/light, mobile.
- **Verify:** Chrome on the real NVIDIA event (a real to-prepare service) and a
  mocked awarded service; `pnpm typecheck lint build`; clean console.
- **Reviewer gate:** one service's whole life is legible on one page.

**Task 3 — Wire the deep links.**
- `services-view.tsx` row action → `…/coordination/services/${engagement.id}`.
- Vendors worklist item → same workspace route (keep Vendors' in-page selection
  too; add an "Open service workspace" affordance on the selected panel header).
- **Verify:** Chrome click-through Services→Workspace and Vendors→Workspace, and
  back navigation returns to origin; clean console.
- **Reviewer gate:** no dead ends; the four-screen scatter is gone for the
  single-service path.

**Task 4 — Record + tidy.**
- Log candidate tests to `.ai/state/awaiting-tests.md`
  (`ServiceWorkspaceView` state matrix; `RfpWorkingPanel` renders identically
  from both callers; deep-link routing carries `serviceId`).
- Update `.ai/state/current-feature.md` and `last-output.md`.
- **Do not** write tests or commit without owner say-so.

### Out of scope for Slice 1 (deliberately)

- No backend changes. No new engagement transitions (Contracted→…→Accepted is
  Slice 2). Deliverable acceptance is read-only here. No dependency picker, no
  vendor portal, no money auto-flow. The workspace *renders* today's data and
  *reuses* today's actions — nothing new is made mutable.

---

## Self-review (against the design in this doc)

- **Coverage:** every review point maps to a slice — #1→S1, #2→S5, #3→S4, #4→S3,
  #5→S2/S4 (READY), #6→S6 (money) + answered in Part A, #7→S2. The four
  scattered screens (my raised point) → S1. Two "accepted" notions → S2.
- **Placeholders:** none — Slice 1 files, panel contract, and per-task
  verification are concrete; later slices are intentionally headline-only until
  detailed just-in-time (per the owner's "slice by slice" instruction).
- **Type consistency:** `RfpWorkingPanel` consumes the existing
  `ServiceEngagement` / `DeliveryPackage` / `ProcurementRfp` / `RfpCandidate`
  types already defined in `types/coordination-commercial.ts` and
  `types/procurement.ts`; no new types introduced in Slice 1.
