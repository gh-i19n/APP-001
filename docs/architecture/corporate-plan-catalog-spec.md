# Corporate Event Plan — Master Catalog Spec

> **Purpose.** Define the deterministic corporate-event template ("the package") that the
> planning phase instantiates. This is the artifact to argue about *on paper* before any
> code. It is the single source of truth for plan **structure**.
> Date: 2026-05-26.

---

## 0. Principles (decided)

1. **Deterministic.** Structure (workstreams, services, tasks, milestones, dependencies,
   risks) comes from this catalog — never invented by AI. AI is confined to **extraction**
   (brief → normalized facts). Extracted facts only *select, toggle, and fill* the template.
2. **Superset, curate down.** The catalog is the comprehensive superset of the corporate-event
   domain. Instantiation selects a relevant slice. The planner *removes* what doesn't apply
   rather than discovering what's missing. "Have and not need" > "need and not have."
3. **Composition, not one giant model.** `baseline + per-subtype overlay + conditional adders`.
   The superset stays exhaustive without dumping 200 irrelevant items into every plan.
4. **Tasks belong to the COORDINATION phase — not planning.** Decided 2026-05-26. The
   planning deliverable is **Workstream → Service + Dependencies + Risks** (plus budget,
   programme, stakeholders, readiness). Tasks/milestones/scheduling are a coordination-phase
   concern and are out of scope here. The task design below (§2.3, §6) is **kept for
   reference** but is deferred to coordination — do not build it in the planning slice.
5. **Scope = pre-event (planning) only.** We define the *capability graph* (what must be in
   place, how it depends, what could go wrong). We do not schedule or track work.
6. **One subtype slice at a time.** Prove the deterministic model end-to-end on a single
   subtype (CORPORATE_CONFERENCE — §11) before authoring the other 17.

---

## 1. Entity model

```
EventTemplate (corporate)
  └─ Workstream            responsibility lane, owned by a role        [PLANNING]
       └─ Service          a capability/provision the event needs      [PLANNING]
            └─ Task         scheduled unit of work realizing a service [COORDINATION — deferred]
            └─ Milestone    a gate / checkpoint                        [COORDINATION — deferred]
  Dependency                service→service ordering                   [PLANNING]
  Risk                      what could go wrong; attaches to service   [PLANNING]
```

**Planning-phase deliverable = Workstream + Service + Dependency + Risk.** The Task/Milestone
rows below are the coordination-phase design, recorded now so the service model anticipates
them (`taskTemplateSlugs`, `dependsOnSlugs`), but not built in planning.

**Service vs Task — the hard line:**

| | Service | Task |
|---|---|---|
| Part of speech | Noun ("Catering") | Verb ("Sign catering contract") |
| Answers | WHAT must be in place | HOW & WHEN it gets delivered |
| Carries | vendor, budget line, readiness status, requirements, deliverables | owner, date (T-minus), duration, dependencies, progress |
| Cardinality | one per capability | many per service |
| In planning phase | selectable / toggleable | **read-only** |

A generic Gantt tool (e.g. TeamGantt) has only tasks + milestones; it has no service layer.
Our package adds the service layer, and the **service→task mapping in the catalog is what lets
us auto-generate the schedule** instead of typing every task by hand.

---

## 2. Field superset per entity

These are the *complete* field sets — the "have and not need" target. Catalog templates
provide defaults; instantiation fills event-specific values; planner overrides.

### 2.1 Workstream (template fields)
| field | type | notes |
|---|---|---|
| slug | string (stable id) | e.g. `catering-and-hospitality` — never derived from display name |
| displayName | string | |
| description | string | |
| defaultOwnerRole | enum/string | "Catering Manager" |
| defaultPriority | LOW/MEDIUM/HIGH/CRITICAL | |
| temporalBand | PRE / AROUND / POST | the video's pre-/event-/post bands (informational) |
| includeByDefault | bool | baseline workstreams = true |

