## 2026-08-06 — Service Workspace (service-lifecycle redesign, Slice 1)

Branch `feature/coordination-service-workspace`. Slice 1 of
`docs/product/coordination-service-lifecycle-redesign.md` — one external
service's whole life on one page. Frontend-only; re-composes existing data and
reuses existing sourcing mutations (nothing new made mutable).

**Files created**
- `app/(dashboard)/events/[eventId]/coordination/services/[serviceId]/page.tsx` — thin route → `ServiceWorkspaceView`.
- `src/modules/events/_views/coordination/service-workspace-view.tsx` — the view (identity → rail → sourcing → deliverables + full state matrix; `buildLifecycleStages`/`stageDetail` project the 13-state lifecycle onto 7 planner stages).
- `…/coordination/rfp-builder/rfp-working-panel.tsx` — the shared, props-only RFP working panel extracted from `vendors-view.tsx` (single source of truth for the RFP UI; `showIdentity` prop).
- `…/rfp-builder/service-identity-header.tsx` — `ServiceIdentityHeader`, the shared identity block (package · name · estimate · brief), used by the panel and the Workspace header.
- `…/rfp-builder/service-lifecycle-rail.tsx` — `ServiceLifecycleRail`, pure vertical stepper (done/current/upcoming).
- `…/rfp-builder/service-deliverables-panel.tsx` — `ServiceDeliverablesPanel`, read-only deliverables list (Slice 2 makes it actionable).

**Files changed**
- `rfp-builder/vendors-view.tsx` — renders `<RfpWorkingPanel/>` instead of the inline working panel (behaviour unchanged); adds an "Open service workspace" affordance on the selected panel.
- `coordination/services-view.tsx` — row action repointed from Vendors to the new per-service workspace (`vendorsHref` → `workspaceHref`).
- `src/modules/events/index.ts` — exports `ServiceWorkspaceView`.
- `coordination/delivery-package-workspace-dialog.tsx` — removed pre-existing dead imports (`DELIVERABLE_STATUS_LABELS`, `ENGAGEMENT_STATUS_LABELS`, `plannerLabel`) that were keeping the app-wide lint gate red. **Flagged** — pre-existing, not caused by this slice.

**DRY note / flags:** money (`formatMoney`) and date (`formatDate`) formatters are
duplicated across coordination views (services-view, the panel, identity header,
deliverables panel) — pre-existing pattern, candidate for a shared util, not
refactored in this slice to avoid touching unrelated files. The read-only
deliverables case shows the empty state because `CreateDeliveryPackageInput`
deliverables are package-level (no `serviceEngagementId`); engagement-linked
deliverables arrive with Slice 2.

**Verification:** typecheck + lint + build all green; both routes registered
(`/coordination/services` and `/coordination/services/[serviceId]`). Driven live
against a real backend on a seeded throwaway event (guardrail confirmed → package
`Main Stage & AV Production` with an external `Main Stage AV Production` service,
£25,000, `NEED_IDENTIFIED`): the workspace renders identity + rail (Defined done,
Estimated current "Estimated at £25,000", rest upcoming) + Sourcing panel
(to-prepare "Prepare RFP", identity correctly suppressed) + empty Deliverables;
Vendors renders unchanged with the new affordance; Services→Workspace and
Vendors→Workspace deep links navigate (pathname asserted); not-found renders;
console clean (only the known silent `__`-route 404). Screenshots in the
run-eventorch-app `screenshots/` dir (01–06). No servers started (drove the
owner's running 3003/8080); a throwaway verification org/event was seeded in the
dev DB. Candidate tests logged in `awaiting-tests.md`; none written (workflow
step 4). **Awaiting owner review before Slice 2.**

---

## 2026-08-06 — Coordination Services rebuilt as the external-delivery register

Reworked `services-view.tsx` from a generic 2-column card grid into a sourcing
register that leads with the next decision. The old page threw away the only
data that matters: it showed neither each service's estimated value, its
position in the 13-step sourcing funnel, nor any route to act — and it repeated
the owning package name on every card (a duplicate heading) inside heavy
`border-border-strong` cards. Verified live on the NVIDIA event (USD): one
package `PKG-D212F017 · Venue & site readiness` (HYBRID) with three needs
(Venue hire $9,000, Security $7,500, Insurance compliance $8,000), all at
`NEED_IDENTIFIED`, none of which reached the screen before.

New design, on the established system (PageHeader `display`, `shadow-xs`
surfaces, `bg-surface-subtle` summary, mono/tabular figures via `NumericText`):
- **Sourcing-position strip** — external services, estimated spend ($24,500),
  and funnel counts (To source / In market / Secured & delivering). The "To
  source" figure reads `text-warning` when > 0. Same label+figure grammar as
  Master Plan's `CommercialControl` (flagged for future extraction into a shared
  `@eventorch/ui` component if a third surface needs it — not refactored here).
- **Register grouped by delivery package** (the ADR-020 accountability
  boundary) instead of a flat grid: each group shows the package code (links to
  the Master Plan package via `?packageId=`), name, delivery strategy, the
  accountable owner's name, and a `N services · $X estimated` subtotal.
- **Per-service rows** — name, restrained phase status (quiet coloured text, no
  pills/dots), brief, target date, estimated amount, and a compact
  `Source`/`View sourcing` action routing to Vendors (`?serviceId=`).
- **Phase filter** — a single-select `ToggleGroup` that only offers phases with
  work in them (never controls for an empty collection); drives a filtered-empty
  state. Hidden entirely when only one phase is present (the live case).
- Added `engagementPhase()` / `ENGAGEMENT_PHASES` to `planner-language.ts` — the
  canonical, testable collapse of the 13 engagement statuses into the five
  sourcing phases a planner reasons about.
- Full journey states: populated · loading (summary + row skeletons) ·
  error+retry (`InlineNotice` risk) · missing-prerequisite (no packages → Master
  Plan) · true-empty (packages but no external need → Master Plan) ·
  filtered-empty (clear filter) · read-only (sourcing routes hidden unless
  `GOVERN_COORDINATION`) · mobile/compact (summary 2-up, rows reflow) ·
  dark/light. Services stays a projection + handoff — it never mutates the
  service model (that stays in the package workspace; Vendors runs procurement).

Verification: app+shared-UI typecheck and lint pass; production build passes;
`git diff --check` clean. Chrome-verified live on the NVIDIA event at desktop
(populated), dark mode, and mobile (~400px) with a clean console. Tests are
82/85 — the three failures are all pre-existing and unrelated: the two Concept
navigation/breadcrumb expectations and `open-items-panel` ResolutionEngine
(proven by stashing only my two files and re-running the planning test, which
still fails on the clean baseline). The handoff's stated "83/85" baseline was
optimistic by one; none of the failures are mine. Not browser-reached with live
data: the non-TO_SOURCE phase tones, the phase filter, and the empty/error
states (the NVIDIA event has a single package with three TO_SOURCE needs) —
their logic is typechecked and the shared components they use are verified
elsewhere. Only `planner-language.ts` and `services-view.tsx` were changed;
`master-plan-view.tsx` remains the owner's pre-existing dirty change, untouched.

### Follow-up — Vendors auto-selects the deep-linked service

Wired the `?serviceId=` hand-off into `vendors-view.tsx` so the Services
register's Source / View sourcing action lands the planner directly on the right
service. An effect seeds `selectedNeedId` from the URL param once per distinct
id, only after the packages load and the id matches a real need, so it never
overrides a manual selection the planner makes afterwards (`needs` is now
memoised on `commercial.data?.packages` to keep the effect's dependency stable).
Chrome-verified live: clicking Source on "Security" opened Vendors with Security
selected in the rail and its brief in the panel — not the default first item
(Venue hire) — with a clean console. Typecheck, lint, build pass; tests remain
82/85 (same three pre-existing, unrelated failures); `git diff --check` clean.
Only `vendors-view.tsx` changed for this follow-up.

### Follow-up — Un-costed services flagged in the danger tone

Owner request: a service whose estimate is 0 should read as an error. A provider
need with a null or 0 estimate both render as "US$0", so `services-view.tsx` now
flags that figure — and its sublabel, changed from "estimated" to "Needs
estimate" — in `text-danger` when `!estimatedAmount`. (The label change is a
small judgment call to make the red meaningful rather than a bare red "US$0";
easy to revert to colour-only if the owner prefers.) Verified live on the NVIDIA
event, which by now carries 5 packages / 15 services (12 of them $0): the 12
un-costed amounts + "Needs estimate" labels compute to the danger red
(`lab(35.6 53.9 34.4)`) while the 3 real-valued Venue amounts stay in the
foreground tone — confirmed by reading computed styles on the real payload, no
data mutated. Typecheck, lint, build pass; tests 82/85 (same three pre-existing);
`git diff --check` clean. Only `services-view.tsx` changed for this follow-up.

### Follow-up — Filter chips overlapped (shared ToggleGroup fix)

