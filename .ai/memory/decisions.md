# Architectural Decision Records (ADRs)

Format:
- **Title**: [ADR-XXX] Short descriptive title
- **Date**: YYYY-MM-DD
- **Status**: Proposed | Accepted | Deprecated | Superseded
- **Context**: Problem statement
- **Options Considered**:
- **Decision**: Chosen solution + justification
- **Consequences**: Pros, cons, risks

---

- **Title**: [ADR-020] Delivery packages are the Coordination commercial backbone
- **Date**: 2026-07-28
- **Status**: Accepted
- **Supersedes**: ADR-017, ADR-018, ADR-019, and the 2026-07-27 capability/service/task design
- **Context**: Budget headings, catalog services, planning-team assignments,
  and tasks were reconciled after being created independently. The system let
  a Concept estimate generate Coordination scope, mixed procurement/delivery/
  finance in one service lifecycle, and treated team membership as package
  accountability.
- **Decision**: Rebuild Coordination around `DeliveryPackage`, the accountable
  outcome boundary joining approved scope, delivery strategy, package
  assignments, allocations, provider engagements, work items, deliverables,
  dependencies, lifecycle, and health. Concept approves a commercial guardrail
  rather than a detailed service estimate. Coordination establishes the first
  executable package and budget baseline. Financial totals derive from package
  allocations and an append-only commercial ledger. Reporting categories never
  create scope.
- **Consequences**: The capability-driven generator and current budget/service/
  team collaboration workflows are replaced, not adapted. Valid identity,
  tenancy, 5C lifecycle, generic collaboration, file, notification, activity,
  and approval foundations may be reused. Applied migrations remain immutable;
  replacement schema uses new forward migrations. Full text:
  `docs/engineering/decisions/ADR-020-delivery-package-commercial-backbone.md`.

---

- **Title**: [ADR-019] The service catalog is the single vocabulary for scope, services, and money
- **Date**: 2026-07-26
- **Status**: Superseded by ADR-020 (2026-07-28)
- **Supersedes**: ADR-007 Slice 5 (`PlanProposalService` — AI plan synthesis validated against the catalog)
- **Context**: Eventorch described the same event in two vocabularies that never met. The budget estimate asked the AI for free-text cost lines ("Production and AV", "Demo Infrastructure"); the catalog held deterministic external services ("AV Production", "Hotel Accommodation"). The two were reconciled after the fact, so a budget line named "Catering" reported that it funded "Catering Service, Hotel Accommodation, Ground Transport Provider" — hotel rooms paid from a catering line. The Budget page and Master Plan disagreed about the same work, and a planner had no way to tell which line should fund a given service. Root cause: the budget line and the service were two independent inventions of one fact.
- **Options Considered**: (1) Keep both vocabularies and improve the reconciliation between them — treats the symptom, and the seam re-opens with every new brief. (2) ADR-007 Slice 5: let AI synthesise the plan body and validate it against the catalog — this is the mechanism that produced unmatched free-text lines in the first place. (3) Make the catalog authoritative and reduce the AI's job to selection and estimation against it.
- **Decision**: Option 3. A budget line **is** an external catalog service, one to one; a workstream is a grouping of services and is not itself budget-bearing. There is **no mandatory service baseline**: the AI selects services from the catalog by evaluating the whole Understanding of the Brief with `scope` as the foundation, returning a rationale that cites the UOB section justifying each one. It may not invent services. The previous `ServiceCondition` gates are retired from the selection path for two structural reasons — `mentionsAny(...)` searched only clarification-question text, assumption text, and the audience profile, never `scope` and never the UOB's own `transportAndLogistics`/`accommodation`/`catering` sections, so it keyword-matched the model's uncertainty rather than the brief's facts; and a floor can only add, never subtract, so unconditional `venue` gave a fully virtual town hall a Venue Hire service and a venue budget line. Selection is therefore **bounded, not deterministic** — the vocabulary is closed but subset choice may vary between runs, which is acceptable because the estimate is persisted and regeneration is a deliberate act under non-destructive merge. The floor's safety value is preserved inverted: a UOB section carrying real content that produced no service is surfaced for planner review. Service-bearing workstreams appear only when services select into them; the four lanes with no external services by design (Commercial & Supplier Management, Stakeholder Governance, Crew & Staffing, Closeout & Reconciliation) persist unconditionally, since they are internal accountability rather than groupings. Internal services carry no budget line and never appear in the estimate — internal work is collaborative effort, not spend, and modelling it as cost would fabricate spend against existing payroll. Scope the catalog cannot represent lands in an explicit itemised "Uncatalogued scope" holding line that blocks estimate acceptance until the planner maps it, accepts it as a one-off, or promotes it into the event type's catalog. Full design: `docs/product/catalog-driven-budget-and-services.md`.
- **Consequences**: One vocabulary across the Budget page, Master Plan, and service pages. The budget↔service link problem dissolves instead of being validated — a cross-lane link becomes structurally impossible rather than rejected at runtime. The AI operates on a constrained, testable contract, consistent with the schema-enforced `capabilityType` enum and the deterministic contingency floor. Updating an event type's services updates estimates, budgets, and plans coherently from one place. Costs: catalog completeness becomes load-bearing (around 40 external services defined today across all corporate subtypes, roughly a dozen of them applying to a generic corporate event) and needs real investment informed by actual briefs; the escape hatch could become a dumping ground if planners always choose "one-off" over "promote", so the one-off-versus-promote rate is the health metric for this decision; the service set is effectively fixed at estimate time, making regeneration a higher-stakes operation that must follow the non-destructive merge discipline. Applies to corporate events, where variability is scope and scale rather than kind — it must not be extended to arbitrary consumer events without revisiting that assumption.

---

- **Title**: [ADR-018] Budget, workstreams, and services as a control-account model
- **Date**: 2026-07-25
- **Status**: Superseded by ADR-020 (2026-07-28)
- **Supersedes**: ADR-017 in part — see below
- **Context**: The Budget page and the Master Plan disagreed on screen. Budget
  grouped by `EventCapability` ("Venue & Production"), Master Plan by catalog
  workstream name ("Venue & Site Operations"), services by a third free-text
  category. Nothing joined capability to workstream: `workstreams.capability_type`
  (V78) was never written by any code path and serialised as null forever. The
  gate deciding whether a service was generated at all,
  `capabilityMatchesCategory`, was many-to-many and let a line fund a service
  whose own lane reported under a different heading.