### 2.2 Service (catalog entry — expanded from today's `EventCatalogEntry`)
| field | type | notes |
|---|---|---|
| slug | string (stable id) | e.g. `catering` |
| workstreamSlug | string | FK to a workstream slug |
| displayName | string | |
| category | ServiceCategory enum | one of the 19 (§5) |
| defaultPriority | enum | |
| defaultTiming | PRE_EVENT/EVENT_DAY/HYBRID/POST_EVENT | when the activity occurs |
| defaultStatus | ServiceRequirementStatus | usually REQUIRED |
| requiredPhase | PLANNING/COORDINATION/EXECUTION | lifecycle gate it must be ready by |
| defaultOwnerRole | string | |
| defaultProviderType | INTERNAL_TEAM/VENUE_IN_HOUSE/PREFERRED_SUPPLIER/EXTERNAL_SUPPLIER/UNKNOWN | |
| budgetCategory | enum | which budget line it rolls into |
| riskIfMissing | string | impact statement |
| dependsOnSlugs | string[] | service-level deps → seed task/edge deps |
| defaultRequirements | Requirement[] | typical requirements (capacity, dietary…) |
| defaultDeliverables | string[] | typical outputs |
| complianceFlags | enum[] | e.g. INSURANCE, GDPR, HEALTH_SAFETY |
| accessibilityRelevant | bool | |
| sustainabilityRelevant | bool | |
| taskTemplateSlugs | string[] | → the task layer (§4) |
| inclusion | BASELINE / SUBTYPE / CONDITIONAL | how it enters a plan |

### 2.3 Task (template) — ⏸ COORDINATION PHASE, deferred (kept for reference)
| field | type | notes |
|---|---|---|
| slug | string (stable id) | e.g. `catering-sign-contract` |
| serviceSlug | string | parent service |
| displayName | string | "Sign catering contract" |
| description | string | |
| defaultOwnerRole | string | inherits service owner unless overridden |
| offset | T-minus expression | e.g. `T-25d` from event date, or relative to a milestone |
| duration | days | for the Gantt bar |
| dependsOnTaskSlugs | string[] | task→task ordering |
| isMilestone | bool | true → zero-duration gate |
| phaseBand | PRE / AROUND / POST | |
| optional | bool | included but planner-removable without warning |

### 2.4 Milestone
Modeled as a Task with `isMilestone=true` (e.g. `catering-confirmed`). Gates other tasks.

### 2.5 Dependency (instantiated)
| field | type | notes |
|---|---|---|
| fromType / toType | SERVICE / WORKSTREAM / TASK | polymorphic |
| fromSlug / toSlug | string | |
| type | FS / SS / FF / SF | finish-start etc. |
| criticality | enum | |
| reason | string | |
Seeded deterministically from `service.dependsOnSlugs` and `task.dependsOnTaskSlugs`.

### 2.6 Risk
| field | type | notes |
|---|---|---|
| slug | string | |
| risk | string | |
| likelihood / impact | enum | |
| mitigation | string | |
| linkedServiceSlugs | string[] | |
| inclusion | BASELINE / SUBTYPE / CONDITIONAL | |

---

## 3. Composition mechanism

```
plan.workstreams   = SHARED_WORKSTREAMS + workstreamExtras(subtype)   ← injected deterministically
plan.services      = SHARED_BASELINE
                   + subtypeExtras(subtype)
                   + conditionalAdders(extractedFacts)
plan.dependencies  = seedFrom(service.dependsOnSlugs)                 ← service-level only (planning)
plan.risks         = SHARED_RISKS + subtypeRisks(subtype) + conditionalRisks(facts)
# plan.tasks       = ⋃ service.taskTemplates                          ← COORDINATION phase, not here
```

**Critical fix vs today:** `plan.workstreams` is now produced *deterministically* from the
catalog, so every `service.workstreamSlug` always resolves to a persisted workstream. This
eliminates the split-brain orphaning ("30 services, 1 linked") — the AI no longer authors the
spine.

- **Baseline** = present in every corporate event (~90%).
- **Subtype overlay** = additions specific to one of the 18 subtypes.
- **Conditional adders** = rule-driven from extracted facts (multi-day → accommodation, etc.).
- **Planner edits** = final curation (remove/keep; cannot break referential integrity because
  every link is by stable slug owned by the catalog).

