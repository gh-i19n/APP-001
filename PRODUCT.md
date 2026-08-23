# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: agency and in-house **event planners** — lead planners and delivery leads — who orchestrate corporate events end-to-end, from an initial brief through client approval, vendor coordination, live execution, and financial closeout.

Secondary audiences (scoped, permission-gated views of the same event):

- **Client stakeholders** — review concepts, approve budgets and proposals, and follow status.
- **External vendors and freelancers** — respond to RFPs, coordinate services, and submit deliverables.

Canonical authority tiers (from `EventRole`): `LEAD_PLANNER`, `DELIVERY_LEAD`, `COLLABORATOR`, `REVIEWER`, `OBSERVER`. Organization types (from `OrgType`): `INTERNAL`, `AGENCY`, `VENDOR`, `FREELANCER`.

## Product Purpose

Eventorch is a multi-tenant SaaS platform for planning and running corporate events. It gives every actor a scoped view of one underlying event and carries it through a single lifecycle, so the planner never re-enters or re-derives the same state in a different tool or stage. Success is the planner running the event from brief to closeout in one workspace, with clients and vendors seeing the same truth through their own lens.

## Positioning

The **5C single-lifecycle model**: `Concept → Coordination → Control → Culmination → Closeout`. Every business capability (budget, workstreams, vendor services, risk, approvals) has one home stage in that lifecycle and projects into the others rather than being duplicated per stage. This is the mechanism a neighboring event tool could not truthfully copy — it is the product's organizing truth, not a UI framing.

## Operating Context

Planners run corporate events (including client-appreciation and similar formats per `CorporateEventSubtype`) by coordinating **packages** of vendor services: sourcing needs, issuing and evaluating RFPs, contracting providers, tracking deliverables, and managing budget treatment. The current refactor (`coordination-package-operating-model`) consolidates Coordination onto this package operating model.

Canonical coordination vocabulary:

- **Delivery strategies**: `INTERNAL`, `EXTERNAL`, `HYBRID`, `CLIENT_DIRECT`, `SPONSORED`, `IN_KIND`.
- **Budget treatments**: `TO_BE_ESTIMATED`, `CONTROLLED_BUDGET`, `CLIENT_DIRECT`, `SPONSORED`, `IN_KIND`, `INTERNAL_RESOURCE`.
- **Package team roles**: `ACCOUNTABLE`, `RESPONSIBLE`, `CONTRIBUTOR`, `REVIEWER`, `OBSERVER`.
- **Service engagement lifecycle**: `NEED_IDENTIFIED → BRIEF_READY → SOURCING → QUOTES_RECEIVED → RECOMMENDED → AWARD_PENDING → AWARDED → CONTRACTED → IN_DELIVERY → DELIVERED → ACCEPTED → CLOSED` (plus `CANCELLED`).

## Capabilities and Constraints

- 5C lifecycle enforced as `EventStage` with one home stage per capability; authorization is server-side (`EventPermissions`, `EventAuthorizationAction`).
- Bounded contexts: event intake, event planning (concept, coordination, control, culmination, closeout), provider management, invitation, organization, auth, onboarding.
- Frontend surfaces include dashboards, brief, planning, coordination (RFP builder, budget builder, services register), concept, control, culmination, closeout, catalog, collaboration, lifecycle, settings, and collaborators.
- Real-time collaboration and SSE-based live updates.
- Canonical terminology is durable and must not be renamed casually (5C stages, role and org enums, package model).
- **i18n**: full i18n was removed from the codebase; the product is currently English-only (the language toggle is a no-op stub). Whether internationalization is a future requirement is an open decision.
- Multi-tenant; each actor sees a scoped view of the same event.

## Brand Commitments

- Name: **Eventorch** (binding).
- The 5C stage vocabulary and the role/org terminology above are canonical and binding.
- No existing logo or brand identity is treated as a binding visual constraint at this time.

## Evidence on Hand

- `README.md` — product overview and the 5C model.
- The running implementation in `client/` and `server/` — domain enums, permissions, and surfaces are the source of truth for terminology and behavior.
- Absent and must not be fabricated: `docs/product/event-lifecycle-workspace.md` and `docs/engineering/` referenced in the README do not exist in the tree; `docs/sdlc/*` are empty templates. There are no real testimonials, customer names, case studies, benchmarks, or pricing to draw on.

## Product Principles

1. **One event, one truth** — every actor sees the same event through a scoped, permissioned view; state is never duplicated per actor.
2. **Lifecycle before features** — a capability lives in one home stage and projects elsewhere; it is not re-implemented per stage.
3. **Planner authority, plain language** — the planner orchestrates, and the UI translates internal enums into language a planner recognizes.
4. **Provenance over fabrication** — real, extracted, or confirmed facts are distinguished from unverified suggestions and are never dressed up as established truth.

## Accessibility & Inclusion

Accessibility is a confirmed product requirement; the specific conformance standard (e.g., WCAG version and level) is not yet established — an open decision to be recorded when set.