- **Decision**: Adopt the control-account model from earned-value practice.
  A workstream is the control account where budget is baselined; a service is a
  work package drawing an allocation from a line; the undecomposed remainder of a
  line is a named planning package. A budget line belongs to **exactly one**
  workstream — that is what makes an overrun attributable. Cost category becomes a
  seeded, org-extensible table (`cost_categories`, V115) and is a reporting rollup
  derived from the workstream, never an independent input. Regeneration merges on
  natural keys and never rebuilds.
- **Consequences**: `capabilityMatchesCategory` deleted, replaced by a two-tier
  gate — placed money matched on `workstream_id`, unplaced money on the lane's
  heading. Tier 1 keys on the lane rather than the shared heading, because two
  lanes report under Venue & Production and keying on the heading would generate
  production services nobody budgeted for. Added a Crew & Staffing lane, closing
  the one heading (Team & Delivery) that held budget no workstream could spend.
  Ambiguous backfills are left unplaced for the planner rather than guessed.
- **Supersession**: ADR-017's rule that "one line may fund services across
  several workstreams… `BudgetLine.workstreamId` stays unused" is withdrawn. A
  line funding several lanes is precisely what makes variance unattributable.
  Everything else in ADR-017 remains in force, and its open item — "no UI yet
  shows which budget line funds a given service" — is now closed.
- **Full text**: `docs/engineering/decisions/ADR-018-control-account-budget-model.md`
- **Verification caveat**: the backend suite runs on H2 with Flyway disabled, so
  a green `./gradlew check` says nothing about migration SQL. Migrations here were
  verified against real Postgres; that caught a `min(uuid)` call Postgres has no
  function for.

---

- **Title**: [ADR-017] The imported shared budget drives Coordination generation
- **Date**: 2026-07-25
- **Status**: Superseded by ADR-020 (2026-07-28) — previously refined ADR-016 (the workstream/responsibility/service
  separation is unchanged; this decides what causes a workstream to exist)
- **Context**: Coordination generation and the shared budget were two
  independent pipelines. Both read the same approved estimate document and then
  diverged: the budget bridge grouped estimate lines into hardcoded categories
  and wrote `BudgetLine` rows, while generation started from the static
  `CorporateEventCatalog` and used estimate-derived signals only to reactivate
  services already present in that catalog. Generation never read the persisted
  `budget_lines` table. The observable result was a Master Plan with 13
  workstreams against a Budget page with 7 lines, no queryable relationship
  between them, and no way for a planner to answer "why does this workstream
  exist?" or "what is paying for this service?". `BudgetLine.workstreamId` was
  declared but never written by any code path, and `ServiceRequirement.
  budgetLineId` — the real FK — was only ever set by a manual planner action,
  while generation wrote synthetic `estimate-line-N` strings that could never
  resolve to a row.
- **Options Considered**:
  1. Leave generation catalog-driven and add a reconciliation report showing
     budget/workstream mismatches — rejected: it surfaces the inconsistency
     without removing it, and still lets a planner hold workstreams the event
     has no money for.
  2. Make each budget line map 1:1 to a workstream — rejected: real lines span
     workstreams ("Broadcast and production" funds both AV and Media/PR), so
     the mapping would force artificial line splitting upstream.
  3. Gate generation on the imported budget, matching lines to services
     (many-to-many), with the catalog demoted to a manual library — accepted.
- **Decision**:
  - The planner journey is `UOB scope -> generated estimate (approved in
    Concept) -> imported shared budget lines -> generated workstreams and
    services`. Each step is a precondition for the next.
  - A catalog service is generated only when a real, persisted `BudgetLine`
    matches it by `capabilityType` (via the exhaustive
    `capabilityMatchesCategory` map) or by label text overlap. Brief/UOB
    evidence alone is no longer sufficient to create a service.
  - ~~The relationship is budget-line-to-service, not budget-line-to-workstream.
    One line may fund services across several workstreams; each service records
    the first matching line as its `ServiceRequirement.budgetLineId` FK at
    generation time. `BudgetLine.workstreamId` stays unused.~~
    **SUPERSEDED by ADR-018 (2026-07-25).** A line funding several lanes is what
    makes variance unattributable. `BudgetLine.workstreamId` is now the
    control-account link and a line belongs to exactly one workstream. The
    `capabilityMatchesCategory` map named above is deleted; see ADR-018 for the
    two-tier gate that replaced it. Do not implement from this paragraph.
  - A workstream survives generation if it owns at least one budget-backed
    service, OR if the catalog defines no external services for it at all and
    it carries internal responsibilities. Process and governance lanes
    (Commercial & Supplier Management, Stakeholder Governance) are exempt by
    design: they are the event team's own accountability, not purchased
    capability, so they have no budget line to point at.
  - `proposeCoordinationPlan`/`commitCoordinationPlan` refuse to run when no
    budget has been imported, mirroring the existing concept-lock gate, rather
    than generating a Master Plan containing only internal lanes.
  - The corporate catalog remains a supplementary library. Manually adding a
    workstream or service from it is an explicit planner override and is
    exempt from the budget requirement — that flow exists precisely for lanes
    the budget-driven pass did not produce.
  - Any code that narrows the catalog must do so once, through the shared
    `budgetScopedCatalog` helper. Merging generated output against the
    unfiltered catalog reinstates excluded services and is a defect.
- **Consequences**:
  - Master Plan and Budget describe the same event: every generated service
    can name the line funding it, and a planner can no longer accumulate
    workstreams with no financial basis.
  - Planners must import the estimate before Coordination generation. This is
    a deliberate ordering constraint, surfaced as an actionable 409, not a
    silent empty state.
  - Text matching between budget labels and catalog services became
    load-bearing, so it needs a stopword list; connective words in catalog
    slugs ("catering-and-hospitality") would otherwise match nearly anything.
  - Budget lines the planner adds by hand participate in generation exactly
    like imported ones — the gate is "a funding line exists", not "it came
    from the estimate".
  - Not addressed: no UI yet shows which budget line funds a given service.