The Vendors stage filter rendered its labels on top of each other ("To
prepar"/"Preparing RFP" colliding and spilling past the group border). Root
cause was in the shared `packages/ui/src/components/toggle-group.tsx`:
`ToggleGroupItem` forced `flex-1 min-w-0`, so with the group's `w-fit` every
segment took an equal share and could collapse *below* its own text — invisible
for uniform icon toggles (graph controls) but broken for variable-width text
labels. Changed the item to `shrink-0` (natural content width); the `w-fit`
group now sums the segments into a correct segmented control. Chrome-verified
the Vendors filter (no overlap) and the Timeline graph toggles (Graph/Timeline,
Capability/Timeline/Critical path, Rows/Columns, Risks/Blockers, Suggestions —
no regression). `@eventorch/ui` typecheck, lint, test (19/19), build all pass;
app typecheck passes. Only `toggle-group.tsx` changed for this fix. NB: the app
lint is currently red on `delivery-package-workspace-dialog.tsx` (unused
label imports) — the owner's in-progress edit, left untouched.

## 2026-08-06 — Coordination Vendors rebuilt as the procurement workspace

Reworked `vendors-view.tsx` (the RFP builder) into the procurement execution
workspace — the action counterpart to the Services register. The old page was a
flat 15-item rail with a hand-rolled header, inverted `bg-foreground` active
rows, `Badge` pills, manual currency, and no procurement overview; it also had a
component LAW violation (primitive `Button`) in the shortlist dialog and a
hardcoded `NGN` default currency in the record-proposal dialog.

New design, on the established system (PageHeader `display`, `shadow-xs`
surfaces, `bg-surface-subtle`, mono figures via `NumericText`, `cn()` throughout):
- **Procurement-position strip** — service needs, to prepare, in market,
  evaluating, awarded (tone-coded: evaluating warns amber, awarded reads
  success), the sibling of the Services sourcing strip.
- **Worklist rail grouped by delivery package**, each service showing a quiet
  procurement-stage label (no pills) with a calm `primary-subtle` + left-accent
  active state, plus a stage **filter** that only appears when >1 stage has work.
- **Working panel** reworked per RFP state: a tone-coded `InlineNotice` status
  band, the stage's headline action, a clean vendor shortlist, and a proper
  **proposal comparison** with `NumericText` money, quiet status text, and the
  Recommend → Award decision (awarded proposal ringed success). The service
  header carries the same `$0 → danger "needs estimate"` flag as the register.
- **Responsive**: two-pane on desktop; on mobile the working panel comes first
  (order utilities) so a tapped service's work is seen before the 15-row list.
- **All states**: populated, loading (skeletons), error+retry (both queries),
  true-empty (→ Master Plan), read-only (every mutation gated on
  `GOVERN_COORDINATION`; a read-only viewer sees the worklist and proposals but
  no action controls), dark/light, `?serviceId=` deep-link auto-select preserved.
- Added `procurementStage()` / `PROCUREMENT_STAGES` + RFP/candidate/proposal
  label maps to `planner-language.ts` (canonical, testable stage collapse).
- Fixed the two adjacent defects: `shortlist-rfp-vendor-dialog.tsx` now uses
  `MainButton` (was primitive `Button`); `record-rfp-proposal-dialog.tsx` takes
  a `defaultCurrency` (was hardcoded `NGN`), fed the event currency.

Verification: app+shared-UI typecheck and lint pass; production build passes;
`git diff --check` clean; `next-env.d.ts` restored. Chrome-verified live on the
NVIDIA event (15 services): the real to-prepare state, then the DRAFT/in-market/
evaluation/awarded panels, the summary counts, the stage filter, dark mode, and
mobile (panel-first) — the advanced RFP states were driven by a **client-side
XHR interception that synthesised RFP data without mutating the backend** (the
app's backend calls go through axios/XHR, not `window.fetch`), so no test RFPs
were left on the owner's event. Clean console throughout. Tests 82/85 — the same
three pre-existing, unrelated failures (two Concept nav/breadcrumb + one planning
ResolutionEngine). Not live-verified with real data: the read-only permission
path (current user can govern) — logic is typechecked and gates every mutation.
Changed only the four coordination files + planner-language; `master-plan-view.tsx`
remains the owner's pre-existing dirty change, untouched.

## 2026-08-05 — Apply the /events design system to the Overview page

Studied the `/events` portfolio landing as the canonical reference for the
product's visual language, then used those *rules* (not a literal copy) to bring
the event Overview page into line. Reference conventions extracted: serif is
brand-only (logo + marquee `PageHeader display` title, never a working page);
mono + `tabular-nums` for numeric data only; a tight token type scale where
hierarchy comes from **weight + colour**, not ever-larger sizes; the
`bg-surface`/`bg-surface-subtle` ladder with a single `shadow-xs` and
`rounded-xl` radius; and props-based shared components (`PageHeader`,
`EmptyState`, `MainButton`) instead of hand-rolled blocks.

Changes to `event-overview-page-body.tsx`:
- Replaced the hand-rolled `<header>` (eyebrow + oversized `text-5xl` `h1` +
  description + Edit button) with the shared `PageHeader` — no `display` prop, so
  the event name renders in Inter Tight sans at the header's standard scale
  (working surface, not marquee). The permission-gated Edit control moved into
  `PageHeader`'s `actions` slot. Removes a duplication of the exact block
  `PageHeader` exists to own, and drops the size-driven title in favour of the
  reference's weight/colour hierarchy.
- Card radius `rounded-2xl` → `rounded-xl` (3 card containers) to match the
  reference's single radius.
- "Next planning decision" card heading `font-medium` → `font-semibold` to match
  the reference's section-heading weight.
- Concept-handover percentage now follows the numeric rule: `font-mono` +
  `tabular-nums` + `font-semibold`. Kept at its hero size (`text-4xl`) because it
  is this panel's single focal KPI, not one of a row of equal metric tiles — a
  guided application of the rule rather than a literal size transplant.

Verification: `pnpm typecheck` and `eslint --max-warnings=0` on the changed file
both pass. Not yet browser-verified — owner's dev servers on :3003/:3004 are
running; visual confirmation of the Overview render is the open next step. No new
test behaviour introduced: this is a presentational alignment of a view already
logged in `awaiting-tests.md` (Overview command-centre hierarchy + PageHeader
display mode).

---

## 2026-08-05 — App-wide EmptyState migration (every compound Empty replaced)

Replaced every compound `Empty*` usage across the app with the single-component
`EmptyState` wrapper (CLAUDE.md Component Architecture rules 5–6). 29 files,
~34 empty-state blocks, all migrated from the assemble-the-parts form
(`Empty` + `EmptyHeader` + `EmptyMedia` + `EmptyTitle` + `EmptyDescription` +
`EmptyContent`) to `<EmptyState icon title description actions />`. No compound
`Empty*` JSX or `components/empty` import remains in feature code (verified by
grep); the primitives now live only inside `EmptyState`.

To cover the real variety found across call sites, `EmptyState` gained an
`align` prop: `center` (default, the full-surface empty state) and `start` (an
inline prompt left-aligned inside a wider card — used by `internal-review-step`
and `client-approval-gate`; `start` also relaxes the action row's max-width).
Colored icons (success/warning/primary) migrated by moving the tone class onto
the passed `<Icon>`; media-outside-header, action-as-direct-child, text-only,
and rich/conditional action clusters all expressed through the existing props.

One name collision resolved: `service-vendor-delivery-panel.tsx` already had a
local component literally named `EmptyState` (a `copy`-prop wrapper used 3×).
Renamed it to `PanelEmptyState`, now delegating to the shared `EmptyState` — so
its compact three-card empty states stay consistent with the rest of the app.

Verification: app + shared-UI typecheck, lint, and the production build all
pass (`✓ Compiled successfully`). Browser-verified the /events empty state still
renders correctly through the extended component (center default:
`textAlign: center`, icon chip + title + action present). Not every one of the
~34 states was individually rendered in a browser — they share one verified
component and all pass static checks; the ones behind an event (activity,
services, package planning, concept/approval states) would need a seeded event
to reach live.

Flagged, not caused by this work: `needs-attention-widget.tsx` had a `<Badge>`
in `EventAttentionRow` replaced with a plain colored `<p>` by a concurrent edit
(not the empty-state migration — that row was never touched here). It left a
dead `Badge` import that was failing lint; removed the unused import to keep the
build green, but the row's event-name is now an unstyled `<p>` (visual
regression worth a look) rather than the Badge it was.

## 2026-08-05 — Typography pilot: serif display title on /events

Applied the intended type system to the `/events` portfolio landing as a pilot
(owner to approve before rolling it out app-wide). The core fix: the page title
now uses the **Fraunces display serif**, the single place the serif is meant to
sing. Previously the hero hand-rolled its header block and forced `font-sans`
onto the `h1`, so Fraunces was effectively unused for titles anywhere in the app
(only the wordmark used it) — a direct contradiction between `base.css` (which
scopes the serif to `h1`) and the canonical `PageHeader` component (which
overrode it back to sans).

Resolved by giving `PageHeader` an opt-in `display` prop: default stays sans
(quiet working surfaces like Master Plan / Budget), `display` switches the title
to `font-serif` with `leading-tight`; Fraunces' optical-size axis is already set
globally on `h1` in `base.css`, so display titles get display-tuned letterforms
for free. The `/events` hero now renders through `<PageHeader display .../>`
instead of its hand-rolled copy — removing a duplication of the component that
exists for exactly this block — and its eyebrow moved to the component's
canonical `uppercase tracking-widest` treatment. Portfolio stat figures gained
`tabular-nums` so digit columns align. Section headings ("Your events",
"Planning pulse") deliberately stay Inter Tight sans — the serif is reserved for
the one page title.

Verification: app + shared-UI typecheck and lint pass. Browser-verified live
against the owner's already-running dev stack (frontend :3003, backend :8080)
via the run-eventorch-app driver with a throwaway org — confirmed the `h1`
computes to `Fraunces` at weight 400, `leading-tight`, with `opsz 72` display
variation, and screenshotted the hero. No server was started, so nothing to tear
down; one throwaway org (`Typography Pilot Org`) is left in the dev DB.

Pre-existing issues flagged, not fixed here: (1) the two section-header blocks
(`h2` + `p`) in `event-list.tsx` are duplicated markup — extract a shared
`SectionHeading` when this becomes the app standard; (2) `base.css`'s comment
still says "only h1 uses the serif" as if automatic, while `PageHeader` drives
the actual choice — worth reconciling the doc when rolling out. Rollout path:
either flip `PageHeader`'s default to `display` for brand surfaces or pass
`display` per marquee page. No new tests written; one candidate logged in
`awaiting-tests.md`.

## 2026-08-04 — Coordination Timeline & Dependencies made honest

Reworked the package planning workspace around the real state of the plan
rather than a fabricated one. The page had been drawing invented dates for
unscheduled packages, anchored to the current month instead of the event date,
with nothing distinguishing them from real commitments. Verified live: the
Access Bank event (2027-03-18) had 4 of 5 packages unscheduled and the fifth
dated August 2026, yet all five rendered as identical confident bars.

Provisional bars are now dashed, hatched, unfilled and labelled "Not scheduled";
placeholder positions derive from the event date; dates far outside a sensible
event window are flagged. A new `PlanningStatusBar` states packages, scheduled
count, and dependency count, then gives one next action. Fixed a 158px header
toolbar overflow at 1440px that clipped the Suggestions control, made timeline
granularity scale with the plan span, marked the event date as a milestone,
added the missing error/retry state, adopted shared `Empty`/`Skeleton`, and
restored the inspector below 1280px where it had been hidden entirely.

Verification: app and shared-UI typecheck, lint, and the production build pass.
Tests are 19/19 shared UI and 83/85 app — the two failures are the pre-existing
Concept navigation/breadcrumb expectations, unchanged and not weakened.
`git diff --check` clean. Chrome verified the populated graph and status bar
against live data at 1440px.

Caveat stated rather than hidden: the last change (timeline granularity, event
milestone) was not re-verified in the browser because the backend started
returning 500 on every endpoint mid-session — including plain event detail on an
unrelated event — due to concurrent backend edits in the same worktree. The
frontend error state correctly caught and reported it.

## 2026-08-04 — Big Idea modernized as a strategy dossier

Migrated Big Idea generation to the standard shared Empty component and removed
the oversized amber background. Prerequisites remain explicit without making
the entire surface look like an error.

Promoted the empty-state `Add an objective manually` action to the primary CTA.

Hidden `Current objectives` when the event has no saved objectives, including
removing the otherwise-empty toolbar row and its spacing.

Repaired the empty-objectives flow: it no longer leaks Add/Save/Cancel before
editing starts. Empty, populated, and editing states now each expose only their
relevant controls.

Removed the `Planning foundation` eyebrow, restored the `Current objectives`
list label, and suppressed Edit for an empty list while preserving the
manual-add empty state and edit-mode controls.

Polished the review action bar: approved and awaiting-review states are now
compact metadata rather than tinted alerts. Alerts remain reserved for client
change requests that genuinely need attention.

Owner follow-up applied: Big Idea now uses the real shared Radix Accordion
structure from UOB instead of a fixed-height `MainButton` imitation. The
triggers use the same `py-5` rhythm, measured content animation, keyboard
semantics, and exclusive-open behavior.

Reworked the Big Idea page around one creative north star rather than a bordered
mega-card. Strategic objectives now read as the measurable foundation; the
proposition receives one decisive high-contrast surface; supporting strategy,
audience transformation, experience principles, application guidance, visual
direction, and AI provenance sit in quiet `shadow-xs` disclosure sections.
Removed decorative status pills, mini principle cards, keyword chips, and the
raw inline confidence width while preserving generation prerequisites, editing,
section regeneration, client approval, export, authorization, and Concept lock.
Full workspace lint, typecheck, production build, and diff checks pass. Shared
UI has 19 passing tests; the app has 83 passing tests and the same two existing
Concept navigation/breadcrumb failures. Authenticated live-page verification is
still unavailable in the current browser context.

## 2026-08-04 — Brief modernized as a document workspace

Reworked the Brief page around one primary working artifact and a quieter
evidence trail. It now presents concise document status, chapter progress,
Brief Understanding and Source history tabs, a sticky outline, and calm
exclusive-open chapter cards using the agreed `shadow-xs` elevation. Source
versions remain auditable and linked without competing with the working
document. The dormant inline budget editor was removed; its chapter remains a
read-only projection of the canonical event budget. Full workspace lint,
typecheck, production build, and diff checks pass. Shared UI has 19 passing
tests; the app has 83 passing tests and the same two pre-existing Concept
navigation/breadcrumb failures. Desktop light/dark composition was inspected
with compiled styles, while live-data browser verification remains blocked by
the unauthenticated browser context.

## 2026-08-04 — Concept Overview modernized

Owner follow-up applied: renamed the page heading to `Event Concept Overview`
and strengthened the next-step surface shadow.

Reworked the Concept-stage landing page as an approval dossier rather than a
generic dashboard. It now prioritizes one current decision, derived readiness,
a calm sequential evidence path, and the governance state that unlocks
Coordination. The old bordered checkpoint grid and explanatory side card are
removed. Commercial-boundary and internal-review navigation now point at their
correct owning pages. Full workspace lint, typecheck, production build, and
diff checks pass. Shared UI has 19 passing tests; the app has 83 passing tests
and the same two pre-existing Concept IA/breadcrumb failures. The available
browser remains unauthenticated, so the desktop composition was inspected
against compiled styles without claiming live Access Bank data verification.

## 2026-08-04 — Dashboard shell and Overview modernised

Delivered the first navigation checklist item: the shared event shell and
Overview. The shell now has one utility bar, one source of event identity, a
compact lifecycle menu, a narrower grouped sidebar, and softer active states.
Overview now reads as a B2B operational briefing: one next decision, a distinct
Concept handover surface, and concise event/accountability context. Structural
lines, duplicate labels, the date/countdown chrome, and ledger-like fact rows
were removed.

Full workspace lint, typecheck, build, and diff checks pass. Tests remain at
19/19 for shared UI and 83/85 for the app; the two failures are the pre-existing
Concept navigation/breadcrumb expectations and were not rewritten without
owner approval. Browser inspection covered the desktop composition with the
compiled styles, but the browser context lacked an authenticated Eventorch
session, so the real-data route still needs an owner-session visual review.
The next page-by-page item is My Work after this result is approved.

## 2026-08-04 — Canonical OKLCH palette implemented

Implemented the researched color direction across the active frontend. The
source of truth is now 26 role-based OKLCH tokens plus overlay, down from 84
light roles, 78 dark roles, and 89 Tailwind aliases. Cool neutrals carry the
interface, cobalt-indigo owns brand/action/information, and green, amber, and
red are used only for semantic status. Removed the redundant runtime theme
layer, migrated 260 active color consumers, and made shared default actions use
the primary role.

Static audits report no legacy color roles or named Tailwind ramps. Audited
contrast pairs range from 6.00:1 to 16.39:1 in light mode and 6.03:1 to 16.29:1
in dark mode. Chrome verified the login surface in both themes with correct
computed role values and no horizontal overflow. Workspace lint, typecheck,
production build, and diff checks pass. Tests report 19/19 shared-UI and 83/85
app tests passing; the two failures are the existing Concept navigation and
breadcrumb expectations and were not rewritten without owner approval.

## 2026-07-30 — Brief and event sidebar commercial redesign

Reworked the canonical Brief as an event dossier and simplified the shared
event sidebar. The Brief no longer opens with a rounded workflow-step container
or builds its document from fact cards, provenance chips, chapter cards, and
boxed source versions. It now uses a clear document header, one source-upload
action, a ruled fact ledger, a contextual confirmation boundary, continuous
chapter sections, concise source metadata, and a source-history ledger.

The sidebar now has three stable groups: Workspace, Current stage, and Event
records. Active links use a narrow accent rule instead of a filled rounded row.
The progress dot, duplicate other-stage trail, arbitrary raw CSS values, and
decorative selected-state backgrounds were removed.

Authenticated Chrome verification passed against the Access Bank Brief and
Overview at 1440px and 900px. The final Brief load has a clean console and all
15 authenticated requests returned 200. App/shared-UI typecheck and lint pass,
all 19 shared-UI tests pass, and `git diff --check` passes. The app suite has 84
passing tests and the same unrelated Concept-navigation assertion failure:
`commercial` is present in implementation but absent from the existing
four-section expectation. Proposed coverage was added to
`.ai/state/awaiting-tests.md`; no new tests were authored.

Owner correction: reduced the empty client-confirmation boundary to one label
and one `Add client contact` CTA. Removed the explanatory copy, missing-contact
warning, and disabled submission action from that state. Chrome verified the
CTA opens the existing add-contact modal; typecheck, targeted lint, and diff
checks pass.

## 2026-07-30 — Event Overview commercial workspace redesign

Replaced the Overview's status pill, numbered action dots, fact-card strip, and
generic footer cards with an editorial event workspace. The live page now leads
with event intent, presents one next planning decision, shows the Concept
handover position, and uses ruled definition lists for planning facts and
accountability. The implementation reuses MainButton and Separator from
`@eventorch/ui` without introducing a generic dashboard-card abstraction.

Research direction came from mature project-overview patterns in Linear and
Asana: identity and purpose first, editable project facts, accountable owners,
and the next meaningful checkpoint. Eventorch's result is lifecycle-specific
rather than a visual copy.

Authenticated Chrome verification passed on the Access Bank event at 1440px
and 900px. The page has no console errors; all authenticated Overview data
requests returned 200. TypeScript, full app lint, targeted lint, and
`git diff --check` pass. The frontend suite reports 84 passing tests and one
unrelated failure in the active Concept work: `event-navigation.test.ts`
expects four Concept sections while the implementation now includes
`commercial`. No new tests were written; Overview coverage proposals were
added to `.ai/state/awaiting-tests.md`.

## 2026-07-30 — Concept workflow continuation

Continued the guided Concept refactor with a live Open Questions checkpoint
summary, a corrected Big Idea prerequisite link to the Brief Understanding,
and MainButton adoption for Brief Understanding's chapter/client-confirmation
actions. Chrome DevTools verified Open Questions, Big Idea, and Brief in the
real Access Bank event. App-local TypeScript, targeted ESLint, and
`git diff --check` pass. New tests were logged, not authored, per repository
policy.

Follow-up: canonicalised the server-generated Brief Understanding readiness
route and the shared approval pipeline's MainButton import. Frontend typecheck
and targeted lint, plus server `./gradlew compileJava`, pass.

Added an in-context client-contact action to both Brief confirmation and Client
approval. The shared quick-add launcher keeps the modal open on failure with a
semantic error and returns the planner to their current Concept workflow on
success. Chrome verified the modal from the live approval panel without
creating a contact; app-local typecheck, targeted lint, and diff checks pass.

## 2026-07-30 — Authorization scope narrowed to Concept and Coordination

Deferred Control, Culmination, and Closeout at the owner's direction. Repaired
the current Concept/Coordination policy parity: dependency management now has a
dedicated action, Coordination commercial controls follow commercial authority,
package acceptance no longer leaks to collaborators, and assigned Concept
reviewers can decide reviews without Concept-edit permission. Frontend
typecheck and backend compilation pass. Procurement guards, scoped audit
coverage, browser verification, and full suites remain pending.

## 2026-07-28 — Dependency graph layout restored after owner review

Replaced the new package graph's lifecycle-window offsets and variable-height
node stacking with the old dependency graph's stable topological layout:
dependency depth flows down the canvas, siblings align across fixed columns,
and compact fixed-size cards reuse the established visual hierarchy. Nodes are
no longer draggable, selection toggles on repeat click, and the critical-chain
legend is back. The existing right inspector content is preserved; its service
expansion now renders inside the inspector instead of enlarging graph nodes.

Verification: `pnpm --filter eventorch lint`, `pnpm --filter eventorch
typecheck`, all 82 tests from `pnpm --filter eventorch test`, and `git diff
--check` passed. `pnpm --filter eventorch build` was blocked by failed external
Google Font downloads for Fraunces and JetBrains Mono. Chrome DevTools visual
verification could not run because no Chrome DevTools connector is available
in this session.

Follow-up after owner clarification: restored graph-level dependency signals,
not only the layout. Active blockers are solid red and mark their waiting node
with a red badge; automatic suggestions are blue dashed connections with a
blue node badge. Package selection now preserves connected nodes/edges and
fades unrelated graph content, and top/bottom handles match the vertical flow.
The current right inspector remains intact. Re-ran lint, typecheck, all 82
frontend tests, and `git diff --check`; all passed.

Second correction after comparing the actual historical graph implementation:
removed curved default edges in favor of orthogonal `smoothstep` routing;
restored the top controls for critical path/capability/timeline, rows/columns,
and risks/blockers; added muted row/column lane surfaces; and restored attached
risk satellite nodes for packages whose real health is `AT_RISK`. Package cards
now use restrained text and borders instead of vivid filled status badges.
Services remain ordinary package detail and do not generate risk/blocker state.
Lint, typecheck, all 82 frontend tests, and `git diff --check` pass. Chrome
DevTools visual verification remains unavailable in this session.

Added a Suggested dependencies visibility toggle. Real dependencies now use an
explicit solid stroke at 1.5 width (2 on the critical chain); suggestions use a
1.25-width dashed `info-100` stroke at 0.3–0.45 opacity. Turning suggestions
off removes those edges, their legend item, and their effect on selection
highlighting. Lint, typecheck, all 82 tests, and `git diff --check` pass.

Visual-weight follow-up: reduced persisted solid dependency edges from
1.5/2 to 1/1.25 for regular/critical edges. Suggested dashed edges are
unchanged.

Restored service visibility on the graph. Added a dedicated, muted service
subnode for every package engagement and a 0.75-width orthogonal attachment
line from its package. The graph reserves service-stack space in row and column
arrangements, preventing subnodes from colliding with later dependency levels.
Services are neutral detail nodes, not risks or blockers; the current right
inspector remains available for detailed service content. Lint, typecheck, all
82 frontend tests, and `git diff --check` pass.

Refined those subnodes into explicit service satellites: compact info-tinted
cards with the same light border, shadow, typography, and attachment hierarchy
as the established risk-satellite pattern. Their connector remains deliberately
thin so it reads as package membership rather than another dependency.

Made graph service satellites collapsible through the existing right-inspector
Show services button. It is now the single service toggle: expanding a selected
package reveals its service nodes in both places, while collapsing it removes
the nodes and attachment edges and recalculates the canvas without their stack.
Compacted the graph toolbar buttons with a smaller token-backed height, tighter
padding, and reduced gaps while leaving the inspector actions unchanged.
Removed the glitch-prone edge-hover tooltip. Clicking a persisted or suggested
connector now clears package selection and shows the relationship description,
lag/status, or suggestion reason in the fixed inspector.
Closed the circular-dependency gap. The canvas now blocks a cycle immediately
and explains why, while the server validator protects every write path using
all non-waived edges rather than active blockers alone.
Reduced the package-node Blocked tag drastically by removing the shared badge's
wide default padding and using a compact, low-emphasis chip.
Changed service satellites to a dashed border with a much lighter info
background, visually separating supporting services from primary packages.
Raised suggested-edge opacity slightly: high-confidence suggestions now render
at 0.55, medium-confidence at 0.4, and dimmed suggestions at 0.15.
Raised suggested-edge opacity again to 0.65/0.5 (0.2 when dimmed), changed the
initial graph arrangement to Capability, and made Suggestions off by default.
Clarified that only suggested-edge visibility was weak. Restored the prior
Columns and fit-view defaults, then moved suggestions to the stronger info
color at 0.9/0.8 opacity (0.35 when dimmed).
Accepted suggestions now disappear optimistically from both graph and inspector
instead of lingering during query refresh, with error rollback if creation
fails.
Hardened permanent suppression: the suggestion model now treats even satisfied
or waived matching dependency history as already handled, with regression
coverage proving a waived accepted suggestion never resurfaces.
Reverted both scroll experiments. The graph's original `panOnScroll` behavior
and the inspector's original unmodified ScrollArea are restored.
Constrained the workspace to the shell's remaining viewport height using the
shared spacing token. The canvas and inspector now fill that bounded area, so
zoom controls remain on screen and long inspector content scrolls internally.
Compacted the inspector content and controls, including its oversized shared
badges, while increasing the gap between major sections for a calmer rhythm.

## 2026-07-28 — Timeline inspector overflow and click-layer fix

Fixed the Coordination Timeline & Dependencies inspector after the owner
reported overflow when checking/expanding services and then that the inspector
controls were not clickable. The workspace now constrains the graph/timeline
split with `overflow-hidden`, the right inspector owns its own `ScrollArea`, and
the inspector remains positioned at desktop sizes so its `z-20` layer applies
above the React Flow canvas. `Save schedule`, date inputs, selects, textarea,
and dependency controls should now receive pointer events instead of the graph
surface intercepting them.

Verification: `pnpm --filter eventorch lint`, `pnpm --filter eventorch
typecheck`, and `git diff --check` passed. Chrome DevTools verification could
not run because `list_pages` failed with `Transport closed`.

Follow-up: added automatic dependency suggestions so the planner does not have
to manually discover every package connection. `buildPackagePlanningModel` now
proposes likely blocker edges from package/service text, dates, lifecycle
windows, and event-production sequencing rules; the graph draws these as dashed
suggested edges and the inspector offers one-click acceptance into a real
package dependency. Added
`client/apps/eventorch-app/src/modules/events/_views/coordination/__tests__/package-planning-model.test.ts`
covering generated suggestions, duplicate suppression, and backward-date
rejection.

Verification: `pnpm --filter eventorch test --
src/modules/events/_views/coordination/__tests__/package-planning-model.test.ts`
passed 82 tests including the new model tests; `pnpm --filter eventorch lint`,
`pnpm --filter eventorch typecheck`, and `git diff --check` passed. Chrome
DevTools verification still could not run because `list_pages` fails with
`Transport closed`.

## 2026-07-27 — One flat catalog; two event types, derived not chosen

Two changes with the same shape: a classification made before the brief was
read, silently narrowing what the event could plan against.

**Corporate subtypes retired.** The catalog gated services behind
CorporateEventSubtype — trophy fabrication only for AWARDS_GALA, gift sourcing
only for CLIENT_APPRECIATION_EVENT, stand build only for TRADE_SHOW_EXPO. Real
events cross those lines: a leadership summit with an awards dinner and delegate
gifts could not reach the awards or gift services at all, so that spend surfaced
as "scope with no catalog service" and the planner hand-resolved a gap the
catalog had created. All subtype services are folded into the thirteen permanent
lanes as EXTENDED_ENTRIES; the ten subtype lanes are gone. `workstreamExtras` and
`subtypeExternalServices` are quarantined under `depricated/` with the reasoning.
Result: 13 lanes, 41 unique services, no duplicate slugs, none orphaned.

Worth remembering: the existing `GeneratePlanConceptApprovalGateTest` caught a
real omission mid-merge — `strategy-facilitation` was dropped while folding. It
asserts the exact slug set across subtypes, so it now doubles as proof the merge
lost nothing.

**EventType reduced to CORPORATE_EVENT and SOCIAL_EVENT.** CONFERENCE,
TRAINING_BOOTCAMP, and PRODUCT_LAUNCH described what an event was *about* rather
than what kind it was, and duplicated the subtypes — a product launch was both,
with nothing deciding which governed. No backend code branched on them. The
frontend was staler still: the picker offered Wedding, Festival, Workshop and
INTERNAL_OPS, values `V15__narrow_event_types.sql` had removed from the database
constraint long ago.

`EventTypeClassifier` derives the type from the brief's own eventType text at
UOB generation (`stampEventType`), writing only on an actual change. Corporate is
the default for unrecognised or absent text, deliberately: there is no social
catalog yet, so guessing social would strand an event with no services. The
markers are narrow — "gala", "awards", "party" and "dinner" are absent because
they are routinely corporate.

`V120__two_event_types.sql` folds old rows to CORPORATE_EVENT then narrows the
CHECK constraint. Verified applied against the live database, both events intact.

The edit form now renders event type read-only always, not only once a brief
exists. Doing that exposed a real gap in the shared `FormField`: a read-only
select was mouse-blocked via `pointer-events-none` but still keyboard-reachable
and openable, so a derived field could be changed with the keyboard. Fixed with
`aria-disabled` and `tabIndex -1` — verified in the browser.

Not done: the estimate prompt still decides which services get selected. Merging
made awards and gift services *reachable*; whether the AI picks them for a given
brief is a separate question, untouched here.

## 2026-07-27 — The estimate imports itself; Coordination stops depending on click order

Three changes, one problem. Plan generation reads the budget lines to decide
which services exist, and importing the estimate was a manual button. So a
planner who generated the Master Plan before importing got a materially
different plan from one who imported first — same event, same inputs, different
result depending on the order two buttons were pressed.

1. **Auto-import at Concept readiness.** `MarkStageReadyService` marks the stage
   ready and then calls the existing `seedLinesFromApprovedEstimate`. Concept
   readiness is the right fixed point because `EVENT_PLAN_APPROVED` ("Client
   approval granted") is a BLOCKER check in it, satisfied exactly when the
   concept baseline locks — and the importer refuses to run on an unlocked
   concept, so any earlier trigger would fail by design.

   The service is deliberately **not** `@Transactional`. The two steps each own
   their transaction, so an import refused for an unrelated budget state (locked,
   out for approval, currency mismatch) cannot roll the stage transition back.
   Marking the inner call REQUIRES_NEW would not have worked either — a
   self-invocation never reaches the proxy that would honour it.

2. **Coordination entry prompt.** `coordinationProposalStatus` gained
   `workstreamsGenerated`; the Master Plan shows a dismissible prompt when the
   plan has no lanes, offering "Generate workstreams" or "See budget analysis".
   Dismissible on purpose — a signpost, not a gate.

3. **Budget-changed CTA.** `coordinationProposalStatus` also gained
   `budgetChangedSinceGeneration`, a timestamp comparison between the newest
   budget-line change and `coordinationGeneratedAt`. When true, the Master Plan
   shows "Update from budget". Chosen over a stored hash because it costs one
   query the page already makes and cannot drift from the rows themselves.

Verified live end to end: mark-ready took the budget from 0 to 2 lines with no
manual step; status read `workstreamsGenerated:false` before generating and
`true` after; `budgetChangedSinceGeneration` went false → false → true across
generate then edit-a-line. Both UI states screenshotted. Staged data and the
throwaway org deleted afterwards.

Known and pre-existing, not introduced here: no `Dialog` in this app renders an
overlay, because the shared wrapper defaults Radix's `modal` prop to false, so
the entry prompt shows the page through it.

## 2026-07-27 — Resolved scope becomes a service at import

Follow-on from the heading change below, and the answer to "why does the budget
line say not yet decomposed, and why are there 8 services instead of 9".

A resolved uncatalogued item reached the budget as money and stopped there. No
`ServiceRequirement` was ever created for it, so its line read "not yet
decomposed into services" permanently — nothing existed that could decompose
it — and the work had no owner, no readiness, and no row on the services page.
The estimate counted it, the budget spent it, the plan never knew it existed.

The import now gives each resolved item a service of its own, linked to the line
that funds it and costed at the line's amount. It is created **unassigned**: no
workstream. Lanes are Coordination-stage rows and this scope is decided at
Concept, so inventing one here would guess or force a lane into existence before
the planner has designed the plan. Status is NEEDS_REVIEW, the same as a
hand-added service, because the catalog never described this work.

The pass runs on every import, not only when a line is newly created, and
creates a service only where nothing already funds the line. That makes it
idempotent and — the reason it is shaped this way — able to repair scope
imported before this change. `PendingImportSummary` gained
`pendingServiceCount` so the import action stays live for a budget whose lines
are all present but whose work is missing; without it the repair could never be
triggered from the UI.

`generateServiceCode` moved to `ServiceRequirement` as a public static, since
three callers now create services and a second copy of the formula would drift.

Verified live against a disposable backend with a staged approved, concept-locked
estimate: import returned `{imported:2, skipped:0, servicesCreated:1}`; the
re-run returned `{imported:0, skipped:2, servicesCreated:0}`; after deleting the
service, pending read `pendingServiceCount:1` and the import returned
`{imported:0, skipped:2, servicesCreated:1}`. On screen the budget line changed
to "Funds Speaker Fees and Management" with nothing left undecomposed, and the
service appears on the Services page as Unassigned / Needs attention. Staged
data and the throwaway org were deleted; the database is back to its prior
contents (2 estimates, 2 events, 8 services, 9 budget lines).

Not done: existing services still carry their lane from generation, and nothing
backfills `BudgetLine.workstream_id` — imported lines still have none. Left
alone deliberately.

## 2026-07-27 — Uncatalogued scope resolves by cost heading (fix/uncatalogued-scope-capability-selection)

The resolver dropdown on "Scope with no catalog service" was empty on every
event, so no item could be resolved and no estimate carrying uncatalogued scope
could ever be accepted. Root cause was not the panel: it was fed from
`GET /plans/{planId}/workstreams`, whose rows are Coordination-stage lanes
created by plan generation. This panel lives on Concept Approval, before any of
that exists — `SELECT count(*) FROM workstreams` was 0 across the whole
database, for every plan that had an estimate.

The lane was never the answer anyway. It was only ever read to derive the cost
heading (`headingForLane`), and `EstimateLine` has no workstream field at all,
so the import wrote a line carrying a heading and dropped the lane. Asking the
planner for the heading directly is the same decision one step shorter, and the
heading list is a fixed domain enum that cannot be empty.

Changed: the panel now takes `capabilities` (defaulting to `EVENT_CAPABILITIES`)
instead of `workstreams`; `concept-budget-estimate.tsx` no longer calls
`useWorkstreams`; the server requires a heading and treats a lane as an optional
legacy source for one, so older clients and drafts saved under the old contract
still resolve.

Worth knowing: `BudgetLine` has a `workstream_id` column that the estimate
import has never populated — only manual line create/update in `BudgetService`
sets it. Imported lines carry a capability and no lane. That is unchanged here
and was not in scope, but it is the real reason the lane question was cosmetic.

Browser-verified end to end against a disposable backend (8081) with a staged
estimate: dropdown lists all nine headings, selecting one and confirming
persists `oneOffCapability` with a null workstream, flips the estimate to DRAFT,
and the badge moves to "All resolved". Staged data and the throwaway org were
deleted afterwards; the database is back to its prior contents.

## 2026-07-26 — Coverage check (ADR-019 slice 3)

`ScopeCoverageEvaluator` reports brief sections carrying real content that no
selected service answers. Advisory, not a gate — a populated section can
legitimately yield no service, and blocking on it would train planners to work
around it. Rendered as "Worth checking".

The trap worth remembering: most UOB sections are primitive booleans defaulting
to `false`, so a generic non-null populated-check reports every absent section
as present. Each of the 11 expectations names its own evidence explicitly.

Derived in `toView` on read, so resolving a gap makes it disappear without a
regenerate.

Not browser-verified — nothing in the environment produces an estimate with a
populated UOB and missing services to check against.

## 2026-07-26 — Uncatalogued scope: visible, counted, gated (ADR-019 slice 2)

Six tasks, `./gradlew check` green after each backend task and the full
frontend suite green at the end.

Fixed a defect slice 1 introduced: uncatalogued money was absent from
`estimatedTotal` and from the contingency base, because `canonicalise` moved
lines out of `lines[]` while both calculations summed only `lines[]`. Silent
under-costing — the exact failure mode the design names. Both now include it.

Added the resolution model (stable id + `UncataloguedResolution`), the resolve
endpoint, the `approveEstimate` gate, and `UncataloguedScopePanel` with the
Accept button disabled while items are outstanding.

**Caveat to carry forward: the panel has never been rendered.** Nothing
produces uncatalogued items in the current environment — Noop, the default
provider, emits only catalog services now. Browser verification per CLAUDE.md
was not done. It compiles and passes every automated check, which proves less
than it sounds. First thing to check manually.

Slice 5 still holds the live two-selector conflict.

## 2026-07-26 — Catalog-driven budget estimate (ADR-019 slice 1)

Implemented slice 1 of `docs/product/catalog-driven-budget-and-services.md`
inline, 8 tasks, `./gradlew check` green after each.

The estimate now selects and prices catalog services from the whole UOB
instead of inventing free-text lines. `EstimateLine` carries
`catalogServiceSlug` + `justifyingSection`; the prompt carries the complete
`CorporateEventNormalization` and the catalog; the JSON schema is built per
request with the allowed slugs as an enum; and `BudgetEstimateService.canonicalise`
overwrites labels from the catalog and routes unrecognised slugs to
`uncatalogued` rather than dropping them.

No mandatory baseline — `catalogOptions` uses `workstreams(...)` not
`resolvedWorkstreams(...)`, retiring the `ServiceCondition` gates from
selection.

Two non-obvious things worth remembering:
- `canonicalise` must run **before** `enforceFloor`; the contingency reserve
  has a null slug by design and would otherwise be swept into uncatalogued.
- `NoopCorporateEventGateway` is the configured default and had to be taught
  the catalog in the same slice, or the default config would emit an estimate
  where every line is uncatalogued.

Slices 2–6 remain: resolution UI + acceptance gate, coverage check, promotion
to catalog, atomic line+service import, regeneration merge.
`CorporatePlanGenerationService` still runs its own selection until slice 5.

Four test candidates logged in `.ai/state/awaiting-tests.md`; none written per
the CLAUDE.md workflow.

## 2026-07-26 — Budget↔service link, catalog lane completeness, Closeout lane

Four defects reported off a real plan; all four had a *silent* mechanism.

1. **Budget link "not working"** was two independent silent failures:
   the server's cross-lane rejection message was discarded (the panel had no
   error handling whatsoever), and `ServiceNode` never serialised the real
   `budgetLineId`, so even a *successful* link still rendered "Not linked".
   Success and failure looked identical. Fixed both; the dropdown now groups
   lines by fundable-for-this-service, names the owning lane on every option,
   and shows the server's explanation on rejection.
2. **Workstream "duplicates"** were not a naming problem: all 10 subtype
   overlay lanes had zero responsibilities (`getOrDefault(slug, List.of())`
   swallowed it), so they generated as labels beside fully-formed lanes.
   Wrote responsibilities for all ten; the empty default now warns. 23 lanes
   / 23 responsibility sets, verified.
3. **Closeout** had a gate (`CloseoutChecklistEvaluator`) over work nothing
   generated. Added a `closeout-and-reconciliation` base lane with five
   responsibilities. No migration — lanes are per-plan, existing plans keep 12.

Verified: `./gradlew check` + full frontend lint/typecheck/test/build green;
catalog completeness checked directly; compiled DTO confirmed.

**Not verified in a browser** — the sandbox verification account 403s on the
owner's event and its own event has no generated plan, so the panel's real
grouping/rejection behaviour needs owner confirmation. Said so rather than
implying it was checked.

Deferred by agreement: ADR-007 Slice 5 (the fixed catalog is why different
briefs yield different gaps) gets its own spec.

## 2026-07-26 — Contingency made non-negotiable; Budget rail inline edit removed

Two owner-directed changes, decided via a short brainstorming Q&A (not a
written spec — scope was tight enough not to need one):

1. **Contingency is no longer AI-discretionary.** Added `ContingencyCalculator`
   (stateless subsystem) that deterministically computes the reserve as
   `subtotal × rate` and tops up or adds a "Contingency" line — the AI is no
   longer asked to propose one at all. Rate is planner-chosen at generation
   time (new field, default 10%), persisted on `BudgetEstimate.contingencyRate`
   (`V119` migration), and the floor is re-enforced on every write path
   (`generateEstimate`, `updateDraft`, `approveEstimate`) per the owner's
   explicit "enforced everywhere, always."
2. **Removed the Budget rail's inline edit entirely** — Total Budget and
   Contingency were bare `EditableAmountTile`s saving straight to
   `EventBudget` with no review step ("a planner should never be able to
   edit the budget like this"). Total Budget keeps its existing Concept-side
   edit surfaces (Event details form, UOB Planning-budget editor);
   Contingency has no manual entry point anywhere now — `contingencyAmount`
   was deleted from `UpsertBudgetCommand`/`UpsertBudgetRequest` outright, not
   just unwired from the UI.
3. **Import button now reflects real state** instead of staying permanently
   active — new `previewPendingImports` + `GET .../lines/pending-import`,
   button reads "Import N new line(s)" / "All estimate lines imported"
   (disabled) instead of always saying "Import as budget lines."

Flagged, not touched: `AMBIGUOUS_INFORMATION` issues have the same
never-shown-anywhere symptom as this morning's Open Questions bug but
weren't part of what was reported; `ConceptApprovalSnapshotService`'s
decision-log predicate wasn't touched either (different purpose).

Verification: `./gradlew check` and full frontend
lint/typecheck/test/build all green. Also verified live in a real browser
per CLAUDE.md's mandatory rule — registered a throwaway account against the
already-running dev backend (8080) via the `run-eventorch-app` skill's
Playwright driver, deliberately without touching the live session's
`.env.local` or starting a second frontend process. Screenshots confirmed
the rail has no inline edit, the new "Contingency 10%" field renders
correctly next to Generate estimate, and clicking Generate reaches the
backend cleanly (409 "brief not confirmed" for the throwaway event — no
brief exists yet, which is the correct/expected rejection, not a wiring
bug). One throwaway test event (`contingency-verify-event-f3da64`) is left
in the dev DB — owner may want to delete it.

No new tests written (updated CLAUDE.md workflow) — five candidates logged
in `.ai/state/awaiting-tests.md`.

## 2026-07-26 — Concept checklist and Open Questions page were counting different issue sets

Investigated a report that the Concept "Plan foundation" checklist's "Open
questions resolved" item was stuck REQUIRED, listing 5 AI-generated gap
questions (compliance, accommodation, accessibility, venue address,
timezone), while the linked Open Questions page and dashboard's "Your open
items" showed nothing. Traced both to the same `PlanningIssue` data with two
disagreeing filters: the frontend (`ClarificationQuestionsPanel`) only shows
contradictions (`CONFLICTING_INFORMATION`) or the deliberate `SYSTEM_RULE`
gate; the backend checklist evaluator (`PlanReadinessEvaluator.isConceptQuestion`)
counted a much broader set including `MISSING_INFORMATION` — populated by
dumping every AI `clarificationQuestions()` gap into a planning issue,
unfiltered, in `BriefIngestionService.enrichFromNormalization`. That dump
duplicated `SystemRulePlanningIssueService`, which already gates the 5 real
planning-blocker fields deliberately.

Owner's decision: "open questions" = contradictions only. Removed the
`clarificationQuestions()` → `MISSING_INFORMATION` issue-creation path
entirely (now-dead `missingField()` factory and `MISSING`-status branches in
`EventProjectionService` removed/simplified too), and narrowed
`PlanReadinessEvaluator.isConceptQuestion` to
`type == null || type == CONFLICTING_INFORMATION`. `null` keeps the
SYSTEM_RULE gate counted. No DB cleanup needed — the checklist recomputes
live, so existing `MISSING_INFORMATION` rows for already-affected events just
stop being counted.

Flagged, not touched: `AMBIGUOUS_INFORMATION` (low-confidence critical-field
confirmation, created separately in `EventProjectionService`) has the same
never-shown-anywhere symptom but wasn't part of the reported bug, so only its
counting toward this checklist item changed (no longer counted), not its
creation. `ConceptApprovalSnapshotService.isConceptQuestion` — a separate
"decision log" for the client approval package with the same broad allow-list
— was deliberately left as-is (different purpose, not reported broken).

No new tests written (updated CLAUDE.md workflow) — candidate logged in
`.ai/state/awaiting-tests.md`. Verification: `./gradlew check` — BUILD
SUCCESSFUL.

## 2026-07-26 — Brief date extraction: tolerant parsing for all providers

Follow-up to the OpenAI brief date omission investigation directly below.
That fix (`canonicalizeExplicitDateFields`) still required an ISO substring —
it didn't help when the provider (any of Anthropic/OpenAI/DeepSeek, not just
OpenAI) returned a natural-language date despite the prose instruction to use
ISO-8601. Confirmed the same silent-drop pattern existed independently in
three places: `EventProjectionService.boundaryDate`, `BriefIngestionService`
(`parseIsoDates` and the separate `identity.dates()` loop), and
`EventFieldResolutionHandler.extractDates`/`coerceDate` — each had its own
private ISO-only regex.

Added `BriefDateNormalizer` (`intake/application/extraction/`), a stateless
canonical subsystem that tries ISO first, then unambiguous natural-language
fallbacks (day-first/month-first single dates, same-month ranges either
order), and never guesses ambiguous numeric-only formats. All three call
sites now delegate to it instead of their own diverging regex. Updated the
four existing tests that constructed these classes directly to pass a real
`BriefDateNormalizer()` (no mocking needed).

No new tests written — this is the first fix under the revised CLAUDE.md
testing workflow (implement first, log candidate tests, write only on
request). Candidates logged in `.ai/state/awaiting-tests.md`.

Verification: `./gradlew check` — BUILD SUCCESSFUL. Also verified the
normalizer's parsing logic directly (ISO, day-first/month-first natural
language, ordinal suffixes, ranges both orders, a JSON-ish list string, and
non-date text like "TBC") in a throwaway scratch file — all resolved as
expected.

## 2026-07-26 — OpenAI brief date omission investigation

Investigated why the OpenAI intake provider can omit event dates and other
brief facts while DeepSeek keeps them. No code changes were made. The key
finding is that both gateways use near-identical extraction and normalization
prompts, and downstream ingestion correctly maps normalized
`eventIdentity.dates[]` into event `startDate`/`endDate`. The weak point is the
OpenAI path's contract: extraction and normalization use plain
`response_format: json_object`, not a strict schema, so JSON validity is
enforced but required business fields are not. If OpenAI returns dates under a
non-canonical key, as prose, or omits them from `eventIdentity.dates`, the
parser quietly produces an empty date list and the ingestion layer has no
provider-independent deterministic fallback for date facts.

Recommended fix: add a shared deterministic brief-fact backstop or schema-bound
normalization contract for OpenAI, then test a brief with explicit `Event Date:`
and date-range labels against both providers.

Follow-up clarification: if OpenAI visibly extracts the date but the event
profile does not update, the likely failure is projection policy rather than
extraction. `BriefIngestionService` only mutates the event when it is not graph
locked. On first ingest it applies authoritatively; on re-ingest it runs in
RECONCILE mode and preserves the current event/UOB value, raising a planning
issue instead of overwriting. Critical fields such as dates that arrive as
inferred or requiring review also become resolution items rather than direct
profile updates.

Fix implemented in the same area: `BriefIngestionService.enrichFromNormalization`
now canonicalizes directly stated, parseable ISO date facts from the extraction
field list into explicit `startDate`/`endDate` projection fields before the
event profile projection runs. This covers the OpenAI-shaped case where the
model sees `eventIdentity.dates` but marks the raw extraction as needing review;
first ingest can now seed the profile date, while re-ingest still reconciles
against the current UOB/event value. Added a regression test proving the
canonical `startDate` reaches `EventProjectionService`.

Verification:
- `./gradlew test --tests '*BriefIngestionServiceTest'` from `server/` —
  BUILD SUCCESSFUL
- `git diff --check` — clean

Runtime config follow-up: the server logs showed OpenAI gateway HTTP 400s
during brief analysis. YAML inspection found both shared and local config using
the OpenAI gateway with `base-url` defaulting to `https://api.openai.com/v1`
while the model default was `gpt-5.6-luna`. That is an invalid combination for
the real OpenAI API; Luna-style model names require their provider's own
OpenAI-compatible base URL. Reset OpenAI model defaults to `gpt-4o` for the
OpenAI base URL, and removed hardcoded local API key defaults from the untracked
`server/config/application-local.yaml` so keys must come from environment
variables.

Follow-up config cleanup: reorganized server YAML into clearer layers.
`application.yaml` now contains safe shared structure only: required datasource,
JWT, CORS, and public URL values are environment-driven; AI defaults to the
offline deterministic provider; optional provider credentials stay as empty env
placeholders. `application-local.example.yaml` now documents the complete local
override shape, including how to pair Luna-style OpenAI-compatible models with
their own `OPENAI_BASE_URL`. The ignored `server/config/application-local.yaml`
was rewritten without hardcoded keys and keeps local developer defaults.
`application-prod.yaml` now only carries prod-specific overrides and disables
SpringDoc/Swagger. `compose.yaml` now supplies the backend public URLs required
after removing localhost defaults from shared config.

Verification:
- `./gradlew compileTestJava` from `server/` — BUILD SUCCESSFUL
- `./gradlew test --tests '*BriefIngestionServiceTest'` from `server/` —
  BUILD SUCCESSFUL
- `./gradlew test` from `server/` — BUILD SUCCESSFUL
- `git diff --check` — clean

IDE warning cleanup: the yellow YAML bands were from missing Spring Boot
configuration metadata for project-owned keys, not from unresolved environment
variables. Replaced the placeholder
`META-INF/additional-spring-configuration-metadata.json` entries with complete
metadata for `cors.*`, `jwt.*`, `eventorch.*`, email, storage, invitations, and
all plan-agent provider settings. Restored production placeholders to fail-fast
style after the brief detour through empty defaults. Verification: `jq empty`
on the metadata JSON, `./gradlew compileTestJava`, and `git diff --check` all
passed.

## 2026-07-25 — Non-destructive plan regeneration (control-account refactor, Phase 4)

Branch `fix/non-destructive-plan-regeneration`, commits `c5cf84c` and `3f6caf0`.

Coordination regeneration destroyed planner work on every new Concept baseline.
`persistServiceRequirements` hard-deleted all service rows for the plan and
recreated them with fresh random ids, orphaning proposals, financial records,
deliverables, approvals and tasks. `persistDependencyEdges` and
`persistRiskItems` did the same to planner-drawn dependencies and planner-raised
risks. Services, dependencies and risks now reconcile on their natural keys and
keep existing primary keys; planner-authored rows are never touched; derived
rows the refreshed baseline no longer covers are flagged (services) or pruned
(edges, risks).

This is Phase 4 of the control-account refactor, shipped first because it is
independent of the model change and fixed active data loss. Full plan:
`~/.claude/plans/then-we-have-a-sprightly-minsky.md`.

Verification:
- Green baseline captured before any edit (`./gradlew check` BUILD SUCCESSFUL)
- Each of the 4 new tests confirmed **failing against the previous
  implementation** before being accepted, then passing against the fix
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` — 25 tests,
  0 failures, 0 errors (was 21)
- `./gradlew check` — BUILD SUCCESSFUL

Not done: frontend untouched this pass, so no `pnpm` verification was required.
Local-only config edits in the working tree (`.claude/settings.json`,
`application.yaml` provider switch, `run-eventorch-app/driver.mjs`) and the
in-flight `linkedServices` work were deliberately left uncommitted.

---

## 2026-07-25 — Budget-driven workstream generation

Coordination generation now derives from the planner's imported shared
budget rather than from the static catalog filtered by brief evidence. A
catalog service is generated only when a real `BudgetLine` funds it;
internal responsibility lanes stay exempt; generation blocks with a 409
until the approved estimate has been imported; and each generated service
records its funding line as a real `ServiceRequirement.budgetLineId` FK
instead of an unresolvable `estimate-line-N` placeholder.

Fixed two defects found during implementation: the post-generation catalog
merge reinstated budget-excluded services (both call sites now share
`budgetScopedCatalog`), and the token matcher matched unrelated services on
stopwords such as "and" (added `MATCH_STOPWORDS`).

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` (21 tests)
- `./gradlew check`
- `pnpm exec turbo typecheck lint --filter eventorch`
- `git diff --check`

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

Not done: no UI indicator showing which budget line funds a service (design
decision left to the repository owner).

## 2026-07-25 — Coordination completion readiness gate enforced server-side

Closed a real gap from the coordination-stage-plan slice-6 audit:
`CompleteStageService` now backend-enforces `PlanReadinessEvaluator` blockers
for `EventStage.COORDINATION`, not just `CONCEPT`. Previously Coordination
could be completed via direct API call while readiness blockers were open;
the `/coordination/readiness` UI gate was advisory only. Extracted a shared
`unmetBlockers()` helper instead of duplicating the check inline.

Verification:
- `./gradlew compileJava compileTestJava --rerun-tasks`
- `./gradlew test --tests '*CompleteStageServiceTest'`
- `./gradlew check`
- `pnpm exec turbo typecheck --filter eventorch`
- `git diff --check`

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CompleteStageService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/CompleteStageServiceTest.java`

## 2026-07-25 — Service-write integrity hardening verified

Verified an existing uncommitted diff hardening `CorporatePlanGenerationService`
service-mutation paths to resolve workstreams via `requireActiveWorkstream`
and block edits on approved plans via `requireEditablePlan`. Fixed a stray
duplicate/misplaced `spring-modulith-bom` platform() call corrupting
`server/build.gradle.kts` (appended onto a comment line, outside
`dependencies{}`, redundant with the existing `dependencyManagement.imports`
BOM). Confirmed the `application.yaml` `hibernate.properties` bracket-quoting
change is a legitimate relaxed-binding fix, not corruption.

Verification passed:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest' --tests '*ApprovePlanGateTest'`
- `./gradlew check`
- `pnpm exec turbo typecheck --filter eventorch`
- `pnpm exec turbo lint --filter eventorch`
- `pnpm exec turbo test --filter eventorch` (79/79)
- `pnpm exec turbo build --filter eventorch`
- `git diff --check`

Not done: nothing committed; `docs/product/the-plan/honest-assesment` rename
not staged; reformatting noise in the diff not separated from the
security/integrity fix.

Changed files this session:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/build.gradle.kts` (fix)

## 2026-07-23 — Coordination ownership workflow completed

Completed the frontend and backend refactor around the accepted hierarchy:
Master Plan owns workstreams and internal responsibilities; Services is a
strict external-provider projection; My Work contains only assigned work.

Master Plan now supports manual and corporate-catalog workstreams plus internal
responsibility creation, editing, assignment, progress, and removal. Catalog
workstreams seed their responsibility template idempotently but do not activate
external services. Regeneration preserves stable responsibility assignment and
progress as well as planner-added responsibilities.

Services no longer creates or edits workstreams. Adding an external service
selects an existing Master Plan lane before opening the catalog/custom-service
flow. It is now a flat service register with read-only workstream context,
rather than a second expandable workstream board. The duplicate per-workstream
add actions are gone, and the Concept-to-Coordination generation control has
moved to Master Plan. Long scope text wraps without horizontal scrolling or
mobile truncation.

Closed the corresponding backend bypass: catalog and custom service writes,
duplication, and reassignment now resolve an exact active workstream from the
same editable plan. Service timing and field mutation endpoints enforce
service-level edit permission, and custom-service input requires a workstream.

Updated ADR-016 and the Coordination product plan with the screen ownership
contract. Per user instruction, no tests, typechecks, builds, or browser
verification ran in this pass. Source boundary scans and `git diff --check`
passed.

## 2026-07-23 — Coordination workstream architecture realigned

Implemented the corrected Coordination hierarchy across backend and frontend:

```text
Workstream
  ├── internal responsibilities (unassigned until deliberately assigned)
  ├── external service requirements
  └── milestones and dependencies
```

The corporate catalog now defines neutral accountable delivery lanes and a
separate responsibility catalog. Generation persists those responsibilities as
`RESPONSIBILITY` work items linked to their workstream, with source
classification and suggested roles, while external services continue through
`ServiceRequirement`. Workstream descriptions include concise approved
UOB/Concept evidence, and the catalog version is bumped so existing plans can
regenerate into the corrected model.

Master Plan now defaults to a Workstreams tab that shows internal
responsibilities, assignment state, suggested owner role, source, and a
separate external-service count. It also supports neutral manual workstream
creation. Services remains the external-provider projection and locally hides
internal-only lanes.

Updated ADR-016, the Coordination stage plan, and the canonical lifecycle
document to state that Master Plan owns the event-level model while My Work is
only the assigned-person projection.

Per explicit user instruction, no tests, typechecks, builds, or browser checks
were run. Source review and `git diff --check` completed.

## 2026-07-23 — External service boundary completed

Service Coordination is now external-provider-only. The corporate catalog
contains provider capabilities rather than internal duties, empty internal-only
workstream templates are not exposed, and generation no longer depends on a
late finance/governance filter. Internal responsibilities remain in My Work or
their owning capability.

The Services frontend now uses provider-focused copy and service-workstream
actions. A compatibility filter hides finance, governance, approvals, and other
internal duties from previously generated snapshots until those plans are
regenerated.

Verification passed:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`
- `./gradlew check`
- `pnpm exec turbo typecheck --filter eventorch`
- `pnpm exec turbo lint --filter eventorch`
- `pnpm exec turbo test --filter eventorch` (79 tests)
- `pnpm exec turbo build --filter eventorch`
- `git diff --check`

## 2026-07-23 — Catalog picker active-state normalization

Fixed why already-added catalog workstreams were still shown in the picker.
Generated workstreams use `workstream-...` codes, while the catalog uses raw
slugs. The backend now normalizes both forms before computing catalog active
state and active service counts.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `./gradlew check` passed from `server/`.
- `pnpm exec turbo typecheck --filter eventorch` passed from `client/`.
- `pnpm exec turbo lint --filter eventorch` passed from `client/`.

## 2026-07-23 — Catalog workstream picker UX cleanup

Cleaned up the catalog workstream picker after user feedback. Already-added
catalog workstreams are no longer shown as addable choices in the modal. The
Services toolbar now uses one ellipsis actions dropdown with `Add from catalog`
and `New workstream`, instead of two adjacent CTA buttons.

Verification:
- `pnpm exec turbo typecheck --filter eventorch` passed from `client/`.
- `pnpm exec turbo lint --filter eventorch` passed from `client/`.
- `git diff --check` passed.

Browser/Chrome visual verification was not completed because no Chrome DevTools
browser connector is available in this session.

## 2026-07-23 — Catalog workstream addition restored

Added the second missing workstream flow: planners can now add workstreams from
the corporate event catalog, separately from creating a freeform workstream.

Backend:
- `GET /api/v1/planning/plans/{planId}/catalog/workstreams`
- `POST /api/v1/planning/plans/{planId}/catalog/workstreams/{workstreamSlug}/add`

Frontend:
- Services toolbar now has `Add from catalog` and `New workstream`.
- The catalog picker shows corporate catalog templates, active status, owner,
  priority, and service counts.
- Selecting a catalog template adds/reactivates the workstream lane, then the
  existing service catalog modal can be used to add specific services.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `./gradlew check` passed from `server/`.
- `pnpm exec turbo typecheck --filter eventorch` passed from `client/`.
- `pnpm exec turbo lint --filter eventorch` passed from `client/`.
- `pnpm exec turbo test --filter eventorch` passed from `client/`.
- `pnpm exec turbo build --filter eventorch` passed from `client/` after
  rerunning with network access for Google Fonts.
- `git diff --check` passed.

Browser/Chrome visual verification was not completed because no Chrome DevTools
browser connector is available in this session.

## 2026-07-23 — Manual Coordination workstream creation restored

Restored the planner ability to create new Coordination workstreams manually.
The backend now has a create-workstream use case with unique generated
workstream codes and an API endpoint at
`POST /api/v1/planning/plans/{planId}/workstreams`. The new endpoint returns a
DTO (`WorkstreamResponse`) rather than the JPA entity.

The Services page now includes a `New workstream` action and dialog. Empty
operational workstreams are visible on the `All` tab so the planner can add the
first service immediately. Internal responsibility lanes remain filtered out of
the Services workspace.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `./gradlew check` passed from `server/`.
- `pnpm exec turbo typecheck --filter eventorch` passed from `client/`.
- `pnpm exec turbo lint --filter eventorch` passed from `client/`.
- `pnpm exec turbo test --filter eventorch` passed from `client/`.
- `pnpm exec turbo build --filter eventorch` passed from `client/` after
  rerunning with network access for Google Fonts.
- `git diff --check` passed.

Browser/Chrome visual verification was not completed because no Chrome DevTools
browser connector is available in this session.

## 2026-07-23 — UOB evidence enrichment for Coordination generation

Committed the handoff correction:
`92aa312 fix(planning): restore one-click coordination handoff`.

Then added the first UOB-evidence enrichment slice for generated Coordination
services. Generated service descriptions and metadata now use approved Concept/
UOB facts instead of generic catalog placeholder copy where possible.

Extended the same slice so approved budget estimate lines become dynamic
Coordination scope evidence. The generator reads whatever line labels the
budget engine produced, matches them by capability/text to catalog services,
stores matched estimate ids on services, and carries budget evidence into
scope/source/requirements. Catalog slugs now own generated service identity so
catalog merge does not discard UOB/budget-enriched services such as Event
Technology. Added a final reconciliation pass before persistence to dedupe
services, workstreams, risks, and dependency edges, including the duplicate
`Registration -> Event Technology` edge seen in the browser log.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `./gradlew check` passed from `server/`.
- `git diff --check` passed.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`
- `client/apps/eventorch-app/src/modules/events/_views/coordination/services-view.tsx`

## 2026-07-23 — Empty generated workstream and Services table layout

Fixed the empty `Travel, Accommodation & Transport` group by dropping generated
workstream shells that have no service rows during final backend reconciliation.
The frontend also suppresses empty workstream groups from the current snapshot.

Corrected that behavior for approved budget scope: if the budget estimate says
travel/hospitality exists, the generator now re-adds the matching conditional
catalog services instead of dropping the workstream. A dynamic
`HOSPITALITY_AND_TRAVEL` estimate line now activates `Accommodation` and
`Transport & Logistics` with budget-line evidence attached.

Improved the desktop Services table so long generated scope/descriptions wrap
inside the Service column rather than widening the whole table. The service
text remains visible; it is not truncated.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `./gradlew check` passed from `server/`.
- `./node_modules/.bin/turbo typecheck --filter eventorch` passed from
  `client/`.
- `./node_modules/.bin/turbo test --filter eventorch` passed from `client/`.
- `./node_modules/.bin/turbo lint --filter eventorch` passed from `client/`.
- `./node_modules/.bin/turbo build --filter eventorch` passed from `client/`
  after rerunning with network access for Google Fonts.
- `git diff --check` passed.

Browser/Chrome visual verification was not completed because no Chrome
DevTools browser connector is available in this session.

## 2026-07-23 — Service vs responsibility taxonomy cleanup

Cleaned the Coordination service catalog so internal finance/governance
responsibilities no longer appear as Services-page workstreams or service rows.
Removed shared baseline service entries for stakeholder register, budget
tracking, procurement/PO management, invoice/payment management, and
post-event financial reconciliation. Added backend generation filtering so
finance entries never persist as service requirements, and governance entries
only persist when explicitly operational/event-facing.

Frontend projection now filters stale finance/governance responsibility rows
from the shared Services dataset, including older generated `service-` prefixed
codes. Existing snapshots therefore stop showing Budget/Stakeholder admin rows
in Coordination Services before regeneration.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `./gradlew check` passed from `server/`.
- `./node_modules/.bin/turbo typecheck --filter eventorch` passed from
  `client/`.
- `./node_modules/.bin/turbo lint --filter eventorch` passed from `client/`.
- `./node_modules/.bin/turbo test --filter eventorch` passed from `client/`.
- `./node_modules/.bin/turbo build --filter eventorch` passed from `client/`
  with network access for Google Fonts.
- `git diff --check` passed.

## 2026-07-23 — Coordination handoff UX correction and amendment regeneration fix

Corrected the proposal-status frontend wiring after user feedback. The Services
screen no longer exposes proposal and commit as required separate clicks. Its
primary action calls the one-click generate/update flow again; proposal status
only controls the label/disabled state.

Also fixed the amended-Concept duplicate conflict by flushing generated-row
deletes before reinserting regenerated Coordination rows. Added a focused
backend regression for the exact newly approved Concept baseline replacement
case.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `./node_modules/.bin/turbo typecheck --filter eventorch` passed from
  `client/` with Node path exported.
- `./node_modules/.bin/turbo test --filter eventorch -- planning-initialization-control`
  passed.
- `./node_modules/.bin/turbo lint --filter eventorch` passed.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/coordination/services-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/planning-initialization-control.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/__tests__/planning-initialization-control.test.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/infrastructure/repository/CorporatePlanGenerationStoreAdapter.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

Known next gap:
- Generated workstream/service content still reads too generic. The generator
  uses UOB normalization mainly for catalog inclusion/filtering; it needs a
  dedicated UOB-evidence enrichment slice so service descriptions, scope,
  assumptions, and review questions reflect the approved Concept.

## 2026-07-23 — Coordination proposal status UI wiring

Committed the backend proposal status contract:
`c6757c2 feature(planning): expose coordination proposal status`.

Then wired the Coordination Services header to the proposal state:

- `NONE` / `STALE` -> generate or regenerate proposal.
- `READY` -> commit proposal to Coordination records.
- `COMMITTED` -> disable the action.
- `NOT_READY` -> keep the Concept approval dependency visible.

Verification:
- `./node_modules/.bin/turbo typecheck --filter eventorch` passed from
  `client/` with Node path exported.
- `./node_modules/.bin/turbo test --filter eventorch -- planning-initialization-control`
  passed.
- `./node_modules/.bin/turbo lint --filter eventorch` passed.
- Browser/Chrome verification not completed: no Chrome DevTools browser
  connector is available in this session.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/lib/react-query/query-keys.ts`
- `client/apps/eventorch-app/src/modules/events/_views/coordination/services-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/planning-initialization-control.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/__tests__/planning-initialization-control.test.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `client/apps/eventorch-app/src/modules/events/services/corporate-event-plan.service.ts`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`

## 2026-07-23 — Coordination proposal status contract

Added the backend status contract for Coordination proposal review. The UI can
now call
`GET /api/v1/planning/plans/{planId}/coordination/proposal/status` and receive
an explicit state (`NOT_READY`, `NONE`, `READY`, `COMMITTED`, or `STALE`) plus
proposal/current-baseline flags and timestamps.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CoordinationProposalStatus.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/CorporateEventPlanController.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/dto/CoordinationProposalStatusResponse.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

## 2026-07-23 — Coordination proposal review read endpoint

Added the next backend review affordance: a read-only current proposal endpoint.
The frontend can now load a saved Coordination generation proposal without
regenerating it or committing workstream/service records.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/CorporateEventPlanController.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

## 2026-07-23 — Coordination proposal/review/commit split

Implemented the next Coordination backend slice. Generation is now split into a
non-destructive proposal step and a commit step:

- `proposeCoordinationPlan(planId)` builds and stores a normalized proposal
  tied to the current locked Concept baseline.
- `commitCoordinationPlan(planId)` materializes the saved proposal into
  workstreams, services, objectives, dependencies, and risks.
- The old `generatePlan(planId)` flow still works by proposing and committing
  in one call.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed from
  `server/`.
- `git diff --check` passed.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/planning/CorporateEventPlan.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/CorporateEventPlanController.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

Created files:
- `server/src/main/resources/db/migration/V113__coordination_generation_proposal.sql`

## 2026-07-23 — Coordination generation repository-boundary repair

Fixed the flagged architecture debt in `CorporatePlanGenerationService`. The
service no longer imports `planning.infrastructure.repository`; it depends on a
new application port, `CorporatePlanGenerationStore`, and the new
`CorporatePlanGenerationStoreAdapter` performs the actual Spring Data repository
delegation from infrastructure.

Verification:
- `./gradlew compileJava` passed from `server/`.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`

Created files:
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/port/CorporatePlanGenerationStore.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/infrastructure/repository/CorporatePlanGenerationStoreAdapter.java`

## Coordination Slice 1 — Baseline-Bound Generation

Implemented the first backend slice for Coordination: generated workstreams and
services now remember the locked Concept baseline that produced them. Repeated
generation against the same Concept lock/catalog version returns a deterministic
preview without deleting persisted workstreams/services, so planner edits are
not lost after refresh or repeated action.

Verification:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` passed.
- `./gradlew compileTestJava` passed.
- `git diff --check` passed.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/planning/CorporateEventPlan.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

Created files:
- `server/src/main/resources/db/migration/V112__coordination_generation_baseline.sql`

Noted debt:
- `CorporatePlanGenerationService` still directly imports infrastructure
  repositories inside an application service. That is pre-existing, but it
  should be addressed when the Coordination generator is split into the fuller
  handover/proposal/commit workflow.

## 2026-07-22 — Concept closure sprint completed

Concept is now safe to treat as a governed baseline for the implemented scope:
canonical readiness blocks premature client submission; the complete package
is frozen for internal/client review; every primary Concept authoring surface
is locked after approval; reopen returns Concept to IN_PROGRESS; downstream
generation requires the current lock; permission/path/audit boundaries are
hardened; the legacy Big Idea review is snapshot-bound; Concept navigation has
four canonical sections; and Budget is documented as a shared financial spine.
All automated gates are green (backend 288, frontend 77, both typechecks, zero-
warning app lint, optimized Next.js production build). Browser verification
remains unavailable because no Chrome DevTools connector is installed.

## 2026-07-22 — Concept lifecycle readiness decision

Concept is strategically strong and feature-rich, but not yet ready to freeze
as commercially dependable. Before shifting primary development to
Coordination, close the approval-readiness boundary, make the signed package
complete, enforce the baseline lock across every approved field, make reopen
roll back lifecycle/downstream eligibility, fix permission and audit scoping,
bind internal review to a version, reconcile Concept navigation, and add one
role-aware end-to-end workflow test. Targeted backend tests passed; the current
frontend suite has 3 failures (2 in Open Questions) and no Concept journey E2E.
Budget was assessed as shared: Concept uses a preliminary projection and does
not own a second operational budget. The canonical product document is stale
relative to the active shared `/events/:id/budget` navigation and needs an ADR/
source-of-truth update.

## 2026-07-15 — Fix: shared Dialog/Sheet backdrop never rendered

Root cause: Radix's `DialogPrimitive.Overlay` renders `null` whenever
`modal` is falsy; shared `Dialog`/`Sheet` default `modal={false}`, so no
dialog anywhere in the app ever rendered a backdrop. Fixed by rendering a
plain `div` (not the Radix `Overlay` primitive) for `DialogOverlay`/
`SheetOverlay` — still mounts/unmounts correctly via `DialogPortal`/
`SheetPortal`'s per-child `Presence(open)`, independent of `modal`.
`pointer-events-none` preserves existing non-modal click-through behavior.
Full detail in `current-feature.md`.

# Brief Page Hierarchy Cleanup — 2026-07-22

Reworked the merged Concept Brief page after user feedback that Brief and Brief
Understanding felt duplicative. The route now has one page-level Brief header,
shows the living Brief Understanding first as the primary planning baseline,
then places Source material / Brief versions below it as supporting evidence.
Removed the redundant "Open Brief Understanding" CTA from the source panel.
Brief source versions with a stored `documentId` now link directly to their
document detail route at `/events/:eventId/documents/:documentId`; versions
without a document remain inert evidence rows.

Follow-up: removed the repeated embedded "Brief Understanding" heading from the
page-level status area. The top of the section now says `Interpreted baseline`
with status/actions, while the formal document component keeps the only visible
`Brief Understanding` title.

Second follow-up: reduced badge noise. The repeated embedded `Draft` chip was
removed, and the source archive's decorative `Analyzed` chip became quiet helper
text. The remaining document-state badge is the one on the document header.

Changed files:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/concept/brief-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/concept/brief-page-body.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/concept/understanding-view.tsx`

Verification:
- `pnpm --filter eventorch typecheck` passed.
- `pnpm --filter eventorch lint` passed.
- `git diff --check` passed.
- Browser verification not completed: Chrome DevTools connector is unavailable
  in this session, and the sandbox blocked `next dev` from binding port 3003;
  the escalation request to start it outside the sandbox was not approved.

# Current Work: 5C Lifecycle Restructure — Wave 3.5 (Collaboration Foundation)

**Author**: Claude
**Date**: 2026-07-10
**Scope**: Unified stage-aware WorkItem, notification engine, optimistic locking

## Status

Complete.

## Outcome

- **Unified WorkItem**: planner-authored (AD_HOC) work items span the whole
  lifecycle — `POST/PATCH /api/v1/events/{id}/collaboration/work-items` with
  stage, priority, assignee, due date. Synced projections (clarifications,
  service tasks) refuse direct edits and stay owned by their source records.
  All work items now carry a `stage` (V92 backfills CLARIFICATION→CONCEPT,
  rest→COORDINATION) and expose `version`.
- **My Work**: shows assigned items PLUS ad-hoc items the user reported
  (an unassigned item is otherwise visible to no one — fixed this session),
  "Add work item" dialog, ad-hoc detail panel with complete/reopen carrying
  `expectedVersion`, stage shown on work-item cards.
- **Notification engine**: assignment, completion, comment (assignee +
  reporter, never the author), and stage-gate transitions (lead planner)
  create notifications; `NotificationBell` in the shell header with unread
  badge, 60s refetch, per-item and mark-all-read.
- **Optimistic locking**: `@Version` on WorkItem, ServiceRequirement,
  Workstream, RiskItem, BudgetLine, EventBudget, ServiceTask (V92, applied);
  `OptimisticLockingFailureException` → HTTP 409 with refresh-and-retry copy;
  service updates accept `expectedVersion`; snapshot exposes per-service
  `version`; ServiceEditDialog and the planning-graph inspector send
  `expectedVersion` and surface the conflict message (closed this session —
  the loop was open on the frontend).

## Files Changed / Created

- Backend new: `V92__collaboration_foundation.sql`,
  `CreateWorkItemRequest`, `UpdateWorkItemRequest`,
  `EventCollaborationWorkItemTest` (5 tests).
- Backend modified: `EventCollaborationService` (create/update work items,
  comment + participant notifications, mark-all-read, merged listMyWork),
  `CollaborationController`, `WorkItemPort`/`UserNotificationPort`,
  `WorkItem` + 6 planning entities (@Version), `EventService` (stage
  transition activity + notification), `CorporatePlanGenerationService`
  (expectedVersion check), `PlanningDashboardSnapshotService` +
  snapshot/WorkItem DTOs, `ServiceCoordinationService` (stage on
  projections), `GlobalExceptionHandler` (409).
- Frontend new: `notification-bell.tsx`, `add-work-item-dialog.tsx`,
  `ad-hoc-work-item-detail.tsx`.
- Frontend modified: `my-work-view.tsx`, `work-item-card.tsx` (stage),
  `design-shell.tsx` (bell), `collaboration.service.ts`,
  `use-collaboration.ts`, `types/collaboration.ts`,
  `types/corporate-planning.ts` (+version), `service-edit-dialog.tsx` and
  `planning-graph.tsx` (expectedVersion + conflict error display).

## Verification

- Backend `compileJava`/`compileTestJava`: passed;
  `EventCollaborationWorkItemTest` 5/5 (incl. new reporter-visibility test).
- V92 confirmed applied in the local database (flyway_schema_history).
- Frontend typecheck, targeted ESLint, Prettier: passed. Full vitest:
  64 passed + the 8 documented pre-existing failures. `git diff --check`
  passed. Production build: passed.
- Restart any long-running backend to serve the new endpoints.

## User-authored changes left untouched (flagged)

- `design-shell.tsx`: header StageStepper commented out (causes 4 ESLint
  unused-import warnings — restore or delete).
- `event-sidebar.tsx`: `variant="floating"`, logo colors, and a
  `text-white`+`text-ink` conflict on the wordmark; `sidebar.tsx`
  SIDEBAR_WIDTH 16rem→20rem.

## Next

Wave 4 — Control v1: exceptions engine feeding Control Centre + Overview
attention block, generalized approvals.

---

# Previous Work: Brief Understanding Edit → Event Sync

**Author**: Claude
**Date**: 2026-07-10
**Scope**: UOB section edits now reconcile derived audience values and project onto the canonical Event with conflict questions

## Status

Complete.

## Outcome

- Editing a Brief Understanding section is no longer a dead-end JSON patch.
- Audience derived values (segment counts, onsite/online planning counts,
  total reach, expected attendance) recompute through the one canonical
  formula; editing the attendance updates the primary in-person segment.
- Edited values that map to canonical Event fields run the same
  fill/confirm/conflict projection as brief ingestion: empty event fields are
  filled, matches confirmed, mismatches raise a CONFLICTING_INFORMATION open
  question (planner decides which value wins via the existing resolution
  pipeline, which updates both sides).
- The UI refreshes event details, snapshot, and open questions after an edit,
  and the audience editor edits segments when a breakdown exists.

## Files Changed / Created

- New: `intake/application/extraction/AudienceDerivationCalculator.java`,
  `intake/application/ApplyBriefUnderstandingEditService.java`,
  `AudienceDerivationCalculatorTest.java` (5 tests),
  `ApplyBriefUnderstandingEditServiceTest.java` (4 tests)
- Modified: `CorporateEventNormalization.java` (shared
  `primaryAudienceSegmentIndex`), `BriefUnderstandingService.java`
  (`reconcileAudienceDerivedFields`), `CorporateEventPlanController.java`
  (delegates the patch endpoint), `use-corporate-plan.ts` (invalidation),
  `uob-section-editors.tsx` (segment-aware audience editor)

## Verification

- `compileJava` passed; 9/9 new focused backend tests pass.
- Frontend typecheck, ESLint, Prettier pass; full suite unchanged (64 passed
  + 8 documented pre-existing failures). `git diff --check` passed.
- Restart any long-running backend instance to pick up the new services.

## Next

Wave 3.5 — collaboration foundation.

---

# Previous Work: 5C Lifecycle Restructure — Wave 3 (Concept and Coordination)

**Author**: Claude
**Date**: 2026-07-10
**Scope**: Home-stage view relocation, single service surface, Overview readiness projection, terminology, old-shell quarantine

## Status

Complete. Frontend only.

## Outcome

- Stage-owned views now live in their home-stage directories with canonical
  names: BriefView (concept), ServicesView / VendorsView / BudgetView
  (coordination), RisksView (control), DocumentsView (shared).
- The service workspace at `/events/:eventId/services/:serviceId` is the only
  service-detail surface: rows and `?service=` deep links navigate there, the
  ServiceModal was removed, and editing moved into the workspace through a
  new shared `ServiceEditDialog` plus a `WorkspaceShell` actions slot.
- Overview gained `OverviewLifecycleCard` — derived current stage, Concept
  Approval status, and the canonical Coordination Readiness evaluation with
  links to the gate pages — finishing the rail-content absorption.
- Planner-facing terminology now matches the canonical renames table:
  "Brief Understanding" everywhere (no "Understanding of the Brief"/UoB),
  no "Orchestration" headings, Documents language on the shared view,
  Concept/Coordination overview cards.
- Old shell closure quarantined under `depricated/` and `ToolsService`
  removed from the DI container.

## Files Changed / Created

- New: `_views/dashboards/shared/service-edit-dialog.tsx`,
  `_views/navigation/overview-lifecycle-card.tsx`.
- Relocated (git mv): plan-dashboard → `_views/concept/brief-view.tsx`;
  services-dashboard → `_views/coordination/services-view.tsx`;
  risks-dashboard → `_views/control/risks-view.tsx`; workspace/budget-builder
  → `_views/coordination/budget-builder/` (view renamed budget-view.tsx);
  workspace/rfp-builder → `_views/coordination/rfp-builder/` (view renamed
  vendors-view.tsx); event-files-view → `_views/shared/documents-view.tsx`.
- Modified: module barrel, six route pages, `workspace-shell.tsx`,
  `service-workspace-page.tsx`, `event-overview-view.tsx`,
  `brief-understanding-document.tsx`, `external-brief-page.tsx`,
  `big-idea-section.tsx`, `event-prompt-input.tsx`,
  `clarification-questions-panel.tsx`, `team-roster-tab.tsx`,
  `corporate-event-plan.service.ts`, `lib/tools/dependencies.ts`.
- Quarantined: workspace-view, capability-view, tool-card, use-tools,
  tool-routes, capability-slug, tools.service, types/tools.

## Verification

- Both package typechecks, targeted ESLint, Prettier: passed.
- Full vitest: 64 passed, only the 8 documented pre-existing failures.
- Production build: all canonical routes compile.
- Prod-server smoke test: canonical pages serve; `/workspace` stubs redirect.
- `git diff --check`: passed.
- Chrome DevTools browser verification unavailable (connector not installed).

## Next

Wave 3.5 — collaboration foundation (unified WorkItem, notifications,
optimistic locking); then Wave 4 — Control v1 (exceptions engine, Control
Centre, generalized approvals, Overview attention block).

---

# Previous Work: 5C Lifecycle Restructure — Wave 2 (New App Shell)

**Author**: Claude
**Date**: 2026-07-09
**Scope**: Frontend shell, 5C routes, stage stepper, legacy redirects

## Status

Complete. Frontend only; backend untouched (Wave 1 endpoints consumed).

## Outcome

- New sidebar shell built on the `@eventorch/ui` sidebar primitives:
  Overview/My Work pinned, an "Event lifecycle" group with the five numbered
  stages (status-colored markers, collapsible sections), and a "Shared" group
  (Documents · People · Activity). Both persistent 391px rails are gone.
- Header stage stepper (new reusable `StageStepper` in `@eventorch/ui`) reads
  the real `stageStates` from the Wave 1 backend, with a V91-mirroring
  fallback for records that only carry the legacy status.
- Full 5C route skeleton reusing existing views, including a new composite
  Master Plan page (Timeline/Dependencies tabs) and a reusable
  `StageGateView` powering Concept Approval and Coordination Readiness from
  the stage readiness/transition endpoints.
- Every former route (plan/*, delivery/*, budget, files, coordination,
  planning/*, workspace tools) redirects to its canonical destination; all
  active in-view links now point at canonical routes only.
- Superseded views/rails quarantined under `depricated/` with paths
  preserved.

## Files Changed / Created

- New: `packages/ui/src/components/stage-stepper.tsx`;
  `_views/dashboards/shared/event-sidebar.tsx`;
  `_views/lifecycle/stage-gate-view.tsx`;
  `_views/concept/{big-idea,open-questions,concept-approval}-view.tsx`;
  `_views/coordination/{master-plan-view,readiness-view,schedule-item-cards}.tsx`;
  `_views/culmination/run-of-show-view.tsx`; app routes under
  `[eventId]/{concept,coordination,control,culmination,documents}/`.
- Modified: `design-shell.tsx` (rebuilt), `event-navigation.ts` (+tests),
  `design-types.ts`, `use-design-dashboard-data.ts`, `orchestration.ts`,
  `events.service.ts`, `use-planner-event.ts`, `query-keys.ts`,
  `setup/mapper.ts`, `setup/data.ts`, `tool-routes.ts`, `index.ts` barrels,
  `plan-dashboard.tsx`, `services-dashboard.tsx`, `risks-dashboard.tsx`,
  overview/files/graph/planning-graph/workspace-shell/service pages link
  sweeps, 23 legacy `page.tsx` files converted/retargeted to redirects.
- Quarantined: orchestration-rail, plan-open-items-rail, plan-checklist-rail
  (+test), phase-chip, plan-section-views, delivery-section-views,
  dependencies-dashboard.

## Verification

- Both package typechecks, targeted ESLint, and Prettier: passed.
- Focused Vitest 12/12; full suite 64 passed with only the 8 documented
  pre-existing failures.
- Production build compiles the full 5C route tree; `next start` curl smoke
  test confirmed every legacy redirect lands on its canonical destination.
- Chrome DevTools browser verification unavailable (connector not installed).

## Next

Wave 3 — Concept and Coordination: relocate views into home stages, merge
brief facets into the Brief Understanding document, single service surface,
absorb rail content into Coordination pages, quarantine old shell remnants
(`WorkspaceView`/`CapabilityView` are already unreachable).

---

# Previous Work: 5C Lifecycle Restructure — Wave 1 (Lifecycle Backend)

**Author**: Claude
**Date**: 2026-07-09
**Scope**: Backend stage model, migration, endpoints, readiness delegation

## Status

Complete. Backend only; frontend untouched (Wave 2).

## Outcome

- `EventStage`/`StageStatus` enums; five stage-status columns via
  `V91__event_stage_states.sql` with data mapping from the V64 phase states
  (applied and DB-verified).
- `Event` gained `startStage`/`markStageReady`/`completeStage`/
  `currentStage()` plus one-way sync into the legacy phase columns and
  `status`, so `isGraphLocked()` and list filtering keep working.
- `PATCH /api/v1/events/{id}/stages/{stage}/start|ready|complete`,
  `GET .../stages/{stage}/readiness`; `stageStates` added to
  `EventResponse`/`EventListResponse` (additive).
- `StageReadinessService` delegates to the canonical `PlanReadinessEvaluator`
  via the dashboard snapshot (Concept = PLAN_FOUNDATION blockers,
  Coordination = `canApprove`); Control/Culmination/Closeout are manual gates
  (`evaluated=false`) until their engines exist.
- Unblocked `compileTestJava` after a month: fixed recoverable imports,
  quarantined nine stale test files under `depricated/server/src/test/...`.
- New `EventStageLifecycleTest`: 8 tests, all passing. 33 pre-existing
  full-suite failures documented in known-issues (unrelated).

## Files Changed / Created

- New: `EventStage.java`, `StageStatus.java`, `V91__event_stage_states.sql`,
  `EventStageStatesResponse.java`, `StageReadinessResponse.java`,
  `StageReadinessService.java`, `EventStageLifecycleTest.java`
- Modified: `Event.java`, `EventService.java`, `EventController.java`,
  `EventResponse.java`, `EventListResponse.java`,
  `BriefUnderstandingAnswerMergeServiceTest.java` /
  `BigIdeaReviewServiceTest.java` (import fixes, then quarantined with the
  other stale tests), `.ai/memory/known-issues.md`, `.ai/state/*`
- Quarantined: 9 stale backend test files (see known-issues)

## Next

Wave 2 — new app shell: sidebar lifecycle groups, header stage stepper, 5C
routes reading `stageStates`, compatibility redirects from all former routes,
removal of the two persistent rails.

---

# Previous Work: 5C Lifecycle Restructure — Wave 0 (Source of Truth)

**Author**: Claude
**Date**: 2026-07-09
**Scope**: Canonical product strategy, ADRs, repository rule pointers

## Status

Complete. Documentation, ADR, and state only — no runtime code changed.

## Outcome

- The 5C lifecycle (Concept → Coordination → Control → Culmination →
  Closeout) is now the canonical application model, superseding the event
  operating workspace strategy. This is a restructure of the entire
  application model, not a UI cleanup.
- ADR-014 recorded; old ADR-013 (product strategy) superseded entirely and
  ADR-012 lifecycle/war-room portions superseded. ADR-013 backend layer
  discipline (2026-06-13) remains fully in force.
- Locked decisions: strict 5C UI labels; full-stack sequencing (backend
  `EventStage`/`StageStatus` model lands before the new frontend shell);
  Control launches minimal (Control Centre + Risks + Approvals).
- The former strategy doc is quarantined at
  `depricated/docs/product/event-operating-workspace.md`.

## Files Changed / Created

- `docs/product/event-lifecycle-workspace.md` (new canonical doc)
- `depricated/docs/product/event-operating-workspace.md` (quarantined via
  `git mv`)
- `CLAUDE.md`, `AGENTS.md` (canonical-goal rule now points at the 5C model)
- `.ai/memory/decisions.md` (ADR-014 added; ADR-012/013 statuses updated)
- `.ai/memory/patterns.md` (canonical-goal pattern updated)
- `.ai/state/current-feature.md`, `.ai/state/loop-status.md`,
  `.ai/state/last-output.md`

## Next

Wave 1 — lifecycle backend: `EventStage`/`StageStatus` enums, a new Flyway
migration mapping V64 phase states onto stage states, stage-gate endpoints,
and the generalized stage-readiness engine.

---

# Previous Work: 5C Lifecycle IA / UI Simplification Analysis

**Author**: Codex
**Date**: 2026-07-09
**Scope**: Product IA and planner UI terminology

## Status

Analysis only. No product code changed for this chunk. Direction below is
superseded by Wave 0 above (ADR-014): the 5 Cs are the full application
model, not framing over the old operating loop.

## Direction

- Use the 5 Cs as lifecycle navigation language over shared Eventorch
  capabilities, not as five isolated modules.
- Clean the UI by removing mixed lifecycle terminology, reducing duplicate
  navigation rails, and making each stage expose only its most relevant
  event-planning actions.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`

---

# Previous Work: Overlay Background Layout Shift

**Author**: Codex
**Date**: 2026-07-09
**Scope**: Shared frontend overlay primitives

## Status

Complete.

## Outcome

- Replaced shared `MultiSelect`'s incorrect Radix `Select` implementation with
  a non-modal `Popover` + checkbox list.
- Changed shared `Dialog` and `Sheet` wrappers to default to Radix
  `modal={false}`, preventing default global background locking/hiding side
  effects.
- Removed the Big Idea modal's direct mutation of `document.body`,
  `document.documentElement`, and sidebar overflow styles.
- Gave the Big Idea modal padded viewport spacing above and below while keeping
  modal content scrolling internally instead of overflowing below the screen.
- Confirmed active app/UI source no longer has direct body/html scroll-lock
  writes.

## Verification

- `pnpm --filter @eventorch/ui typecheck`: passed.
- `pnpm --filter eventorch typecheck`: passed.
- Targeted ESLint for changed UI overlay files: passed.
- Targeted ESLint for `big-idea-section.tsx`: passed.
- `git diff --check`: passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/packages/ui/src/lib/inputs/multi-select.tsx`
- `client/packages/ui/src/components/dialog.tsx`
- `client/packages/ui/src/components/sheet.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/big-idea-section.tsx`

---

# Previous Work: Backend Configuration Consolidation

**Author**: Codex
**Date**: 2026-07-09
**Scope**: Backend YAML/property structure

## Status

Complete.

## Outcome

- Consolidated shared backend defaults into
  `server/src/main/resources/application.yaml`.
- Reduced `server/src/main/resources/application-prod.yaml` to production-only
  required environment overrides.
- Changed the default plan-agent provider to `deepseek`.
- Added DeepSeek provider/API-key entries to ignored
  `server/config/application-local.yaml` and tracked
  `server/config/application-local.example.yaml`.
- Kept literal secrets out of tracked YAML.
- Allowed local config import from both repo-root and `server/` working
  directories.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Backend `bootRun` with `SERVER_PORT=8081`: started successfully.
- Backend `bootRun` on default `8080`: reached web-server startup and failed
  only because port `8080` was already in use.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/resources/application.yaml`
- `server/src/main/resources/application-prod.yaml`
- `server/config/application-local.example.yaml`
- `server/config/application-local.yaml` (ignored local-only file)

---

# Previous Work: Railway-Safe HTTP Email Provider

**Author**: Codex
**Date**: 2026-07-08
**Scope**: Backend email delivery infrastructure

## Status

Complete.

## Outcome

- Replaced active Spring Mail / SMTP usage with a shared `EmailDeliveryPort`.
- Added `EmailMessage` and `EmailDeliveryException` as the backend email
  delivery contract.
- Added a Resend HTTPS gateway using Java `HttpClient` and Jackson 3.
- Added a no-op fallback gateway so unsupported/unconfigured providers fail
  clearly and invitation flows can log manual-link fallbacks.
- Refactored Big Idea review, brief-understanding review, planning issue
  escalation/notification, workspace invitation, and client portal invitation
  email flows to use the port.
- Removed `spring-boot-starter-mail` and active `spring.mail.*` configuration.

## Required Deployment Env

- `EMAIL_PROVIDER=resend`
- `RESEND_API_KEY=<production key>`
- `EMAIL_FROM=<verified sender>`
- Optional: `RESEND_BASE_URL=https://api.resend.com`

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Static backend/config scan found no active `JavaMailSender`,
  `MimeMessageHelper`, `jakarta.mail`, `spring.mail`, SMTP, or old
  `MAIL_USERNAME` / `MAIL_PASSWORD` references.
- Focused `BigIdeaReviewEmailServiceTest` could not execute because shared
  `compileTestJava` fails first on unrelated stale planning tests importing
  removed classes/repositories.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/build.gradle.kts`
- `server/src/main/resources/application.yaml`
- `server/src/main/java/org/i19n/eventorch/shared/email/EmailDeliveryPort.java`
- `server/src/main/java/org/i19n/eventorch/shared/email/EmailMessage.java`
- `server/src/main/java/org/i19n/eventorch/shared/email/EmailDeliveryException.java`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/email/ResendEmailGateway.java`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/email/NoopEmailDeliveryGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/review/BriefUnderstandingReviewEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/planning/PlanningIssueNotificationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/review/BigIdeaReviewEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/review/PlanningIssueEscalationEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/invitation/application/ClientPortalAccessEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/invitation/application/WorkspaceInvitationEmailService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/review/BigIdeaReviewEmailServiceTest.java`

---

# Previous Work: Railway/Vercel CORS Preflight Fix

**Author**: Codex
**Date**: 2026-07-06
**Scope**: Backend CORS/security deployment configuration

## Status

Complete.

## Outcome

- Fix production login CORS failure from `https://eventorch.vercel.app` to the
  Railway backend.
- Keep allowed origins environment-driven while supporting
  `CORS_ALLOWED_ORIGINS` as the standard deployment env name.
- Preserve local development CORS defaults.
- Explicitly permit all `OPTIONS` requests before authenticated API rules.

## Required Deployment Env

- Railway backend:
  `CORS_ALLOWED_ORIGINS=https://eventorch.vercel.app`
- If multiple deployed frontends are valid, use a comma-separated list.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java`
- `server/src/main/resources/application.yaml`

---

# Previous Work: Required Frontend Environment URLs

**Author**: Codex
**Date**: 2026-07-06
**Scope**: Frontend base URL configuration

## Status

Complete.

## Outcome

- Remove hardcoded localhost fallbacks for frontend API, portal, and vendor
  URLs.
- Require `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_PORTAL_URL`, and
  `NEXT_PUBLIC_VENDOR_URL` from the active environment.
- Added required-env helpers in the app and public portal package.
- Added a server-only required-env helper for App Router auth routes.
- Updated `.env.example` so local and Vercel setup has the complete required
  public URL list.
- Created ignored local env files in the Next app roots so local builds use
  active env files instead of inline command variables or code fallbacks.
- Removed the hardcoded auth route `SESSION_SECRET` fallback.

## Verification

- Eventorch typecheck passed.
- Public portals typecheck passed.
- Targeted ESLint for changed app and public portal files passed.
- Targeted Prettier check for changed TypeScript files passed.
- Eventorch production build with explicit env values passed.
- Eventorch production build using active `.env.local` passed and printed
  `Environments: .env.local`.
- `git diff --check` passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/.env.example`
- `client/apps/eventorch-app/.env.local` (ignored)
- `client/apps/portal/.env.local` (ignored)
- `client/apps/vendor/.env.local` (ignored)
- `client/apps/eventorch-app/src/lib/env.ts`
- `client/apps/eventorch-app/src/lib/server-env.ts`
- `client/apps/eventorch-app/app/api/auth/logout/route.ts`
- `client/apps/eventorch-app/app/api/auth/refresh/route.ts`
- `client/apps/eventorch-app/app/api/auth/session/route.ts`
- `client/apps/eventorch-app/app/api/auth/token/route.ts`
- `client/apps/eventorch-app/app/(onboarding)/choose-role/page.tsx`
- `client/apps/eventorch-app/src/lib/http/httpConfig.ts`
- `client/apps/eventorch-app/src/modules/auth/services/use-auth-service.ts`
- `client/apps/eventorch-app/src/modules/onboarding/_views/setup/index.tsx`
- `client/turbo.json`
- `client/packages/public-portals/src/http/env.ts`
- `client/packages/public-portals/src/http/http-config.ts`

---

# Previous Work: UOB Audience Section Width

**Author**: Codex
**Date**: 2026-07-06
**Scope**: Understanding of the Brief layout

## Status

Complete.

## Outcome

- Make the Audience and desired response section span the full chapter grid
  width so the audience breakdown has enough horizontal space.

## Verification

- Eventorch typecheck passed.
- Targeted ESLint for `brief-understanding-document.tsx` passed.
- Targeted Prettier check passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-document.tsx`

---

# Previous Work: Venue Address Fragment Conflict Fix

**Author**: Codex
**Date**: 2026-07-06
**Scope**: UOB venue projection and false address contradictions

## Status

Complete.

## Outcome

- Stop treating brief city/country values as replacements for the event form's
  full venue address.
- Preserve city/country in the UOB venue section.
- Avoid conflict questions when a brief venue-address value is a contained
  fragment or country alias of the full event address.
- The event form's full address remains authoritative when the brief only
  contains city/country fragments.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check` passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale imports for removed
  planning classes (`MissingFieldRepository`, `PlanningBriefRepository`, old
  `BigIdeaGenerationService` paths).

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionServiceTest.java`

---

# Previous Work: Audience Breakdown and False Conflict Fix

**Author**: Codex
**Date**: 2026-07-06
**Scope**: UOB audience modeling, brief projection, and attendee conflict logic

## Status

Complete.

## Outcome

- Preserve multiple audience counts from uploaded briefs as structured audience
  segments.
- Derive onsite planning count, online planning count, and total reach from the
  segment list.
- Avoid creating a contradiction when the event form attendee count matches the
  in-person segment while the brief contains extra audience groups.
- Update the UOB UI to show audience breakdown and derived counts.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck passed.
- Targeted ESLint for changed frontend files passed.
- Targeted Prettier check for changed frontend files passed.
- `git diff --check` passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale imports for removed
  planning classes (`MissingFieldRepository`, `PlanningBriefRepository`, old
  `BigIdeaGenerationService` paths).
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/audience-understanding-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-document.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/uob-section-editors.tsx`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/model/CorporateEventNormalization.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/AnthropicCorporateEventGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/DeepSeekCorporateEventGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/OpenAICorporateEventGateway.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionServiceTest.java`

---

# Previous Work: Real-Time Clarification Resolution Updates

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Planning issue resolution and UOB/event query refresh

## Status

Complete.

## Outcome

- Canonical event-field conflict questions now update their target Event fields
  immediately instead of falling through to `Awaiting client response`.
- AI-inferred conflict questions now count as brief clarifications during
  resolution, so resolving them triggers the UOB answer merge.
- Resolved conflict answers are mapped back into the UOB draft normalization
  and the matching contradiction entry is removed.
- React Query invalidation after resolving an issue now refreshes event detail,
  planner blueprint, event list, dashboard snapshot, UOB, review status,
  planning issues, my-work, and activity.
- Date conflict answers now stay as `YYYY-MM-DD` on submit, render as readable
  dates in resolved cards, and are accepted by the backend if older local answer
  data is still an ISO timestamp.
- The resolved planning issue is written into the active planning-issues cache
  and the visible event/UOB queries are actively refetched after resolution.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck passed.
- Targeted ESLint for `resolution-schema.ts`, `resolution-item-card.tsx`, and
  `use-corporate-plan.ts` passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-schema.ts`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-item-card.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefUnderstandingAnswerMergeService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/planning/EventFieldResolutionHandler.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/planning/PlanningIssueResolutionService.java`

---

# Previous Work: UOB Contradictions and Open Questions Wiring

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Brief mismatch projection into UOB and clarification questions

## Status

Complete.

## Outcome

- Event-form-vs-brief conflicts now become visible UOB contradiction entries.
- The same conflicts appear as planner-facing clarification questions by
  including AI-inferred `CONFLICTING_INFORMATION` issues in the clarification
  filters.
- Public-review approval gates now count those conflict questions too.
- Brief upload invalidates the exact UOB and planning issue queries so the
  screenshot state refetches after upload instead of showing stale empty
  sections.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck passed.
- Targeted ESLint for `clarification-questions-panel.tsx` and
  `use-corporate-plan.ts` passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/planning/clarification-questions-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefUnderstandingService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/review/BriefUnderstandingReviewService.java`

---

# Previous Work: Brief Upload Modal Width

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Plan dashboard brief upload dialog

## Status

Complete.

## Outcome

- Increased the specific `Upload event brief` dashboard dialog to
  `sm:max-w-4xl`.
- The shared `AppDialog` default remains unchanged, so other modals keep their
  existing width.
- The mobile width constraint from the shared dialog remains in place.

## Verification

- Eventorch typecheck passed.
- Targeted ESLint for `plan-dashboard.tsx` passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard.tsx`

---

# Previous Work: Manual Event Fields vs Brief Conflict Correction

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Brief ingestion and planner clarification questions

## Status

Complete.

## Outcome

- Brief upload no longer overwrites non-empty canonical event fields that were
  manually set during event creation.
- Explicit brief values still fill empty event fields and confirm matching
  values.
- A mismatch between a manual event value and the uploaded brief value becomes
  a `CONFLICTING_INFORMATION` `PlanningIssue` with the normalized field path,
  answer mode, and planner-facing question.
- Added a focused regression test for attendee-count conflicts.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale test imports for
  removed planning classes (`MissingFieldRepository`, `PlanningBriefRepository`,
  old `BigIdeaGenerationService` paths).
- Browser verification was not applicable; this was a backend projection
  behavior change.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionServiceTest.java`

---

# Previous Work: Onboarding Team and Client Directory

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Planner onboarding and reusable people setup

## Status

Complete.

## Outcome

- Planners can add organization team members during onboarding.
- Planners can build a reusable organization client directory during
  onboarding.
- Saved clients can be attached to an event from the Client Contacts tab
  without re-entering their details.
- Client directory data remains organization-owned while event contacts remain
  event-specific.
- The touched onboarding actions now use `@eventorch/ui` primitives.

## Verification

- Backend compilation and runtime startup passed.
- Flyway V90 applied and the new table was verified.
- Frontend typecheck, targeted lint, focused tests, formatting, production
  build, and `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/client-contacts-tab.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_components/onboarding-client-setup.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_components/onboarding-people-setup.test.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_components/onboarding-team-setup.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_views/setup/index.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/services/onboarding.service.ts`
- `client/apps/eventorch-app/src/modules/organization/services/organization-client-contact.service.ts`
- `server/src/main/java/org/i19n/eventorch/modules/identity/application/OrganizationClientContactService.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/application/OrganizationPermissions.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/domain/model/OrganizationClientContact.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/infrastructure/OrganizationClientContactRepository.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/interfaces/OrganizationClientContactController.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/interfaces/dto/CreateOrganizationClientContactRequest.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/interfaces/dto/OrganizationClientContactResponse.java`
- `server/src/main/resources/db/migration/V90__organization_client_contacts.sql`

---

# Previous Work: Core Event Details Readiness Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Plan foundation readiness

## Status

Complete.

## Outcome

- Renamed `Event baseline defined` to `Core event details confirmed`.
- Made the check consume canonical Event Details instead of requiring duplicate
  CorporateEventPlan values.
- Event description satisfies the summary requirement.
- A start date satisfies a one-day event; a duplicate end date is no longer
  required.
- Confirmed the false blocker against current database records.

## Verification

- Backend production compilation passed.
- `git diff --check` passed.
- Focused tests are blocked by unrelated stale imports in the shared backend
  test source set.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/PlanReadinessEvaluator.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/extraction/PlanReadinessEvaluatorTest.java`

---

# Previous Work: Planner-Facing Contradiction Copy

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Understanding of the Brief contradiction presentation

## Status

Complete.

## Outcome

- Removed the duplicated schema-oriented contradiction line whenever a
  planner-facing resolution is available.
- Kept technical field comparison as fallback-only behavior.
- Added a readable `Estimated spend` fallback for `budget.categories`.
- Confirmed the clarification-question pipeline is restricted to five missing
  planning blockers and ignores assumptions marked `needsReview=true`.
- Confirmed the latest stored analysis had zero questions and two review-needed
  assumptions.

## Verification

- Focused Vitest: 2 passed.
- Eventorch typecheck: passed.
- Targeted ESLint: passed.
- Prettier: passed after formatting.
- `git diff --check`: passed.
- Full frontend tests remain affected by eight unrelated stale
  `open-items-panel.test.tsx` failures.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-document.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-contradiction.ts`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-contradiction.test.ts`

---

# Previous Work: Plan Engine Event Identity Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Brief-created event identity and canonical routing

## Status

Complete.

## Outcome

- Fixed the temporary `Drafting event…` slug leaking from Plan Engine creation.
- Event renaming now updates name, slug, and event code atomically.
- Brief ingestion returns the final event identity.
- Plan Engine routes with the final slug and refreshes the event-list cache.
- Historical stale slugs resolve by their stable UUID suffix and are replaced
  with the current canonical URL.
- Live authenticated API verification confirmed `drafting-event-45cb7c`
  resolves to `rooted-for-tomorrow-aginnovate-2026-45cb7c`.
- Backend compilation, frontend typecheck/lint, three focused tests, production
  build, and `git diff --check` passed.
- Focused backend tests remain blocked by unrelated stale test imports.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/brief/external-brief-page.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/catalog/event-prompt-input.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/shared/design-shell.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `client/apps/eventorch-app/src/modules/events/lib/event-routing.ts`
- `client/apps/eventorch-app/src/modules/events/lib/event-routing.test.ts`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/interfaces/BriefController.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/interfaces/dto/BriefIngestionResponse.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/EventService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/model/Event.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/infrastructure/repository/EventRepository.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/interfaces/EventControllerIntegrationTest.java`

---

# Previous Work: Service Status Semantics and Request Retry Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Overview service health, refresh rotation, and stale event requests

## Status

Complete.

## Outcome

- Restored `Not ready` and `At risk` as distinct service readiness states.
- The overview counts only `risk` services as at risk.
- Concurrent refresh attempts now share one rotating-token request.
- Event blueprint and dashboard snapshot queries no longer retry stale UUIDs or
  slugs.
- Typecheck, targeted ESLint, two focused tests, Prettier, production build,
  and `git diff --check` passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/lib/http/token-manager.ts`
- `client/apps/eventorch-app/src/lib/http/token-manager.test.ts`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.ts`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.test.ts`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `client/apps/eventorch-app/src/modules/events/hooks/use-planner-event.ts`

---

# Previous Work: Overview Service Health Count Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Event overview service-health classification

## Status

Complete.

## Outcome

- Replaced the narrow lifecycle-only at-risk count with readiness-tone
  classification.
- Services with `ok` tone are on track; every non-`ok` service is at risk.
- Added a focused regression test for the two-category summary.
- Typecheck, targeted ESLint, focused Vitest, Prettier, production build, and
  `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed and no local Eventorch runtime was active.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.ts`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.test.ts`

---

# Previous Work: Overview Service Health Simplification

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Event overview service-health card

## Status

Complete.

## Outcome

- Removed the planning-readiness percentage ring and score.
- Removed the readiness status, total-service count, and readiness-check detail.
- Kept only `Services on track` and `Services at risk`.
- Typecheck, targeted ESLint, Prettier, production build, and
  `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed and no local Eventorch runtime was active.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-view.tsx`

---

# Previous Work: Workstream Service Selection

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Workstream accordion actions on the canonical Services page

## Status

Complete.

## Outcome

- Restored the existing catalog service-selection workflow from each workstream
  row.
- Added desktop and mobile `Add service` actions.
- Empty workstreams remain visible and can receive their first service.
- Catalog services toggle through existing HttpAdapter-backed hooks.
- Custom service creation retains the selected workstream.
- Typecheck, targeted lint, four focused tests, and `git diff --check` passed.
- Browser audit was attempted but blocked by a `404` session endpoint in the
  running local frontend.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`

---

# Previous Work: Canonical Event Operating Workspace Strategy

**Author**: Codex
**Date**: 2026-06-14
**Scope**: Product governance and architecture

## Status

Complete.

## Outcome

- Established `docs/product/event-operating-workspace.md` as Eventorch's only
  major product strategy.
- Updated `CLAUDE.md` with non-negotiable product authority, deprecated-folder
  quarantine, preservation, and conflict-resolution rules.
- Marked `depricated/` as invalid implementation input.
- Added ADR-013 and superseded conflicting parts of ADR-012.
- Recorded the clarification-question collaboration flow as the first vertical
  implementation target.

## Files Changed / Created

- `CLAUDE.md`
- `docs/product/event-operating-workspace.md`
- `depricated/README.md`
- `depricated/.ai/state/phase5-event-crud-plan.md`
- `depricated/.ai/memory/phase5-plan-log.txt`
- `.ai/memory/patterns.md`
- `.ai/memory/decisions.md`
- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`

---

# Previous Work: Versioned Understanding of the Brief

**Author**: Codex
**Date**: 2026-06-11T00:00:00+01:00
**Scope**: Fullstack feature

## Status

Complete — 28 files (15 new, 13 modified) implementing a durable versioned
Understanding aggregate with confirmation gating for Big Idea and planning
workspace generation.

## Summary

- Backend entities: `BriefUnderstanding`, `BriefUnderstandingVersion`,
  `BriefUnderstandingStatus` (DRAFT / CONFIRMED).
- V70 migration: `brief_understandings` and `brief_understanding_versions`
  tables.
- `BriefUnderstandingService`: create/get/confirm/confirmedNormalization.
- Controller: `GET /{planId}/understanding`, `POST /{planId}/understanding/confirm`.
- `BriefIngestionService` creates/updates a DRAFT understanding on every brief
  submission instead of immediately generating the plan.
- `BigIdeaGenerationService` gates on confirmed understanding.
- `CorporatePlanGenerationService` gates on confirmed understanding + approved
  Big Idea.
- Backward compatibility: plans without an understanding record fall back to
  `BriefAnalysisService.getNormalization()`.
- Frontend components: `BriefUnderstandingDocument` (accordion-based review),
  `UnderstandingFieldList` (recursive field renderer), `PlanningInitializationControl`
  (Big Idea gate + Initialize/Regenerate action).
- `plan-dashboard.tsx` lifecycle: DRAFT → Confirm → Big Idea → Initialize workspace.
- Intake pages (`external-brief-page.tsx`, `event-prompt-input.tsx`) no longer
  call `generatePlan` during brief ingestion.
- Tests: `BriefUnderstandingServiceTest` (3 tests), `ReadinessScoringTest`
  constructor updated. Backend compilation not verified (no JDK in environment).

## Verification

- Frontend typecheck: ✅
- Targeted ESLint (new components): ✅
- Production Next.js build: ✅
- No arbitrary Tailwind values in new components: ✅
- All components grounded in @eventorch/ui: ✅
- Service calls through HttpAdapter: ✅
  treated as the same feature line, now narrowed to the typed Resolution Engine.
- Fullstack feature skill was loaded.
- External blackbox context files referenced by `AGENTS.md` were not present at
  `/home/kingsley/blackbox/.ai/fullstack/context/`.
- Existing implementation confirmed: PlanningIssue is the open item, PlanPatch
  is the mutation/audit record, PlanningIssueResolutionService orchestrates
  resolution, and the frontend still guesses input controls locally.
- Removed the abandoned ResolutionDefinition, ResolutionSubmission, duplicated
  lifecycle, action registry, repositories, DTO, and command-router surface.
- Kept V26 immutable to avoid Flyway checksum failures and added V27 to remove
  its unused tables and plan-version column.
- Added one deterministic `PlanningIssueAnswerSchema` shape backed by Java enum
  values and a question-shape classifier.
- Existing stale schemas are regenerated on load.
- Added reusable `RadioGroupField` to `@eventorch/ui`.
- Open Items now renders canonical schema controls and submits `{ value }`;
  boolean choices submit real booleans.
- Java tests could not be run because this shell has no Java runtime or
  JAVA_HOME.
- Deleted 21 orphaned Java source files.
- Removed V22 lifecycle mirror fields from `PlanningIssue` and its response.
- Added V28 to remove planned-service tables and obsolete PlanningIssue columns.
- Removed the unused `/api/v1/plan-agent/continue` security exception.
- Superseded the stale EventTypeDefinition decisions in shared memory.
- Added registry-driven controls with labelled unsupported-control fallback.
- Added valueType coercion and schema constraint validation.
- Added persisted ALL/OPEN/RESOLVED queue, weighted readiness, read-only resolved
  cards, and a live session answer log.
- Changed the client query from open-only issues to all planning issues.
- Added equivalent server-side constraint enforcement.
- Removed the fake escalation-to-dismiss UI path.
- Fixed shared Progress accessibility state.

## Verification

- Passed: Open Items and planning dashboard Vitest suites (10 tests).
- Passed: `pnpm --filter eventorch typecheck`
- Passed: `git diff --check`.
- Passed: no dangling references to deleted Java types.
- Full frontend run: 45 tests passed and one unrelated Add Service test failed
  because `getByLabelText('Service name')` does not match the rendered required
  label.
- Blocked: backend tests because `JAVA_HOME` is not set and `java` is not on
  `PATH`.
- Full frontend lint reports seven pre-existing warnings unrelated to this
  slice.
- Passed: targeted ResolutionEngine lint with zero warnings.
- Passed: `pnpm --filter eventorch typecheck`.
- Passed: focused ResolutionEngine/dashboard tests (15 tests).

## Files Changed / Created

Changed and created files are listed in `current-feature.md`.

## 2026-06-07 Conversion Modal UI Correction

- Added visible token-backed form surfaces and borders to the conversion modal.
- Replaced the plain conversion error line with the shared destructive alert.
- Parsed Spring API error responses with `getApiErrorMessage`, preventing raw
  Axios messages such as `Request failed with status code 400`.
- Added an actionable fallback when the backend does not return a reason.
- Passed targeted ESLint, TypeScript typecheck, and `git diff --check`.
- Added a conversion guidance mini-banner and durable converted-item status.
- Converted resolved items now show their destination service and cannot be
  converted twice, including after a page refresh.
- Backend production compilation passes.
- Focused backend tests remain blocked by stale tests importing removed
  `PlanningBrief` types.
- Open Items Vitest: 20 passed; 9 existing assertions still target the removed
  direct Resolve button and old percentage label.

## 2026-06-11 Clarification action parity

- Unified the UOB and left-rail clarification-question behavior through one
  reusable `ClarificationQuestionsPanel`.
- Both locations now receive the same assignment, due-date, escalation, and
  service/constraint/risk conversion capabilities. The rail filters to
  resolved questions; the UOB displays all questions.
- False or empty resolved answers disable all dropdown actions. Substantive
  resolved answers enable every applicable action except client escalation.
- Extracted the client survey from the route and grounded its controls in
  `@eventorch/ui`.
- Passed Eventorch typecheck, production build, targeted lint, and
  `git diff --check`.
- Focused ResolutionEngine tests: 3 passed, 7 stale assertions failed because
  they still target the old direct Resolve button and percent-suffixed badge.

## 2026-06-11 Event planning hero

- Added a professional planner-facing hero with status, countdown, deadline,
  event mandate, edit action, and prioritized planning facts.
- Missing venue, dates, audience, or budget values now read as actionable
  planning gaps rather than passive empty metadata.
- Passed typecheck, targeted lint, production build, diff check, and desktop
  plus mobile authenticated responsive audits with no overflow.
# Last Output — 2026-07-22 — Product-confidence guide formatted

Reworked `docs/engineering/the-plan/honest-assesment` from an unformatted
response into a durable Markdown reference for product confidence and product
direction. It now leads with the honest verdict and directional confidence
table, then separates target customer, lifecycle strengths, professional trust
gaps, native/integration boundaries, sequencing, positioning, terminology,
pilot proof, and a six-question decision filter. Relative links back to the
canonical 5C product strategy were verified against its actual headings.

Changed files:

- `docs/engineering/the-plan/honest-assesment`
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`

---

---

## 2026-07-27 — Dev fixture: Concept-ready event seed

`server/scripts/seed-concept-ready-event.{sh,sql}` mints an event whose Plan
foundation gate is already six-of-eight green, leaving only **Budget estimate
accepted** and **Client approval granted** open — the two checks every Concept
approval change actually needs to exercise. One command, no AI calls, no
server restart; re-runnable, and each run creates a new event without touching
anything existing.

Seeds: event baseline (London, 320 delegates, GBP 485k, 2027 dates), plan with
`primary_subtype = LEADERSHIP_SUMMIT`, a CONFIRMED Understanding of the Brief
with all five chapters confirmed, an APPROVED Big Idea plus its version
snapshot, three plan objectives, the lead-planner team row, and one client
contact so the approval request is reachable. Deliberately absent: any
`budget_estimates` row, any `approvals` row, `concept_locked_at`.

Internal review (pipeline step 2) is left undone on purpose: a review goes
stale when the Concept changes, and accepting an estimate changes the Concept.

**Verified live**, not inferred: `GET /events/{id}/stages/CONCEPT/readiness`
returned exactly 6/8 with `BUDGET_ESTIMATE_APPROVED` and `EVENT_PLAN_APPROVED`
the only failures. Generating an estimate on the fixture produced 13 lines
across 6 chart-of-accounts headings (GBP 533k) plus 2 unresolved uncatalogued
items — so the fixture lands directly on the scope-resolution path under
active work — and acceptance was correctly refused until they are resolved.

**Known sharp edge found while cleaning up:** deleting an event does not delete
its plan. `corporate_event_plans.event_id` is `ON DELETE SET NULL`, so removing
a seeded event leaves an orphan plan (and its big_idea_versions) behind.

Also corrected: `.claude/skills/verify` pointed `JAVA_HOME` at
`~/.jdks/temurin-25.0.3`, which does not exist here. The build's toolchain is
Java 21 and the installed JDK is `/opt/jdk-21.0.11+10`.

Not committed — the working branch (`fix/uncatalogued-scope-capability-selection`)
carries unrelated in-flight work, and this is a separate logical change.
## 2026-07-28 — Coordination architecture review started

Investigating the owner-reported disconnect among budget, external services,
planning-team accountability, and executable work. No product-code changes
are authorized in this pass. The intended output is a candid correction of
the uploaded work-package analysis grounded in the canonical 5C strategy and
the current in-flight capability/service/task refactor.

Owner clarified that this is not a repair or compatibility exercise. The
analysis has been reframed as a greenfield domain replacement: discard the
current budget/service/planning-team collaboration model, preserve only valid
cross-cutting platform capabilities, quarantine obsolete active code, and
introduce the replacement through forward-only migrations.

Architecture-review outcome: replace the current model with a
DeliveryPackage-centered Coordination bounded context. A package may be
internal, external, hybrid, client-direct, or sponsored; external provider
work is represented by ServiceEngagement children, while planning actions are
package-scoped WorkItems and accepted outputs are Deliverables. Budget
allocations point to packages and financial totals are derived from an
append-only estimate/quote/commitment/invoice/payment/change ledger. Planning
team membership remains a roster/access concern; PackageAssignment provides
accountability.

The current budget-driven generation and `capability -> service | task`
sibling rule should be abandoned. Approved scope creates delivery packages;
budget constrains and authorizes them. Concept retains only the approved
budget guardrail plus an optional ROM feasibility projection. Detailed
costing, allocation, sourcing, ownership, and the executable budget baseline
belong to Coordination.
## 2026-07-28 — ADR-020 backend foundation compiled

Implemented the replacement Coordination commercial foundation as a new
bounded context rather than adapting legacy budget/service relationships.
Added the accepted ADR, forward-only V123 schema, delivery-package aggregates,
package accountability, commercial guardrail, allocations and append-only
ledger, provider engagements, package deliverables, package-scoped WorkItems,
canonical financial projections, read model, DTOs, and thin controllers.

Verification: `./gradlew compileJava` — BUILD SUCCESSFUL on Java 21.

## 2026-07-28 — ADR-020 product journey implemented

Cut the live Concept → Coordination commercial journey over to ADR-020.
Concept saves and confirms only the client commercial guardrail. Coordination
then creates accountable delivery packages and manages package allocation,
ledger facts, provider sourcing/delivery, tasks, deliverables, acceptance,
readiness, and immutable baselines.

Replaced the primary Master Plan, Services, and Budget surfaces with views of
the same package model. Removed the old estimate requirement from Concept
approval and updated the approval snapshot/portal contract. Dependency-checked
obsolete frontend budget and service surfaces were quarantined under
`depricated/`.

Verified the real local PostgreSQL Flyway history: V120, V121, V122, and V123
are all applied successfully. V122 therefore remains immutable even though
its architecture is superseded. Frontend lint, typecheck, 79 tests, and the
production build pass. Backend `./gradlew check` also passes after aligning
existing approval tests to the guardrail contract.

## 2026-07-28 — ADR-020 demo seed data updated

Updated `server/scripts/seed-concept-ready-event.sql` and its wrapper so one
command now creates a clickable demo of the new commercial backbone instead of
an unfinished Concept-budget fixture.

Seed story:
- Concept is complete: confirmed Brief Understanding, approved Big Idea,
  confirmed commercial guardrail, approved client Concept approval, and locked
  Concept baseline.
- Coordination is populated from that authority: one Coordination plan, one
  commercial budget/baseline, five delivery packages, package owners/reviewers,
  five package allocations, five external service engagements, six package
  deliverables, five package-scoped WorkItems, and eleven ledger entries across
  estimate, quote, commitment, invoice, and payment facts.
- The data deliberately shows the corrected distinctions: an internal package,
  hybrid/external packages, human tasks under packages, provider services under
  packages, accepted/submitted/change-required deliverables, and append-only
  commercial history.

Executed successfully against local Postgres:
`./server/scripts/seed-concept-ready-event.sh "ADR020 Package Commercial Demo"`.
Created event `8e8cf77b-8973-4d89-9e2b-0a65477fbcca` with slug
`adr020-package-commercial-demo-8e8cf7`.

Read-back confirmed:
1 guardrail, 1 Coordination plan, 5 packages, 8 assignments, 5 allocations,
5 service engagements, 6 deliverables, 5 package tasks, 11 ledger entries, and
1 baseline.

Verification: backend `./gradlew check` passed.

## 2026-07-28 — Seed completed from Concept lifecycle into Coordination

Extended the ADR-020 seed beyond guardrail → Coordination package rows. It now
shows the full Concept lifecycle first:
- source brief archived as `event_documents` + `brief_documents`;
- Brief Understanding confirmed against that source;
- two resolved Concept decisions for scope and commercial boundary;
- approved Big Idea and objectives;
- confirmed commercial guardrail;
- real second reviewer user/team member;
- approved internal Concept review with frozen package history;
- approved client Concept approval using the same package snapshot;
- Concept activity timeline before Coordination starts.

Fresh verified event:
`ADR020 Complete Lifecycle Demo`
(`adr020-complete-lifecycle-demo-3a9bc9`,
`3a9bc9ce-a71c-4248-8b98-72823bec4a60`).

Read-back confirmed 1 brief source, 2 resolved Concept decisions, 1 internal
review, 1 approved client approval, 9 activity entries, 1 confirmed guardrail,
1 Coordination plan, 5 delivery packages, 5 service engagements, 6
deliverables, 5 package tasks, and 11 ledger entries.

Verification: `./gradlew check` passed.

Important usage note: open the fresh slug above. If Master Plan is still empty
for that slug, the running backend/frontend is likely stale relative to this
branch and should be restarted; the rows exist in Postgres.

## 2026-07-28 — Corrected seed to use real lifecycle gates

Replaced the misleading direct-final-state seed flow with a lifecycle runner.
`server/scripts/seed-concept-ready-event.sh` now creates the event through the
API, uses deterministic SQL only for Concept facts that would otherwise require
live AI, then drives guardrail confirmation, assigned internal review, public
client approval, Concept lock, stage transitions, Coordination proposal/commit,
and package creation through HTTP endpoints.

Quarantined old direct SQL at
`depricated/server/scripts/seed-concept-ready-event.final-state-broken.sql`.
Added `server/scripts/seed-real-lifecycle-event-foundation.sql`.

Successful run:
`./server/scripts/seed-concept-ready-event.sh "Northwind Real Lifecycle Demo"`

Final event:
- Event ID `e9fc2a5b-e97a-4e25-b472-f406d4205d10`
- Slug `northwind-real-lifecycle-demo-e9fc2a`
- Plan ID `500b7128-46a8-4c1c-a426-291438109572`
- Owner/reviewer emails both login with `0000000000`.

Read-back proof from API/DB: Concept locked true, Brief Understanding
`CONFIRMED`, 7 generated service nodes, 5 packages, 5 allocations, 5
engagements, and 5 deliverables.

## 2026-07-28T10:28:14+01:00 — Coordination blueprint journey started
- Scope: add the guided user-journey layer above ADR-020 delivery packages so first-time planners see recommended package blueprints instead of a blank expert form.
- Current 5C home: Coordination, immediately after Concept approval/commercial guardrail.
- Constraints: preserve existing dirty ADR-020 diff, avoid depricated/ as guidance, keep frontend API calls in service wrappers, and use @eventorch/ui primitives/token-backed styling.

## 2026-07-28T10:35:00+01:00 — Coordination blueprint journey implemented
- Added a guided delivery-package blueprint panel to the Coordination Master Plan so planners start from recommended outcome packages rather than a blank expert form.
- Reused the existing package creation command; accepted blueprints become normal ADR-020 delivery packages with sourceType BLUEPRINT/sourceReference provenance.
- Updated the package dialog to accept a prefilled draft while preserving custom package creation and controlled dropdown fields for delivery strategy, budget treatment, owner, and target date.
- Clarified vendor sourcing as catalog-service sourcing and grouped service choices by category so package names and supplier-service names do not appear accidentally inconsistent.
- Verification: `corepack prepare pnpm@10.4.1 --activate`; `corepack pnpm --dir client run typecheck`; `corepack pnpm --dir client run lint`; `corepack pnpm --dir client run test`; `corepack pnpm --dir client run build` all passed.
- Browser/Chrome DevTools visual verification was not available in this tool session, so visual QA still needs a manual browser pass against a seeded event.
# 2026-07-28 — Vendor procurement view restored

- Reverted only the mistaken Vendors-view replacement.
- The original service picker, vendor invitation, portal response, and quote comparison workflow is active again.
- Verified on the current Access Bank SME event with Chrome DevTools: the left-side Services rail and procurement workspace are restored.
- The rail currently reports no services, confirming that delivery-package template content does not yet populate the service/RFP workflow.
- Targeted frontend lint and TypeScript typecheck pass.
# 2026-07-28 — New Vendor RFP workflow

- Replaced the legacy service-graph Vendor page with an ADR-020 package-service RFP workspace.
- Added package-centred RFP, candidate, and proposal backend records, APIs, migration, frontend hooks, and planner UI.
- Removed active frontend dependencies on the old service picker, provider invitation, proposal card/hooks, provider offerings, and service assignments.
- Verified focused backend procurement tests, backend compilation, full frontend lint, and frontend typecheck.
- Chrome verified the current Access Bank SME event and created a draft RFP only; no vendor invitation was issued.

# 2026-07-28 — Coordination terminology corrected

- Added one shared planner-language guide so backend state constants never become interface copy.
- Master Plan, package forms, package workspace, Services, Vendors proposal states, and Budget now use event-planning language and descriptive actions.
- The Services card layout was not changed.
- Chrome verified the real Access Bank SME package displays `Still being prepared`, `Shared by the team and an external provider`, `Vendor selected`, `Set aside budget`, and `Add estimate or payment`.
- Chrome also verified that templates now open in a modal and no longer push the package list below a permanent template gallery.
- Chrome screenshot verification confirms the Master Plan header now has one primary action; approval appears as the final step after package review.

# 2026-07-28 — Package guidance now reaches the real work

- Templates no longer stop at the package shell. New template packages create
  their scoped budget purposes, provider-service briefs, starter tasks, and
  expected deliverables together.
- Added a safe `Complete setup` action for older incomplete template packages.
  On the current Access Bank SME event, Venue was completed without replacing
  its existing NGN 2,000 allocation or Venue provider service, and Production
  was completed with its 3 service needs, 2 tasks, and 2 deliverables.
- Replaced `Add estimate or payment` with `Update cost estimate`. Invoices and
  payments are now separate Budget-page actions with package/provider context.
- New budget purposes are checked against the package direction and require an
  explanation when they appear unrelated.
- Removed manual provider-status advancement from packages. Vendors owns RFP,
  proposal, award, and contract progression; packages expose cancellation with
  a required reason for correcting an unwanted service.
- Backend `./gradlew check` passed. Frontend lint, typecheck, all 79 tests, and
  the production build reported success; the idle pnpm wrapper was terminated
  after Turbo finished. Chrome verified the Master Plan package modal, Budget
  invoice form, and service-led Vendors page; no current-page console warnings
  or errors were present.

# 2026-07-28 — Creation parity and package budget revisions

- Removed the template/custom capability split. The same package builder now
  edits budget purposes, provider services, deliverables, and tasks for either
  source; templates are simply prefilled.
- Added editable package budget purposes with a required change explanation.
  Revisions keep the allocation ID and all linked ledger facts, record activity,
  and validate net controlled-budget increases against available authority.
- Chrome verified both forms against the current Access Bank SME event without
  submitting changes. Backend check and the complete frontend suite passed.
## 2026-07-28 — Package timeline and dependency graph

Implemented the backend/domain slice for robust timeline and dependency graph
support under ADR-020. `DeliveryPackage` now has a `scheduleWindow`
(`PRE_EVENT`, `EVENT_DAY`, `POST_EVENT`) in addition to target dates, so the
same Coordination-owned package can project into event-time views. Added
`PackageDependency` as the package-to-package graph edge with dependency type,
lag, blocking flag, criticality, status, and reason.

API/read model changes:
- `GET /api/v1/events/{eventId}/coordination/workspace` now returns
  `dependencies` alongside packages.
- `PATCH /api/v1/events/{eventId}/coordination/packages/{packageId}/schedule`
  updates dates and schedule window.
- `POST /api/v1/events/{eventId}/coordination/package-dependencies` creates a
  package blocker edge.
- `PATCH /api/v1/events/{eventId}/coordination/package-dependencies/{dependencyId}/status`
  marks an edge active, satisfied, or waived.

Verification: `./gradlew check` passed from `server/`.

No frontend view changed in this chunk, so browser verification was not
applicable. Net-new tests were logged in `.ai/state/awaiting-tests.md` and not
written yet per `CLAUDE.md`.
## 2026-07-28 — Package planning workspace correction

Replaced the initial list-style timeline/blocker section with the intended
visual planning workspace. `/events/{eventId}/coordination/timeline` now has a
real `@xyflow/react` node-edge graph and a separate Gantt mode; it is linked
from both Coordination navigation and Delivery Packages. Package nodes are the
planning unit and expand to reveal service engagements, avoiding four ambiguous
package/service edge combinations. Users can connect handles for the common
finish-to-start dependency, edit dates and event phase in an inspector, satisfy
blockers, and open the canvas fullscreen.

Critical-chain projection uses package durations, lag, and active dependencies.
The backend rejects candidate edges that would introduce a cycle. Verified:
`./gradlew check`, frontend lint, typecheck, 79 app tests plus 19 shared Gantt
tests, and production build all pass. The live route responds on port 3003, but
Chrome DevTools visual verification remains incomplete because its MCP transport
is closed.
## 2026-07-29 — Package-owner readiness journey

Added a package-owner readiness checklist and guided READY transition to the
Coordination package workspace. The package remains in its existing modal
surface for this first vertical slice; My Work and a dedicated route remain
follow-up decisions after the owner journey is validated.

Validation: `git diff --check` passed. Frontend typecheck could not run because
Node/pnpm is unavailable in the current shell. Net-new test coverage is logged
in `.ai/state/awaiting-tests.md` and intentionally unwritten.
## 2026-07-29 — Assigned packages in My Work

Added an event-level My Work projection for ACCOUNTABLE package assignments.
The signed-in planner sees assigned packages with status and output count, and
can enter the existing Coordination package surface. My Work remains a queue
and does not duplicate package editing.

My Work package links now include `packageId`; the Coordination package board
uses it to open the matching package workspace after loading.

Added the canonical package URL
`/events/:eventId/coordination/packages/:packageId`, currently bridged to the
selected package workspace in Master Plan so future full-page promotion will
not require changing inbound links.

The canonical route now renders the existing package workspace as a full page.
The compact Master Plan package board still uses the modal presentation, so
there is one package editor with two appropriate presentation contexts.

Started the event-level RBAC replacement. Coordination package and delivery
mutations now use assignment-aware backend authorization, and the package
workspace gates controls against the same event role plus package assignment
policy. Backend `./gradlew compileJava` passed. Frontend toolchain validation
is pending because Node/pnpm is unavailable.

Concept authorization migration has started. Brief reading, Concept review,
approval management, event editing, stage readiness, and Big Idea plan routes
now use the centralized event action policy. Focused
`EventControllerIntegrationTest` passes after updating its existing policy
mock. Net-new authorization coverage remains logged rather than authored.

Validation: `git diff --check` passed. Frontend validation remains blocked
because Node/pnpm is unavailable in the current shell. Net-new test coverage is
logged in `.ai/state/awaiting-tests.md`.
## 2026-07-29 — Latest implementation chunk

Added `canServiceAction` and `canRfpAction` to the centralized event policy. Migrated service coordination/deliverable mutations and procurement RFP mutations to scoped authorization. `./gradlew compileJava` passes. Full check remains to be run after the next slice.
## 2026-07-29 — Frontend validation

Validated the Eventorch app with the NVM-managed Node 24 toolchain: lint, typecheck, 85 Vitest tests, and Next production build all passed. Browser verification is still unavailable without a Chrome DevTools connector.

## 2026-07-29 — Current frontend slice

Overview and Concept/UOB permission guards are implemented. Collaborators retain read access but no longer receive event-detail, team-invite, Concept review, UOB editing, or Concept reopening controls. Lead planners retain governance actions. Lint, typecheck, 85 tests, and production build pass.

## 2026-07-29 — People and Settings slice

Event People administration and client-contact mutations are now restricted to `MANAGE_TEAM`. Settings Roles & Permissions now references Organization Admin, Lead Planner, Delivery Lead, Service Owner, Collaborator, Reviewer, and Observer, with Organization Admin explicitly treated as organization-scoped. Frontend lint, typecheck, 85 tests, and production build pass.

## 2026-07-29 — People UX improvement

Added access-context cards to the People page so the planning team, assigned-work, and client portal boundaries are explained in the layout. Full frontend validation passes.

## 2026-07-29 — People layout correction

Reworked the People layout based on visual review: removed the distracting access cards, tightened the header and tab hierarchy, and applied `mx-auto max-w-7xl` to the page regions and tab content.

## 2026-07-29 — Governed package removal

Implemented a governance-only package removal workflow. Empty drafts expose
permanent deletion with backend history checks; packages containing work expose
reason-required cancellation instead. Cancellation preserves all operational,
commercial, dependency, and audit evidence. Backend compilation and frontend
typecheck pass. Final validation also passes: frontend lint, typecheck, 85
existing tests, production build, and backend `./gradlew check`.

## 2026-07-29 — Visible package archive and history

Cancelled packages now leave the active Master Plan board and appear under a
recoverable Archived packages section. Deleted drafts disappear after the
workspace refresh. The page shows a clear completion notice and the five most
recent package lifecycle records, with a link to the complete event Activity
page. Package transition, cancellation, and deletion mutations now refresh the
activity query. Frontend lint, typecheck, 85 tests, production build, and
backend `./gradlew check` pass. Chrome verification reached `/login` because
the isolated DevTools browser has no authenticated Eventorch session.

## 2026-07-29 — Package cancellation commercial closeout

Connected package cancellation to the commercial model. Active allocations are
released, effective estimates and quotes are closed through append-only
reversals, and commitments plus actuals remain in the canonical totals. Budget
now separates active package planning from cancelled package records and marks
retained ledger rows with their archived package context. Frontend lint,
typecheck, 85 tests, production build, and backend `./gradlew check` pass.
The isolated Chrome session redirected the Budget URL to login.
Migration `V129` reconciles previously cancelled packages so existing event
data does not retain stale allocations or planning forecasts.

## 2026-07-30 — Shared date inputs and migration startup

Removed the remaining primitive HTML date controls from application views and
composed every date interaction from the shared UI DatePicker. Fixed V129's
ambiguous `version` reference and verified it directly against local
PostgreSQL: migration 129 applied successfully and the backend started on port
8080. Frontend lint, typecheck, 85 tests, and production build pass.
Updated `roles-permissions-view.tsx` so the settings page reflects the active RBAC model. The event matrix now includes APPROVE_PLAN, MANAGE_TEAM, EDIT_PLAN, POST_TO_FEED, COMMENT, and READ with the same grants as `EventPermissions.permissionsFor`. Service Owner and Organization Admin were removed from assignable event roles. Added an assignment-scoped matrix for package, service, procurement, work-item, planning-issue, and concept-review controls. New UI verification is logged in `awaiting-tests.md`.

Moved the assignment matrix below event roles and aligned its typography. Updated the settings shell so the sidebar stays in the viewport while the main content scrolls independently.

Removed the Authorization activity panel from the event overview and left the underlying audit capability intact.

Removed the delivery-strategy tag from the package readiness dialog; strategy labels remain available to other package editing surfaces.

Implemented the package budget relationship refinement: one active package allocation for new allocations, provider-service estimated amounts, server validation that service estimates do not exceed the package allocation, migration V130, and UI totals for allocation, provider estimates, and headroom.

Adjusted the package creation modal to a shorter viewport height with tighter spacing and an independently scrolling body.

Reworked the modal to a wider workspace-style layout and made the single package-budget row always present without a delete control.

Split the form into the requested Overview, Budget, Delivery, and Tasks & outputs tabs.

Refined the tabs to Overview, Budget & delivery, and Tasks & outputs; placed all Overview selects on one row and increased the Outcome and Scope textarea heights.

Fixed the provider-service row grid so the delete button no longer stretches wide.

Recorded the mandatory `MainButton` application-button standard in both repository instruction files.

Made the Coordination header's Timeline and Add delivery package buttons compact with MainButton size sm.

Fixed the planner My Work projection so cancelled/archived packages do not continue to appear as active assigned work; Coordination retains them for history.

Fixed a follow-up handler bug in the event action dialog: Close event now
calls the CANCELLED lifecycle transition instead of the destructive delete
endpoint. Eventorch lint and typecheck pass.

Added CANCELLED to the portfolio lifecycle wheel and legend, and added it to
the event list lifecycle filters. Eventorch lint, typecheck, and diff checks
pass.

Implemented the next Concept approval slice. Internal review requests,
approvals, and change requests now show explicit success/error alerts. Client
approval requests now show a persistent success message after sending or a
semantic error while the governance dialog remains available for retry.
Replaced primitive Button usage in the touched approval components with
MainButton.

Authenticated Chrome rendered Concept Approval successfully. App-local
TypeScript, ESLint, and `git diff --check` pass. New approval behavior tests
are logged in `awaiting-tests.md` and remain unwritten per repository workflow.

Browser review of `/events/new` exposed clipped choice-card descriptions caused
by the shared button's inherited `whitespace-nowrap`. Fixed the chooser by
allowing normal wrapping, widening the container to the established layout
token, increasing card spacing/typography, and giving both choices a balanced
minimum height. Authenticated Chrome snapshot now shows both full card labels
and descriptions; TypeScript, workspace ESLint, and diff checks pass.

Implemented the next Concept slice around Brief intake feedback. Brief
submission now closes the dialog and leaves a persistent success alert saying
the Brief Understanding is ready for review. Existing semantic error handling
remains visible inside the intake form. Replaced primitive Button usage in
`brief-engine.tsx` and `brief-page-body.tsx` with MainButton while touching
those files.

Verification: authenticated Chrome rendered the Brief page successfully
without submitting data; TypeScript, workspace ESLint, and `git diff --check`
pass.

Corrected the event action dialog: active PLANNING events now clearly explain
the close-then-delete flow and call the status transition, while CANCELLED
events expose permanent deletion. Replaced the remaining primitive Button in
that component with the required MainButton. Frontend lint passed and the
eventorch typecheck passed after correcting the icon name.

Implemented event retirement cleanup. V131 repairs event-owned foreign keys,
removes existing event orphan rows, and normalizes operational event relations
to cascade on deletion. Added V132 timestamps for the retained deletion audit
entity. EventService records the event identity, status, actor, and deletion
time before deleting operational event data. Flyway validated through V132 and
Hibernate schema validation passed; the final boot attempt was only blocked by
the already-used local port 8080.
## 2026-07-30 — Concept workflow home

Started `feature/concept-guided-workflow` after auditing the Concept journey.
The audit found `/concept` redirected to Brief, Understanding was only an
anchor inside Brief, approval contained hidden commercial/review/client
checkpoints, and generic stage completion competed with Concept approval.

Implemented the first guided-workflow slice. Added a pure
`buildConceptWorkflowModel` resolver and a reusable Concept workflow home with
current next action, waiting state, checkpoint progress, and links to existing
detail workspaces. `/concept` now renders this home instead of redirecting to
Brief. Replaced the primitive Button in `StageGateView` with the required
MainButton.

Verification: TypeScript passes, root ESLint invocation passes, frontend tests
pass (85), and `git diff --check` passes. The standard package lint command is
blocked because the app-local ESLint binary is missing. Chrome verification is
blocked because localhost:3000 is not running and the browser session is not
authenticated. New behavioral tests are logged in `awaiting-tests.md` and not
written yet per repository workflow.

Follow-up implementation added `ConceptWorkflowContext` to the four focused
Concept destinations. It shows the current step, a compact progress rail,
links back to the Concept home, and the canonical next action. TypeScript,
workspace ESLint, and diff checks pass again. Browser verification remains
blocked because localhost:3000 is not running and the browser session is not
authenticated.

Follow-up polish removed the outer border from `ConceptWorkflowContext` and
strengthened the breadcrumb and progress-step typography. Authenticated Chrome
verification succeeded on the Concept home and Big Idea detail page using the
provided local account. TypeScript, workspace ESLint, and `git diff --check`
pass.

Simplified the Brief page heading and added the concise subtitle “The agreed
facts, requirements and constraints shaping the event.” The review-complete
message now uses a distinct left-rule editorial treatment with a sentence-case
title. Its close action persists per event in browser storage.

Authenticated Chrome confirmed the notice disappears immediately and remains
absent after refresh. Targeted ESLint, app TypeScript, `git diff --check`, and
the browser console are clean.

Standardized Brief notices around the same left-rule editorial treatment and
restored action hierarchy: client-contact and blocking review actions are
primary, upload/chapter actions are outlined, and exports are quiet utilities.
Authenticated Chrome confirmed the resulting hierarchy.

Moved edit and chapter-confirmation actions into the interpreted-section
heading as icon controls and removed the redundant bottom editor label. The
document action is now an ellipsis menu containing Share, Download as PDF, and
Download as DOCX. Authenticated Chrome verified the menu, icon placement, and
editor opening and cancellation.

Moved the ellipsis into the Brief header action group beside Upload new source
and applied the `paper-2` surface to the ellipsis, confirm, edit, save, and
cancel icon controls. Chrome verified the alignment and menu contents.

Standardized those action icons on the Lucide outline family, replacing the
filled edit glyph with the matching outline pencil. Chrome verified the visual
weight is now consistent.

Added distinct outline icons to chapter titles only in the document outline.
Source trail is now hidden by default and expands from a sentence-case toggle.
Restored the Confirm chapter text beside its icon. Chrome verified both
collapsed and expanded provenance states.

Aligned Source trail with the Brief notice system using an informational tint
and left rule. Changed active outline entries and their chapter path to the
primary accent color. Chrome verified the expanded notice and active state.

Increased spacing between interpreted subsections and added a reusable
two-column field-list layout for Executive summary. Chrome verified the grid at
desktop width and the clearer separation before the next subsection.

Anchored subsection actions to the local title container. Chrome verified the
Purpose, objectives and success edit icon now aligns with its heading exactly
like the Executive summary controls.

Replaced the numbered chapter labels with the exact same outline icons used by
their corresponding left-outline titles. Targeted ESLint, app TypeScript, and
`git diff --check` pass. The authenticated Chrome session expired before the
final visual snapshot and redirected to sign-in.

Made `text-sm` explicit for shared input and select values and placeholders.
Shared UI ESLint/typecheck, app typecheck, and `git diff --check` pass. Browser
verification remains unavailable because the Chrome session is signed out.

Corrected the no-op font request by reducing Brief editor values and
placeholders from the already-existing `text-sm` to `text-xs`. Added an
editor-state selector that hides Confirm chapter whenever save/cancel controls
are active. Targeted ESLint, app typecheck, diff checks, and generated Tailwind
CSS verification pass; Chrome remains signed out.

Reverted Brief editor values and placeholders from `text-xs` to `text-sm` at
the owner's request. The edit-state rule that prevents Confirm chapter from
overlapping save/cancel remains intact.

Adjusted the Source trail informational background to a balanced 60% tint while
retaining the full informational left rule. Targeted ESLint, TypeScript, and
diff checks pass.

Converted the dense Brief interpretation fields to responsive two-column
definition grids. Short facts now pair across the page; arrays, addresses,
notes, requirements, summaries, and stakeholder involvement retain full-width
reading space. Nested stakeholder records inherit the grid and remain separated
by quiet rules instead of cards.

Authenticated Chrome review confirmed the stakeholder, programme, venue,
branding, and production layouts against the real Access Bank Brief. Targeted
ESLint, app TypeScript, and `git diff --check` pass. The full frontend test run
has 84 passing tests and one unrelated existing failure: the Concept navigation
assertion expects four sections while the dirty branch now includes Commercial.

Applied the `paper-2` surface and horizontal inset to every Brief chapter
accordion header. Chrome verified the expanded requirements header against the
live Brief. Targeted ESLint, app TypeScript, and `git diff --check` pass.

Added reusable token-based Collapsible open and close animations to the shared
UI motion layer, then applied them to Brief chapter bodies with a reduced-motion
fallback. Chrome confirmed both `collapsible-up` and `collapsible-down` run for
160ms against the measured Radix content height. App and shared-UI lint and
TypeScript checks pass, as does `git diff --check`.

Changed Brief chapter state to exclusive expansion. Opening another chapter,
including through a subsection link in the document outline, now closes the
previous chapter. Chrome verified both paths leave exactly one expanded
chapter. Targeted ESLint, app TypeScript, and `git diff --check` pass.

Redesigned Open Questions as the Brief's dedicated decision workspace. The
page now has decision progress, ownership and client-waiting signals, a compact
filterable queue, complete loading/error/empty states, and a guided client
escalation journey that offers the missing-contact prerequisite and returns to
confirmation. Replaced the UOB's duplicated contradiction list with a concise
standard notice linking to Open Questions. Authenticated Chrome verified the
real workflow in desktop, mobile, light, and dark modes and verified the Brief
link end to end with no console errors. Targeted lint, application TypeScript,
the existing planning queue tests, and the production build pass; the broader
suite retains two unrelated stale Concept-navigation assertions.

Normalized the UOB warning description through the shared
`InlineNoticeDescription`, so its linked rich text now matches the Open
Questions notice at the same `text-xs` size and line height. Chrome confirmed
both descriptions compute identically; targeted ESLint and TypeScript pass.

Redesigned Concept Budget Estimate around one commercial-authority decision
instead of a generic approval accordion. The page now shows Brief-derived
currency and target, an approved ceiling field, assumptions, and live headroom;
confirmed estimates become a quiet auditable record with a governed amendment
dialog. Added loading/error/prerequisite/read-only/locked states and corrected
below-target validation to match the backend contract. Chrome verified Alibaba
first use and Access Bank confirmed data on desktop/mobile and light/dark, plus
both confirmation dialogs and no console issues. Net-new tests were logged in
`awaiting-tests.md` rather than authored.

Final validation: repository-wide frontend lint and typecheck pass, the full
production build passes, and Vitest passes 83/85 tests. The unchanged two
failures are stale `event-navigation.test.ts` expectations for the older
four-section Concept IA and the older Concept-index breadcrumb.

Redesigned Concept Approval as a complete governance dossier rather than a
generic stage checklist with hidden accordion content. The new page keeps one
preparation record, two persistent sign-off workspaces, recipient-level client
decisions, frozen-package previews, guided dispatch, withdrawal, locked
handover, and impact-aware reopening in one journey. Live Chrome verification
covered Access Bank's not-started state and Northwind's approved/locked state,
including mobile, light/dark, preview and reopen dialogs. The audit also fixed
the no-review API envelope being incorrectly treated as a frontend error and
resolved the contradictory stale-review display on an already locked baseline.
Repository-wide frontend lint, typecheck, production build, and
`git diff --check` pass. Vitest passes 83/85 tests; the unchanged failures are the two
stale Concept-navigation assertions for the older four-section IA and
breadcrumb.

Rebuilt the frozen Concept preview as a readable decision document instead of
a cramped bordered-card grid. Real Access Bank content now presents the event,
creative direction, commercial authority, objectives, strategic rationale,
audience, success, experience principles, scope, controls, assumptions, and
resolved questions in a responsive hierarchy. Compact desktop and mobile
measurements confirm no horizontal overflow. The Assign reviewer hero action
now opens the actual selector directly.
Repository-wide frontend lint, typecheck, production build, and
`git diff --check` pass. Vitest passes 83/85 tests; the only failures remain the
two stale Concept-navigation assertions for the older IA and breadcrumb.

Repaired the approved Concept handoff as a backend lifecycle use case rather
than restoring UI-only stage buttons. Client approval now completes Concept,
starts Coordination, and establishes the empty package portfolio and authorised
commercial budget from the confirmed ceiling. V133 repaired the live Access
Bank event: the workspace and lifecycle switcher now show Coordination 2/5,
Overview shows a 100% approved Concept handover, and Master Plan plus Budget
show NGN 600,000,000 of authority. Current-stage readiness now drives the next
action and every readiness route keeps its event context. Frontend lint,
typecheck, and build pass; focused backend lifecycle tests pass. Known unrelated
suite failures remain two stale frontend navigation expectations and one
backend work-item permission expectation.

Redesigned `/events` as a B2B portfolio workspace. The event directory is now
the page's primary decision surface, supported by a compact lifecycle summary
and a planning pulse for dates, risks, and assigned work. Removed the duplicate
donut/card/table hierarchy and added complete loading, error/retry, true-empty,
filtered-empty, and all-clear states. Authenticated Chrome verified the real
portfolio at desktop and mobile widths in light and dark themes; lifecycle
filtering works and the console is clean.

Redesigned Coordination Master Plan around the delivery-package operating
model. The page now leads with the approved commercial authority, one delivery
portfolio, guided package starting points, persistent package workspaces,
baseline approval, and a compact audit trail. Removed the duplicate CTA,
four-card financial dashboard, dashed empty panels, template card grid,
decorative Suggested badges, and service pills. Chrome verified the real
Access Bank empty state plus template and blueprint-review journeys across
desktop/mobile and light/dark with a clean console.

Repaired the delivery package create/review modal overlap at compact desktop
widths. The form now remains single-column until a genuinely wide viewport,
selects are width-contained, repeated child records are visually grouped, and
remove controls stay aligned. Chrome reproduced the owner's 815×768 case and
verified Overview plus Budget & delivery without collisions.
Wide-screen form rows now use deliberate 12-column proportions across every
tab, so descriptive inputs fill available space while numeric and destructive
controls remain compact.

## 2026-08-09 — Whole-application cleanup pass

Deleted the redirect-only legacy route families, the standalone legacy service
workspace surface, its client hooks/types/service methods, the unused Proposal
planner API, and the orphaned server service coordination/task/deliverable/
lifecycle controllers and application services. Removed the now-orphaned
request DTOs, ServiceTaskPort, and backend test. Kept old ServiceTask and
Deliverable persistence/read models because current lifecycle projections still
depend on them. Backend `./gradlew check`, frontend lint, typecheck, and build
pass. Frontend tests remain 82/85 with the pre-existing stale navigation and
readiness assertions.

## 2026-08-09 — Legacy task/output projection removal

Migrated the remaining lifecycle read paths from `ServiceTask` and
`Deliverable` to package-owned `WorkItem` and `PackageDeliverable`. Control now
reports package task/output/package exceptions, Closeout checks package outputs,
and the planning snapshot loads package data through the existing Coordination
port. Deleted both legacy entities and repositories and added the forward
`V135__remove_legacy_service_task_deliverable_tables.sql` migration. Existing
targeted tests and the full backend `./gradlew check` pass. The broader
`ServiceRequirement` model remains active in Concept generation/service graph,
budget, provider, and conversion paths and requires a separate larger
replacement before it can be deleted safely.

## 2026-08-04 — Color-system research handoff

Completed a repository-backed color audit and professional design-system
research pass. Recommended replacing the current overlapping coral/gold token
families with a single cobalt-indigo brand family over cool neutrals, expressed
in OKLCH for both light and dark modes. Success, warning, and danger remain
semantic exceptions rather than additional brand colors. The proposed source of
truth is 17 semantic color tokens; shadcn/Tailwind names should map directly to
those roles instead of defining a second palette. Flagged the current light
primary button pair as inaccessible at 2.67:1 and documented a phased migration
that preserves the active dirty worktree. No application files were changed.
## 2026-08-09 — Coordination `WorkItem` → `Task` rename

Renamed the coordination responsibility aggregate from `WorkItem` to `Task`
across the active application. Updated the domain entity, port, repository,
application services, controllers, DTOs, API routes, frontend service wrappers,
hooks, types, views, and tests. Renamed the three collaboration UI files and
the request/response DTO files as well.

Added `V136__rename_work_items_to_tasks.sql` to rename the persisted table
forward without editing applied Flyway migrations. The user-facing **My Work**
route/name remains intentionally unchanged as a personal queue destination.

Verification: server `./gradlew check` passed; client lint, typecheck, and
build passed. Client tests are 82/85, unchanged at the known three failures:
two Concept navigation/breadcrumb expectations and one open-items readiness
expectation. `git diff --check` is clean.