---

## 4. Baseline taxonomy (the 90%)

### 4.1 Workstreams (11, current — confirmed complete enough; review for gaps)
`venue-and-space` · `programme-and-content` · `registration-and-delegates` ·
`catering-and-hospitality` · `av-production-and-tech` · `branding-print-signage` ·
`communications-and-marketing` · `travel-accommodation-transport` ·
`risk-compliance-sustainability` · `stakeholder-governance` · `budget-financial-control`

> **Open completeness question:** do we need additional lanes — e.g. `ticketing-and-sales`
> (the video's "Ticket sales" phase), `legal-and-contracts` (split from risk/compliance),
> `sponsorship-and-exhibitors` (trade shows)? Flagged for the completeness pass.

### 4.2 Baseline services (current ~10 → target fuller set)
Confirmed today: `venue`, `catering`, `registration`, `av-production`, `branding-signage`,
`event-tech`, `communications`, `insurance-compliance` (+ budget/governance implied).

> **Completeness pass must add baseline services that nearly every corporate event needs but
> aren't yet modeled**, e.g.: `budget-management`, `programme-design`, `stakeholder-approvals`,
> `catering-dietary`, `signage-wayfinding`, `delegate-comms`, `data-privacy-gdpr`,
> `health-and-safety`, `post-event-survey`. To be enumerated and argued.

---

## 5. Service categories (19 — current enum, treated as complete)

VENUE_AND_SPACE · PROGRAMME_AND_CONTENT · SPEAKER_MANAGEMENT ·
REGISTRATION_AND_DELEGATE_MANAGEMENT · CATERING_AND_HOSPITALITY · ACCOMMODATION ·
TRANSPORT_AND_LOGISTICS · AV_AND_PRODUCTION · EVENT_TECHNOLOGY · BRANDING_AND_SIGNAGE ·
COMMUNICATIONS_AND_MARKETING · SECURITY_AND_ACCESS_CONTROL · ACCESSIBILITY_AND_INCLUSION ·
SUSTAINABILITY_AND_ESG · LEGAL_COMPLIANCE_AND_INSURANCE · AWARDS_AND_ENTERTAINMENT ·
MEDIA_PHOTO_VIDEO · FINANCE_AND_PROCUREMENT · GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT · OTHER

---

## 6. Task layer — worked example ⏸ COORDINATION PHASE (deferred, kept for reference)

Service **`catering`** (workstream `catering-and-hospitality`) → task templates:

| task slug | display | offset | dur | dependsOn | milestone |
|---|---|---|---|---|---|
| catering-shortlist | Shortlist caterers | T-90d | 5d | — | no |
| catering-rfq | Request quotes | T-80d | 7d | catering-shortlist | no |
| catering-tasting | Tasting / menu review | T-55d | 3d | catering-rfq | no |
| catering-select | Select caterer | T-50d | 2d | catering-tasting | no |
| catering-contract | Sign catering contract | T-45d | 5d | catering-select | no |
| **catering-confirmed** | **Catering confirmed** | **T-40d** | 0 | catering-contract | **yes** |
| catering-headcount | Confirm final headcount | T-14d | 1d | catering-confirmed | no |
| catering-dietary | Confirm dietary requirements | T-14d | 1d | catering-confirmed | no |

This single service yields 8 scheduled, dependency-ordered, owner-assigned tasks
**deterministically** from the package. The planner sees them read-only. Multiply across
~20 services → the full Gantt the video describes, with zero manual task entry.

> **Completeness pass:** define task templates for every baseline + subtype service. The
> *schema* above is what we lock now; the per-service task lists are the data-fill stage.

---

## 7. Subtype overlays (18 subtypes)

Enum: CORPORATE_CONFERENCE, LEADERSHIP_SUMMIT, PRODUCT_LAUNCH, AWARDS_GALA,
ANNUAL_GENERAL_MEETING, BOARD_MEETING, EXECUTIVE_RETREAT, TRAINING_WORKSHOP, SEMINAR,
NETWORKING_EVENT, INVESTOR_EVENT, PRESS_BRIEFING, COMPANY_TOWN_HALL, TEAM_OFFSITE,
CORPORATE_DINNER, RECRUITMENT_EVENT, TRADE_SHOW_EXPO, CLIENT_APPRECIATION_EVENT.

Today **10** have overlays; **8 are empty** (BOARD_MEETING, EXECUTIVE_RETREAT, SEMINAR,
NETWORKING_EVENT, COMPANY_TOWN_HALL, TEAM_OFFSITE, CORPORATE_DINNER, CLIENT_APPRECIATION).

Example overlay shape — `PRODUCT_LAUNCH` adds: `product-demo-station`,
`lead-capture-pipeline`, `media-press-kit`, `demo-rehearsal`.

> **Completeness pass:** every subtype gets an overlay (extra services + extra tasks +
> extra risks + any extra workstream). Empty overlays mean that subtype currently falls back
> to baseline only — acceptable but flagged.

---

## 8. Conditional adders (rule-driven from extracted facts)

| condition (from extraction) | adds |
|---|---|
| multi-day (≥2 distinct dates) | `accommodation` |
| mentions shuttle/transfer/coach/transport | `transport-logistics` |
| attendance > 100 OR VIP/press/public | `security` |
| mentions photography/videography/press/recap | `photography-videography` |
| mentions keynote/panel/speaker | `speaker-management` |
| mentions ESG/carbon/sustainability | `sustainability-reporting` |

> **Completeness pass:** expand conditions — e.g. international attendees → visa/travel;
> alcohol served → licensing; minors present → safeguarding; outdoor → weather contingency;
> livestream → streaming infra; exhibitors → booth management.

---

## 9. Out of scope (explicit)

- **Tasks, milestones, and scheduling** — these are the COORDINATION phase, not planning.
- Execution tracking (mark done, % progress, My-Tasks daily list).
- Event-day and post-event runtime features.
- Non-corporate event types (this package is corporate-only).
- All 17 non-conference subtypes until the conference slice (§11) is proven.

---

## 10. Completeness tracker

Planning phase (now):
- [ ] Lock the **field superset** for Workstream + Service + Dependency + Risk (§2) — main "complete" decision.
- [ ] Confirm/extend the **workstream** list (§4.1 open question).
- [ ] Enumerate the full **baseline service** set (§4.2).
- [ ] Define the **AI-extraction → deterministic-mapper contract** (normalized fact set that
      selects subtype, toggles conditionals, fills event values).
- [ ] Decide **persistence model**: generate-once-then-planner-edits (plan = user-owned state)
      vs regenerate-on-demand. **Recommended: generate-once-then-edit.**
- [ ] Per-subtype overlays + conditionals — **one slice at a time** (§7, §8), starting §11.

Deferred (coordination phase):
- [ ] Task field schema (§2.3), per-service task templates (§6), task-level dependencies, scheduling/T-minus.

---

## 11. Vertical slice — CORPORATE_CONFERENCE (the Elliott case study)

Prove the deterministic model end-to-end on one subtype before scaling. Definition of done:

1. **Extraction only from AI** — brief → normalized facts (subtype, dates, attendance, venue,
   budget, explicit inclusions/exclusions). No AI structure.
2. **Deterministic generation** for `CORPORATE_CONFERENCE`:
   - inject catalog **workstreams** (the 11 shared + any conference extras),
   - services = baseline + CONFERENCE overlay + conditionals,
   - every service's `workstreamSlug` resolves to an injected workstream,
   - seed **service-level dependencies** from `dependsOnSlugs` (fixes the dropped catalog deps),
   - **risks** = shared + conference + conditional.
3. **Persist + snapshot** with stable slugs; no orphans.
4. **UI** renders: workstreams with their services (rail), the service graph, the dependency
   graph (data-driven, not hardcoded positions), and risks — all from real data.
5. **Acceptance:** every generated service appears under exactly one workstream; workstream
   service counts equal what the rail shows; dependency edges all resolve to real endpoints;
   no AI-authored structure anywhere in the path.

Only after this passes do we author the next subtype overlay.