---

- **Title**: [ADR-016] Separate workstreams, internal responsibilities, and external services
- **Date**: 2026-07-23
- **Status**: Accepted
- **Context**: The corporate planning catalog represented internal finance,
  stakeholder governance, approvals, follow-up duties, and planner actions with
  the same records used for provider services. This gave internal team members
  vendor/provider/readiness state and made the Services page look like a
  generic task list.
- **Options Considered**:
  1. Keep mixed catalog entries and filter selected categories in the
     application service or frontend — rejected because invalid service data
     still exists and every consumer must repeat the heuristic.
  2. Make workstreams external-service containers and send every internal
     responsibility directly to My Work — rejected because it removes the
     event-level accountability model and incorrectly implies work is assigned.
  3. Use neutral accountable workstreams with separate internal-responsibility
     and external-service children — accepted.
- **Decision**:
  - A service is an event capability contracted from an external venue,
    vendor, agency, specialist, or managed-service provider.
  - A workstream is an accountable delivery lane, not a service category.
  - Internal responsibilities are unassigned work items under their workstream
    until assignment; Master Plan owns the event-level view and My Work is only
    the assignee projection.
  - External services sit under the same workstream but remain a separate
    provider-facing model and are the only records shown in Services.
  - Master Plan owns workstream and internal-responsibility creation, editing,
    assignment, and removal. Services may attach an external service only to
    an existing Master Plan workstream.
  - The Concept-to-Coordination generation action lives in Master Plan.
    Services is a flat external-service register whose workstream reference is
    read-only context, with one global add-service flow.
  - Every user-facing service create, catalog-toggle, duplicate, or reassignment
    command must resolve an exact active workstream from the same plan. Service
    APIs cannot create lanes implicitly or persist arbitrary workstream codes.
  - Adding a corporate catalog workstream seeds its internal responsibilities
    but leaves all external services opt-in.
  - Specialist capabilities such as Budget retain their own domain records;
    responsibility records may point to that work but must not duplicate it.
  - A software integration supporting internal work does not create a service
    requirement by itself.
  - The source catalog enforces this boundary; downstream allow/deny heuristics
    are not the architecture.
- **Consequences**:
  - Services consistently support provider sourcing, proposals, contracts,
    delivery readiness, and vendor coordination.
  - Finance and stakeholder-governance duties cannot reappear through subtype
    generation or the catalog picker.
  - Internal-only workstreams remain useful in Master Plan without producing
    an empty group on Services.
  - Existing mixed snapshots require a temporary frontend compatibility filter
    until they are regenerated.

- **Title**: [ADR-014] The 5C event lifecycle is the application model
- **Date**: 2026-07-09
- **Status**: Accepted — supersedes ADR-013 (2026-06-14, "Event operating
  workspace is the canonical product strategy") entirely and the remaining
  lifecycle/navigation portions of ADR-012. ADR-013 (2026-06-13, "Backend
  layer discipline") is a different decision that shares the number by
  accident and remains fully in force.
- **Context**: The user directed a restructure of the entire application model
  (2026-07-09), explicitly discarding the capability-scoped primary
  navigation, the persistent-war-room framing of Coordination, and the V64
  concurrent per-phase activation model as distractions. A UI inventory found
  the existing shell noisy for structural reasons: three entry points for the
  same Service record, two permanent 391px rails duplicating nav concepts,
  eight mixed-abstraction top-level items, dead legacy routes, and internal
  jargon (UoB, Orchestration, Coordination Handover) leaking into planner
  labels.
- **Options Considered**:
  1. Keep the capability-scoped nav and declutter within it — rejected by
     explicit user direction.
  2. Implement the full 5C proposal literally (~67 leaf views across five
     stage trees) — rejected; it reproduces the noise with new labels and has
     no home for promotion/marketing.
  3. Adopt the 5C lifecycle as the application model — domain structure,
     state machine, navigation, and progress framework — with a hard noise
     discipline and a one-home-stage-plus-projections rule for every business
     capability. **Accepted.**
- **Decision**:
  - Lifecycle: `EventStage` = CONCEPT → COORDINATION → CONTROL → CULMINATION
    → CLOSEOUT, each with its own `StageStatus` (NOT_STARTED · IN_PROGRESS ·
    READY_FOR_GATE · COMPLETE) and an explicit exit gate. `currentStage` is
    derived. Stages are places, not locks — always navigable.
  - UI labels are the strict 5 Cs (user decision 2026-07-09).
  - Sequencing is full-stack: the backend stage model (new migration mapping
    V64 phase states onto stage states, gate endpoints, generalized
    stage-readiness engine) lands before the new frontend shell. No adapter
    over the old phase columns.
  - Control launches minimal: Control Centre (exceptions) + Risks (relocated)
    + Approvals (generalized); Budget Control and Change Requests follow.
  - Capabilities keep one home stage with projections elsewhere; one service
    surface (`/events/:eventId/services/:serviceId`); navigation shows only
    built views with at most six sub-items per stage; cross-cutting
    capabilities (WorkItem, notifications, comments, activity, permissions)
    are built once and consumed by every stage.
  - Canonical doc: `docs/product/event-lifecycle-workspace.md`. The former
    strategy is quarantined at
    `depricated/docs/product/event-operating-workspace.md`.
  - Promotion is not a stage: marketing/comms build-up is a Coordination
    workstream; event-day guest operations live in Culmination.
  - Amendment (2026-07-22): Budget is a shared financial spine at
    `/events/:eventId/budget`, not a Coordination navigation child. Concept
    projects the accepted estimate, Coordination develops the plan, Control
    governs variance, Culmination records live spend, and Closeout reconciles
    the same records. This supersedes the original Coordination-owned Budget
    row without changing the 5C lifecycle.
- **Consequences**:
  - Pros: navigation mirrors the planner's mental model and doubles as the
    progress framework; every view gets one unambiguous home; Culmination and
    Closeout become named build targets instead of an overloaded "Delivery";
    the projection rule prevents five disconnected mini-apps.
  - Cons: the V64 phase columns and activate/complete endpoints become legacy
    (immutable but superseded); the Plan/Delivery shell, its navigation
    constants, both persistent rails, and the phase-chip UI must be
    quarantined; product-doc-derived tests and links need updating.
  - Risks: Control ships thin and must not be padded with placeholder pages;
    the sequential stage display must not regress real overlapping work —
    stage statuses gate nothing, they only report.
  - The tool-ownership and capability-layer backend model (agreed 2026-06-13)
    and ADR-013 backend layer discipline are unaffected.

---

- **Title**: [ADR-013] Event operating workspace is the canonical product strategy
- **Date**: 2026-06-14
- **Status**: Superseded by ADR-014 (2026-07-09) — the 5C lifecycle replaces the capability-scoped navigation and operating-loop strategy
- **Context**: The application has strong planning intelligence but its views,
  tools, team records, token review pages, and lifecycle surfaces do not form a
  continuous collaboration and delivery loop. Prior strategy overemphasized
  plugin registries and a graph-centered war room before establishing shared
  work, contextual communication, persistent client/vendor collaboration, and
  complete lifecycle continuity.
- **Options Considered**:
  1. Continue expanding the plugin/tool catalogue.
  2. Replace Eventorch with or embed a complete project-management platform.
  3. Preserve the planning intelligence and assemble it into one event operating
     workspace with shared work, collaboration, delivery, finance, and history.
- **Decision**: Adopt `docs/product/event-operating-workspace.md` as the only
  major product goal. Preserve Understanding of the Brief, Big Idea,
  clarification questions, workstreams, services, risks, dependencies,
  readiness, and approvals as the planning intelligence layer. Build the
  product around the loop `Brief → Plan → Decisions → Assigned Work → Vendor
  Delivery → Live Execution → Financial Closeout → Learning`. Implement first
  through the clarification-question vertical workflow. Treat `depricated/` as
  invalid, quarantined historical material.
- **Consequences**:
  - Event Overview, My Work, Activity, and a shared service workspace become
    higher priority than new specialist tools.
  - Coordination is an operational workspace that may include dependency
    views; the graph is not the workspace itself.
  - Planner, team, client, and vendor surfaces project shared domain records
    through role-specific permissions.
  - Existing plugin/tool foundations may remain only where they support
    contextual service capabilities and persist domain output.
  - Conflicting, redundant, unreachable, incomplete, or unrelated active
    material is moved to `depricated/` after dependency verification rather
    than deleted.

- **Title**: [ADR-012] Event lifecycle, plugin architecture, and team dimension
- **Date**: 2026-06-09
- **Status**: Superseded — lifecycle and war-room portions by ADR-014 (2026-07-09), other portions by ADR-013 (2026-06-14) where they conflicted; the team-perspective model carries forward under ADR-014
- **Context**: ADR-007 modelled COORDINATION as the third sequential lifecycle phase (PLANNING → COORDINATION → EXECUTION) with a 5-slice migration to split service status enums. Three deeper gaps emerged from lifecycle modelling against Cvent and real-world event planning workflows:
  1. **Lifecycle gap** — COORDINATION as a sequential gate forced planners through a commitment phase before execution, which is not how teams work. The vendor relationship flows naturally from the service workspace tool (proposal sent) through the vendor portal (vendor responds) — no lifecycle gate is needed or correct.
  2. **Tool architecture gap** — no formal model existed for how business plugins are scoped and resolved. Tools were implicitly tied to views with no registry contract, no phase dimension, and no scope hierarchy.
  3. **Team dimension gap** — all tools were accessible by any authenticated user, making the model single-planner-centric. Real event execution requires a distributed team where each member works on their assigned services through phase-appropriate tools, vendors operate in a separate portal, and attendees access only the promotion surface.
- **Options Considered**:
  1. Keep ADR-007's sequential COORDINATION phase and 5-slice migration — rejected; coordination is continuous, not time-boxed, and the migration blast radius is no longer justified.
  2. Drop coordination entirely — rejected; the cross-phase graph view is a key differentiator that Cvent cannot replicate.
  3. Reframe COORDINATION as a persistent war room, introduce a three-scope plugin registry, and add an explicit team dimension — accepted.
- **Decision**: Three interconnected decisions locked together.

  **1 — Lifecycle: 4 sequential phases + 1 persistent war room**

  Sequential state machine (`EventStatus` enum):
  ```
  PLANNING → PROMOTION → EVENT_DAY → POST_EVENT → COMPLETED | CANCELLED
  ```
  COORDINATION is **not** a sequential phase. It is the persistent war room — a live graph of the full event structure, cross-phase state, and actionable nodes — always accessible at `/events/:id/coordination` regardless of `EventStatus`.

  `EventStatus` (sequential phase anchor, drives phase-gating) is separated from `EventOperationalStatus` (state within the current phase: DRAFT · ACTIVE · BLOCKED · COMPLETED). These are two orthogonal concepts that must not share a single enum.

  **2 — Plugin architecture: 3 scope registries + 2 external surfaces**

  Three planner-side plugin registries with typed contracts:
  ```
  eventPluginRegistry    resolve(pluginId)             cross-phase, one instance per event
                         budget-tracker · team-workspace · event-timeline

  phasePluginRegistry    resolve(phase)                scoped to one phase, cross-service
                         PLANNING   → plan-dashboard · big-idea · readiness
                         PROMOTION  → registration · event-website · marketing
                         EVENT_DAY  → run-of-show · checkin · incident-board
                         POST_EVENT → analytics · debrief · survey-mgr

  servicePluginRegistry  resolveFor(category, phase)   service workspace tool
                         VENUE_AND_SPACE / PLANNING  → venue-sourcing ✅
                         ACCOMMODATION  / PLANNING  → room-block
                         SPEAKERS       / PROMOTION → speaker-mgmt
                         … (one tool per category per phase)
  ```

  Two additional access surfaces outside the planner plugin registries:
  - **Vendor portal** — providers receive proposals, respond, track their delivery. Separate auth context.
  - **Attendee surface** — public-facing promotion tools: registration, event website, agenda.

  System tools (notifications, search, auth, i18n, a11y) are **not** plugins. They are built as monorepo packages, always mounted in the app shell, and never registered with any plugin registry.

  **3 — Team dimension: 4 access perspectives**

  ```
  PLANNER      Full access. All phases, all tools, all services. Owns the war room view.
  TEAM MEMBER  Scoped to their assigned services and the workspace tools for those services.
               Cannot see other members' work. War room filtered to ownerId = self.
  VENDOR       Vendor portal only. Their proposal, requirements, delivery status.
  ATTENDEE     Promotion public surface only. Registration, event website, agenda.
  ```

  Service ownership is the assignment mechanism: `service.ownerId` binds a service (and its workspace tool) to a team member. `WorkspaceToolProps.mode` ("planner" | "team-member" | "vendor") determines the rendered tool perspective. The existing `mode` field in `WorkspaceToolProps` was placed correctly and is the implementation anchor for this decision.

- **Consequences**:
  - **Pros**: COORDINATION becomes a genuine differentiator — Cvent has no equivalent cross-phase war room. The team model matches real-world event execution without forcing a single-planner mental model. The plugin registry is clean, extensible, and already partially implemented (`tool-registry` package, `tool-venue-rfp`, `mode` in `WorkspaceToolProps`). Each scope is independently buildable and shippable.
  - **Cons**: `EventStatus` / `EventOperationalStatus` split requires a Flyway migration to rename the column and update the enum. `service.ownerId` adds a nullable column to the services table. Team member scoping requires permission checks on service ownership in all service-level APIs.
  - **What replaces ADR-007's 5-slice migration**: The `PlannedService` aggregate, `ServiceCommitment`, status enum split, and `CoordinationSnapshotService` from ADR-007 are abandoned. The vendor relationship is handled end-to-end inside the service workspace tool (planner side) and vendor portal (provider side). Coordination state is read from workspace tool outputs by the war room graph — no separate coordination aggregate needed.
  - **AI placement** (unchanged from ADR-006, extended per phase): Brief extraction (PLANNING intake) · Plan synthesis / `PlanProposal` (PLANNING) · Requirement generation (service workspace, any phase) · Debrief generation (POST_EVENT). AI never mutates the database or sits in the critical path for state transitions.

---

- **Title**: [ADR-011] Event aggregate owns the professional brief
- **Date**: 2026-05-24
- **Status**: Accepted
- **Context**: Brief-first planning became unstable when raw brief state lived transiently in proposal responses and was temporarily copied through event description. Planning overview, brief intake, and snapshots could drift because no durable domain source owned the professional brief.
- **Options Considered**: Keep brief state in proposal responses only; store raw brief in event description; add a separate brief aggregate; embed brief source text into the Event aggregate.
- **Decision**: Embed `EventBrief` into `Event` and persist the raw professional brief in `events.brief_raw_text`. Existing canonical event fields remain first-class columns for search/readiness, while planning snapshots and planning UI derive brief-shaped forms from Event-owned brief state.
- **Consequences**: The planning phase has one durable source for brief intent. The UI can simplify around Event -> Brief -> Planning Snapshot. Future slices can expand `EventBrief` with structured sections/versioning without changing the aggregate ownership boundary.

---

- **Title**: [ADR-010] Make the professional brief the planning intake source of truth
- **Date**: 2026-05-24
- **Status**: Accepted
- **Context**: The fixed event form is too small for Eventorch's actual domain. A professional event brief carries richer planning facts: event details, objectives, audience, budget, venue requirements, agenda, technical requirements, risks, marketing, approvals, and deliverables.
- **Options Considered**: Keep the existing tiny event form and attach the brief as notes; replace the full planning model in one pass; introduce a planning-only living-form slice generated from the brief.
- **Decision**: Start with a planning-only living form. The raw brief is parsed into planning sections and fields with source labels/source text. The generated form is reviewable and editable in the UI before deeper coordination/execution automation is introduced.
- **Consequences**: The first slice avoids coordination/execution churn while moving the product toward brief-first planning. Future slices can persist richer brief documents and materialize coordination/execution work from the same brief source.

---

- **Title**: [ADR-001] Lock fullstack persona to Java Spring Boot and React/Next.js
- **Date**: 2026-05-09
- **Status**: Accepted
- **Context**: Shared blackbox context still referenced Node/Nest backend and Vue alternatives, which conflicted with this project's actual stack.
- **Options Considered**: Keep generic fullstack baseline; update project-specific blackbox context.
- **Decision**: Fullstack work for this project is Java 21+ Spring Boot on the backend and React/TypeScript Next.js App Router on the frontend.
- **Consequences**: Future agents must not apply Node backend or Vue frontend defaults; blackbox context files now encode the project-specific stack.

- **Title**: [ADR-002] Start Plan Engine inside the event bounded context
- **Date**: 2026-05-17
- **Status**: Accepted
- **Context**: Eventorch needs planning to behave as a service-plan engine, but the current backend already has `Event`, `Service`, `ServiceDependency`, budget, risk, and blueprint review models in the `event` bounded context.
- **Options Considered**: Create a new `planning` module and persistence model; reuse the existing event/service/dependency model with an application-level generator.
- **Decision**: Backend slice 1 keeps Plan Engine inside `modules/event`, using `PlanEngineService` and a deterministic in-code `PlanTemplateCatalog` to materialize missing services/dependencies through the existing tables.
- **Consequences**: Faster delivery and no schema churn for the first slice; generation is deterministic and idempotent. A persistent template catalog can still be introduced later if tenant-customizable templates become a product requirement.

- **Title**: [ADR-003] Store Plan Engine assumptions on the Event aggregate
- **Date**: 2026-05-20
- **Status**: Accepted
- **Context**: Plan generation used attendee count and budget as transient request inputs, which made the planner UI and snapshot lose the assumptions after refresh.
- **Options Considered**: Keep assumptions request-only; create a separate planning-assumptions table; add nullable planning fields to `events`.
- **Decision**: Store canonical Plan Engine assumptions as nullable `attendee_count` and `planning_budget` fields on `events`, and expose them through event APIs plus the Planning Snapshot.
- **Consequences**: Phase 1 avoids extra tables and keeps assumptions close to the event plan. Future configurable templates can still move richer assumption sets into dedicated definitions if tenant-specific planning rules require it.

- **Title**: [ADR-004] Wrap Plan Engine templates in Event Type Definitions
- **Date**: 2026-05-20
- **Status**: Superseded 2026-06-06
- **Context**: Plan Engine templates were deterministic but exposed only as raw service and dependency lists, making event-type planning expectations hard to test or show to planners.
- **Options Considered**: Keep templates as raw catalog methods; move templates directly to persistence; introduce an application-level definition abstraction first.
- **Decision**: Introduce `EventTypeDefinition` as the application-level source for required services, default dependencies, default assumptions, and planner-facing readiness expectations. Keep persistence for a later configurable catalog phase.
- **Consequences**: Superseded because the implementation was never connected to runtime generation or snapshot APIs. The inactive definition/form model was deleted; active planning uses the corporate catalog, normalized plan, and PlanningIssue contracts.

- **Title**: [ADR-005] Evaluate service readiness through explicit definition rules
- **Date**: 2026-05-20
- **Status**: Superseded 2026-06-06
- **Context**: Service readiness was inferred from status plus hardcoded snapshot checks, so planners could not see every missing requirement as first-class snapshot data.
- **Options Considered**: Keep hardcoded snapshot checks; move readiness fully to database rules; add explicit rule definitions to the in-code event type definition layer.
- **Decision**: Add `ServiceReadinessRequirement` rules to `EventTypeDefinition` and evaluate each service against those rules in Planning Snapshot. Expose each requirement's status, missing message, and action through the snapshot contract.
- **Consequences**: Superseded with ADR-004. Readiness remains implemented by the active corporate planning evaluator and snapshot service rather than the unused definition-rule model.

- **Title**: [ADR-006] Treat Plan Agent AI as structured interpreter, not execution authority
- **Date**: 2026-05-22
- **Status**: Accepted
- **Context**: Regex-first Plan Agent extraction created repeated false negatives and false positives for natural language intake, while free-form AI output could not safely control application actions.
- **Options Considered**: Continue expanding Java regex extraction; let AI directly drive event creation; introduce a structured AI interpretation contract with backend validation.
- **Decision**: Plan Agent now asks AI for a typed `PlanAgentInterpretation` containing intent, extracted fields, confidence, ambiguities, and suggested next action. Java remains authoritative for field validation, draft merging, missing-field readiness, service templates, and execution. Existing deterministic extraction is retained as fallback.
- **Consequences**: The architecture can handle natural language more flexibly without letting AI mutate application state directly. Future RAG or fine-tuning can improve the interpreter contract without changing the public Plan Agent API.

---

- **Title**: [ADR-007] Split planning, coordination, and execution into distinct phase contexts
- **Date**: 2026-05-23
- **Status**: Superseded by ADR-012 (2026-06-09)
- **Context**: User feedback after speaking to a working event planner surfaced that Eventorch's Plan Phase is doing the jobs of all three phases at once. Concrete evidence:
  - `PlanningSnapshotService` computes provider-assignment status, vendor confirmation gates, blocker chains, and execution status (`IN_PROGRESS`, `COMPLETED`) inside the same read that returns the plan blueprint (`server/.../snapshot/PlanningSnapshotService.java:354-503`).
  - `ServiceReadinessRequirementType` (in the `plan/` package) lists `PROVIDER_ASSIGNED`, `SCHEDULE_SET`, `DELIVERABLES_ADDED`, `DEPENDENCIES_SATISFIED`, `SERVICE_CONFIRMED` — five rules, none of them planning concerns. The Plan cannot be locked until every service satisfies all five, which forces the planner to do coordination work inside the planning UI.
  - `ServiceService.createService` sends a provider invitation the moment a service is created during planning (`server/.../application/ServiceService.java:62-64`), entangling vendor coordination with blueprint design.
  - One `ServiceStatus` enum (`NOT_ASSIGNED → ASSIGNED → CONFIRMED → IN_PROGRESS → BLOCKED → COMPLETED`) is the lifecycle for a service across all three phases, so the same row carries planning intent, coordination commitment, and execution health.
  - The frontend mirrors the leak: `_views/planning/` has 23 components (including provider badges, blocker reasons, confirmation gates); `_views/coordination/` has one stub that re-filters the same blueprint.
  - AI is wired only into brief intake (event type, attendees, budget, location). The plan body is a hard-coded 14-service Lagos catalog applied to every event type. AI never participates in shaping the actual plan content the planner sees.
- **Options Considered**:
  1. Keep the unified `PlanningSnapshot` and just rename UI sections — superficial, would not unblock the coordination view or reduce planner workload before handoff.
  2. Extract coordination into a sibling Spring module (new bounded context) in one shot — high blast radius, requires DB-level table renames and a single large migration; rejected because the project's existing slice-by-slice cadence is the safer pattern (consistent with ADR-002/004/005).
  3. Phase-gated split via incremental slices: trim the planning snapshot first, introduce `PlannedService` as a separate aggregate, build out coordination context UI, split `ServiceStatus` into three enums, then add AI plan-synthesis last. Each slice is independently shippable and reversible.
- **Decision**: Adopt option 3. Planning, coordination, and execution become three distinct contexts. Planning owns *design* (brief, planned services, dependency graph, plan budget, deterministic plan-only readiness). Coordination owns *commitments* (provider assignment, invitations, requirements, blockers, readiness scoring) and exposes its own snapshot service and UI surface. Execution owns *live delivery* (delivery state, health, incidents). Service lifecycle splits into three enums: `PlannedServiceState`, `CommitmentState` + `CommitmentReadiness`, `DeliveryState` + `DeliveryHealth`. The `PLANNING → COORDINATION` transition is the materialization event that turns each `PlannedService` into a `ServiceCommitment`. AI gains structured-interpreter touchpoints in each context (plan synthesis, requirement generation, change-impact analysis) with Java fallback paths and no direct DB authority, consistent with ADR-006.

  **Planning-only "Lock plan" readiness rules** (the new gate, replacing today's five coordination-flavoured rules):
  1. Event brief complete (type, date, location, attendees, budget).
  2. At least one planned service.
  3. Dependency graph is acyclic and every edge has a planning reason.
  4. Planning budget set; estimated service-budget total ≤ planning budget (or planner explicitly acknowledged over-budget).
  5. Planner approved the plan.

  **Migration sequence**:
  - **Slice 1** — Strip coordination and execution concerns out of `PlanningSnapshotService` and the planning checklist. Replace `ServiceReadinessRequirementType` with the five planning-only rules above. Remove `assignmentStatus / confirmationStatus / executionStatus / canConfirm / BlockedReason` from `PlanningSnapshotView`. Update `planning-setup-checklist.tsx`, `lock-blueprint.tsx`, `planning-overview.tsx`, `blueprint-services.tsx` to read the trimmed snapshot and drop provider-status badges from the planning Services view. No DB changes.
  - **Slice 2** — Introduce `planned_services` and `planned_dependencies` tables and a `PlannedService` aggregate inside the planning context. Plan Engine output writes there. Locking the plan publishes `PlanApproved` and materializes one `ServiceCommitment` (today's `Service` row) per `PlannedService`. Remove auto-invitation-on-service-create from `ServiceService`.
  - **Slice 3** — Build the real coordination context: `CoordinationSnapshotService`, coordination routes (`/coordination/services`, `/coordination/vendors`, `/coordination/readiness`), and move provider-status, blockers, confirmation gates into coordination views.
  - **Slice 4** — DB migration to split `ServiceStatus` into `commitment_state`, `commitment_readiness`, `delivery_state`, `delivery_health` columns; backfill from current values; replace `ServiceStatusStateMachine` with three separate machines; drop the old `status` column in a follow-up migration once code is fully cut over.
  - **Slice 5** — ~~Add `PlanProposalService` (AI plan-synthesis touchpoint). AI returns a typed `PlanProposal` (services with rationale, dependencies, removed/added vs. template); Java validates against the template catalog, recomputes budget, validates the graph, and presents the proposal to the planner for edit/accept.~~ **SUPERSEDED by ADR-019 (2026-07-26)** — never built. ADR-019 takes the opposite position: the catalog is authoritative and the AI selects and estimates against it rather than synthesising the plan body. Letting AI invent what the catalog lacked is what produced free-text budget lines matching no service. Do not implement this slice; see `docs/product/catalog-driven-budget-and-services.md`.

  **AI placement** (per phase, all typed, all with Java fallbacks):
  | Phase | Role | Output contract |
  |---|---|---|
  | Planning intake | Brief extraction | `BriefInterpretation` (today's `PlanAgentInterpretation`) |
  | Planning synthesis | Blueprint shaping | `PlanProposal { services[], dependencies[], rationale, removed[], added[] }` |
  | Coordination intake | Requirements per service | `RequirementChecklist { items[{label, blocking, autoFillable}] }` |
  | Coordination change | Change-impact analysis | `ImpactReport { affectedCommitments[], rebookSuggestions[] }` |

  AI must never mutate the database, be the source of truth for readiness or budget math, or sit in the critical path for state transitions.

  **Slice 1 implementation notes** (added 2026-05-23, locked by user after Planner phase):
  - **Rule 4 (budget)**: Slice 1 ships with strict semantics — `planningBudget != null && !overBudget`. No override flag. The ADR's "planner explicitly acknowledged over-budget" path moves to Slice 2 alongside the `planned_services` schema work.
  - **Rule 5 (planner approval)**: Slice 1 has no `plannerApprovedAt` column. The lock-plan POST request body carries `approval: true` and acts as the approval gesture; the four other rules are validated synchronously inside the same request. Durable approval state (column + timestamp) moves to Slice 2.
  - **Edge-state fields (`serviceEdges.sourceSatisfied`, `activeBlocking`)**: kept in Slice 1's snapshot contract. They depend on `CONFIRMED/IN_PROGRESS/COMPLETED` `ServiceStatus`, which is coordination-flavoured, but removing them in Slice 1 would degrade the graph view's edge styling before Slice 3 can reintroduce equivalent coordination-side rendering. Flagged for Slice 3 cleanup.
- **Consequences**:
  - **Pros**: Each phase has one job and one snapshot — the planner can hand off a plan as soon as the *shape* is right, not after doing all coordination work. The coordination view stops being a stub. AI gets a meaningful seat in plan synthesis without owning state. Each slice is independently shippable and reversible; Slice 1 is non-breaking from the DB's perspective.
  - **Cons**: Five-slice migration spans multiple sprints; intermediate states will have a renamed-but-not-split `Service` table (Slices 2-4) which adds short-term cognitive load. Some existing planning regression tests will be split between planning and coordination contexts and need re-homing.
  - **Risks**: Slice 4 (status enum split) is the only destructive DB change — must run after coordination code has consumed `commitment_state` for at least one release to allow rollback. Slice 5 depends on the AI gateway returning consistent typed proposals; the existing fallback path (current `PlanEngineService` template materialization) is preserved as the deterministic default so Slice 5 can ship dark and roll out behind a flag. The planning regression suite covering ADR-005's readiness requirements (`ServiceReadinessRequirementType`) is the most exposed test surface and will be rewritten in Slice 1.

---

- **Title**: [ADR-008] PlannedService aggregate with ID sharing
- **Date**: 2026-05-23
- **Status**: Superseded by ADR-012 (2026-06-09)
- **Context**: Plan Engine output needs a planning-context-only record that carries no coordination/execution concerns. The existing `Service` entity has provider, status, and delivery fields that belong to later phases. A new aggregate is needed, but maintaining parallel IDs across two tables requires a strategy.
- **Options Considered**: 1. Separate UUID for `PlannedService`, plus an ID mapping table — full decoupling but extra join. 2. Same UUID as `Service` — simpler, no mapping table, but ID space is coupled. 3. Use `Service.id` as a foreign key on `PlannedService` — adds FK constraint and requires Service to exist first.
- **Decision**: Use the same UUID for `PlannedService.id` as the corresponding `Service.id`. Pre-set the ID before persist (JPA's `@PrePersist` only generates when null). Both tables use independent sequences/auto-generation, so no collision. Dual-write inside the same `@Transactional`.
- **Consequences**: Simpler cross-reference, no mapping table, no FK from `planned_services` to `services`. Re-generation must pre-load existing `PlannedService` rows to avoid duplicate-key errors on `merge`. The ID coupling means `PlannedService` cannot exist without a corresponding `Service` row — fine because the Plan Engine creates both in one transaction.

---

- **Title**: [ADR-009] LockPlanRequest carries transient override flag
- **Date**: 2026-05-23
- **Status**: Superseded by ADR-012 (2026-06-09)
- **Context**: The BUDGET_WITHIN_PLAN lock-readiness rule requires the planner to explicitly acknowledge when planned services exceed the planning budget. The acknowledgement must be part of the lock request itself, not a pre-existing database field — it's a transient consent gesture scoped to a single lock attempt.
- **Options Considered**: 1. `boolean acknowledgeBudgetOverride` primitive — Jackson defaults `false` when omitted. 2. `Boolean acknowledgeBudgetOverride` with `@NotNull` — distinguishes absent from explicit false, but adds binding-time validation that's overly strict (the field is only relevant when over-budget).
- **Decision**: Use `boolean acknowledgeBudgetOverride` (primitive). The rule `overBudget && !acknowledgeBudgetOverride` safely rejects when the field is absent (defaults `false`). After lock succeeds, persist the override to `Event.planningBudgetOverrideAcknowledged`. Snapshot reads do NOT use the override — they show the raw budget status.
- **Consequences**: Cleaner API contract. The override flag is only meaningful during the lock call. Post-lock, the event status `PROMOTION` (next sequential phase per ADR-012) short-circuits lock-readiness before the budget rule is evaluated. No cross-field validation needed.

---

- **Title**: [ADR-013] Backend layer discipline — thin controllers, application service ownership, pure extraction engines
- **Date**: 2026-06-13
- **Status**: Accepted
- **Context**: Three concrete drift problems surfaced during the readiness-score bug investigation:
  1. `CorporateEventPlanController` is 1,047 lines and contains business logic (service-status cascade, impact analysis orchestration) that belongs in application services.
  2. `PlanImpactAnalyzer` (in `application/extraction/`) injects `EventRepository`, `ServiceRequirementRepository`, `PlanningIssueRepository`, and `PlanningDashboardSnapshotService` directly — violating the "pure engine" contract that `ProgressCalculator` and `PlanReadinessEvaluator` correctly follow.
  3. `computeProjectedReadiness` inside `PlanImpactAnalyzer` implements an ad-hoc deduction formula (flat -10 per HIGH service) with no connection to `ProgressCalculator`, causing the preview to predict one number while the real formula computes a completely different one.
  The `intake` module is correctly structured (port interfaces, swappable gateway implementations, stateless extractors). The `planning` module started the same way but drifted as complexity grew.
- **Decision**:
  1. **Controllers are HTTP translators only.** Each handler: parse input → call one application service → return DTO. Hard limits: handler body ≤ 15 lines, controller file ≤ 300 lines. Any logic beyond translation moves to a dedicated application service.
  2. **Application services own all orchestration and `@Transactional` boundaries.** Named after their use case. They may inject repositories directly only when the logic is a simple fetch-delegate; for non-trivial orchestration they depend on port interfaces.
  3. **`application/extraction/` classes are pure computation engines.** Zero repository injection. They receive pre-loaded domain aggregates as method arguments and return computed values. `PlanImpactAnalyzer` must be refactored to this contract.
  4. **Projection formulas must delegate to the canonical engine.** Any code that predicts readiness must compute it via `ProgressCalculator`, not implement a separate approximation.
  5. **AI-backed engines follow the `intake` port/adapter model.** Port interface in `application/port/`, implementations in `infrastructure/`.
- **Consequences**:
  - `CorporateEventPlanController` must be split. Impact and change-apply endpoints move to `EventImpactController`. Plan lifecycle endpoints stay in a slimmed core controller.
  - `ApplyEventChangesService` and `PreviewEventImpactService` must be extracted as application services that own the cascade logic.
  - `PlanImpactAnalyzer` must be refactored: remove repository injection, accept domain aggregates as parameters (or hide behind a port). The snapshot service fetches data and passes it in; the analyzer only computes.
  - `computeProjectedReadiness` must delegate to `ProgressCalculator` so preview and real readiness always agree.
  - The `intake` module remains the reference implementation for all future subsystems.

---

- **Title**: [ADR-015] Multi-recipient `Approval` settlement rule
- **Date**: 2026-07-19
- **Status**: Accepted
- **Context**: The Concept-journey comparison flagged that `Approval` only supported one named client recipient, while real client-side sign-off sometimes needs more than one decision-maker (e.g. business owner + procurement). `Approval.recipientContactId/name/email` were used throughout `ApprovalResponse`, `ClientPortalService`, and the frontend as a single value.
- **Options Considered**: 1. Cap at exactly two named approvers as new fixed columns — simplest schema, but arbitrary and still special-cased for exactly 2. 2. Replace the singular recipient fields entirely with a child collection — most "correct" but a bigger, riskier migration touching every existing read path. 3. Add an `approval_recipients` child table seeded with one row per existing approval, keep the existing singular columns as "the primary recipient" for the unchanged create/DRAFT flow, and make `approval_recipients` the sole source of truth for decisions.
- **Decision**: Option 3. `Approval.recipientContactId/name/email` stay exactly as they are (create/DRAFT flow unchanged). `ApprovalRecipient` (new entity, `approval_recipients` table, V108) is the authoritative record of who must decide and what they decided; `send()` seeds one row per recipient (primary + any added). Settlement rule: a `REJECTED`/`CHANGES_REQUESTED` decision from any one recipient settles the whole `Approval` immediately (fail-fast); an `APPROVED` decision only settles the whole `Approval` once every recipient row is `APPROVED` (partial approvals stay `SENT`, and fire a lighter "partial approval recorded" notification instead of the settlement-only `ApprovalDecidedEvent`).
- **Consequences**: A single-recipient approval (the overwhelming majority, today) behaves byte-identical to before — one recipient row trivially satisfies "every recipient approved." Multi-party sign-off is available to every `ApprovalSubjectType` for free (generic on the aggregate), not just `EVENT_PLAN`, though only the Concept gate's UI (`client-approval-gate.tsx`) was updated to expose adding recipients. `ClientPortalService.listByRecipientContact` had to move from a direct `recipientContactId` match to a join through `approval_recipients` so a co-recipient (not the primary) still sees the approval in their own portal.
