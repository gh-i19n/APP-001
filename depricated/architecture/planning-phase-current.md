# Planning Phase — Current Architecture (as-built)

> Status: **descriptive snapshot of what exists today**, written to locate structural
> problems before redesign. Nothing here is aspirational — every box maps to real code.
> Date: 2026-05-26.

---

## 1. End-to-end generation pipeline

What happens when `POST /api/v1/planning/plans/{planId}/generate` is called.

```mermaid
flowchart TD
    A["POST /planning/plans/{planId}/generate\nCorporateEventPlanController"] --> B["CorporatePlanGenerationService.generatePlan(planId)"]

    B --> C["Load CorporateEventPlan + Normalization + Classification"]
    C --> D["Catalog lookup\ncatalogRegistry.forEventType(CORPORATE_EVENT)\n→ requiredServices(subtype) + applyConditionals\n→ requiredWorkstreams(subtype)"]
    D --> E["Build PlanGenerationPrompt\n(normalization, classification,\nbaselineServices, requiredServices hints,\nrequiredWorkstreams hints)"]

    E --> F{"aiPort.generatePlan(prompt)\nDeepSeek"}
    F -->|"empty / failed"| G["deterministicPlanGeneration()\nworkstreams + services + risks\nALL from catalog"]
    F -->|"AI plan"| H["AI plan\n(AI invents its own workstreams)"]

    G --> I["enrichObjectivesFromNormalization"]
    H --> I
    I --> J["normalize() #1\ncanonicalize ids → 'workstream-x', 'service-x'"]
    J --> K["mergeWithCatalog(plan, baseline)\nsynthesise/​backfill every catalog SERVICE\n(workstreams passed through UNTOUCHED)"]
    K --> L["normalize() #2\nre-canonicalize merged service ids"]

    L --> M1["persistWorkstreams\n(deleteByPlanId → save)"]
    L --> M2["persistServiceRequirements"]
    L --> M3["persistDependencyEdges"]
    L --> M4["persistRiskItems"]
    L --> M5["syncEventServiceCount"]
    M1 --> N["plan.status = PLANNING_READY\nplanRepository.save\nbrief.status = PLANNING_READY"]
    M2 --> N
    M3 --> N
    M4 --> N
    M5 --> N
```

**Key observation in the flow:** `mergeWithCatalog` injects the full catalog *service*
set, but the *workstream* list is whatever came out of step F. On the AI path, that
list is **AI-invented**. The catalog spine is never guaranteed into the workstream table.

---

## 2. What gets persisted (identity model)

```mermaid
erDiagram
    CORPORATE_EVENT_PLANS ||--o{ WORKSTREAMS : "plan_id"
    CORPORATE_EVENT_PLANS ||--o{ SERVICE_REQUIREMENTS : "plan_id"
    CORPORATE_EVENT_PLANS ||--o{ DEPENDENCY_EDGES : "plan_id"
    CORPORATE_EVENT_PLANS ||--o{ RISK_ITEMS : "plan_id"
    CORPORATE_EVENT_PLANS ||--o{ MISSING_FIELDS : "plan_id"
    CORPORATE_EVENT_PLANS ||--o{ PLANNER_ASSUMPTIONS : "plan_id"

    WORKSTREAMS {
        uuid id PK
        uuid plan_id FK
        string workstream_code "slug e.g. workstream-venue-and-space"
        string name
        string owner_role
        enum priority
    }
    SERVICE_REQUIREMENTS {
        uuid id PK
        uuid plan_id FK
        string service_code "slug e.g. service-venue"
        string workstream_id "STRING ref to workstream_code — NOT a real FK"
        enum status
        enum priority
        enum timing
        json dependencies_json "13 json blobs total"
        json risk_ids_json
    }
    DEPENDENCY_EDGES {
        uuid id PK
        uuid plan_id FK
        string from_id "string ref"
        string from_type "SERVICE | WORKSTREAM"
        string to_id "string ref"
        string to_type
        enum dependency_type "FS SS FF SF"
        enum criticality
    }
    RISK_ITEMS {
        uuid id PK
        uuid plan_id FK
        string risk_code
        json linked_service_ids_json "string refs"
        enum likelihood
        enum impact
    }
```

### The relationship glue is all *soft string references*, not foreign keys

| From | To | Mechanism | Enforced? |
|------|----|-----------|-----------|
| service → workstream | `service_requirements.workstream_id` == `workstreams.workstream_code` | string slug match | ❌ no FK, no constraint |
| dependency → service/workstream | `dependency_edges.from_id` / `to_id` == code | string match, polymorphic via `from_type`/`to_type` | ❌ |
| risk → service | `risk_items.linked_service_ids_json` ⊃ service code | JSON array of string codes | ❌ |
| service → risk | `service_requirements.risk_ids_json` ⊃ risk code | JSON array | ❌ |
| service → service (deps) | `service_requirements.dependencies_json` | JSON | ❌ |
| **task → anything** | — | **tasks are not persisted at all** | n/a |

Everything that makes the plan a *graph* lives as untyped string slugs or JSON arrays.
There is no referential integrity; correctness depends entirely on every producer
emitting matching slugs.

---

## 3. Snapshot → frontend flow

`GET /planning/plans/events/{eventId}/dashboard-snapshot` →
`PlanningDashboardSnapshotService.buildSnapshot` → React Query → `useEventorchDesignData`.

```mermaid
flowchart LR
    subgraph Server
      S1["buildSnapshot\nre-joins all soft refs at READ time"]
      S1 --> S2["WorkstreamNode\n{id, code, serviceIds[], progress}"]
      S1 --> S3["ServiceNode {id, serviceCode, workstreamId}"]
      S1 --> S4["DependencyEdge {fromId,toId,fromNode,toNode}"]
      S1 --> S5["RiskNode {id, linkedServiceIds[]}"]
    end
    subgraph Client["use-design-dashboard-data.ts"]
      C1["buildServices()\nby service.id"]
      C2["buildWorkstreams()\nclient join: service.workstreamId === workstream.code"]
      C3["buildRisks()\ndata-driven matrix"]
      C4["buildProgrammeTasks()\n⚠ SYNTHESIZED: services.slice(0,18)\nhardcoded start/span arrays"]
      C5["buildDependencyNodes/Edges()\n⚠ hardcoded positions + bezier paths\nslice(0,11) / slice(0,12)"]
    end
    S2 --> C2
    S3 --> C1
    S4 --> C5
    S5 --> C3
    C1 --> V["redesign views"]
    C2 --> V
    C3 --> V
    C4 --> V
    C5 --> V
```

Views and what they key on:

| View | Renders | Keys on |
|------|---------|---------|
| plan-dashboard | summary, objectives, DoD, workstream list | `event.*`, `definitionOfDone.*` |
| services-dashboard | service table + drawer | filter by `service.tone`; tab filter `service.workstreamId === workstream.id` |
| orchestration-rail | selected workstream's services | `workstream.serviceIds.includes(service.id)` |
| programme-dashboard | Gantt lanes | `task.lane === workstream.id` (tasks are **fake**) |
| dependencies-dashboard | node/edge graph | hardcoded positions; only edge presence is data-driven |
| risks-dashboard | 5×5 impact×likelihood matrix | `(risk.impact, risk.likelihood)` — genuinely data-driven |

---

## 4. Where the problems lie

### P1 — Split-brain spine: workstreams are AI-authoritative, links are catalog-deterministic ⛔ ROOT CAUSE
- Catalog services carry `workstreamSlug` from a fixed 11-workstream taxonomy
  (`SHARED_WORKSTREAMS`, CorporateEventCatalog.java:207-230).
- But persisted workstreams come **only** from `generatedPlan.workstreams()`, which on
  the AI path is invented by the model. `mergeWithCatalog` never injects catalog
  workstreams (PlanningServiceNormalizer.java:118-127 passes them through untouched).
- Result: catalog services point at workstream slugs that were never persisted →
  orphaned. Only the AI's own services (which reference the AI's own workstreams) link.
- **This is the "30 services, 1 linked" symptom.**

### P2 — No referential integrity anywhere
- Every cross-entity link is a soft string slug or a JSON array of slugs (see §2 table).
- Nothing prevents a dependency/risk/service from referencing a slug that doesn't exist.
- The snapshot re-joins these at read time with best-effort matching — drift is invisible
  until the UI shows zero.

### P3 — Tasks do not exist as data
- `WorkstreamDef.tasks` is a transient `List<String>`, serialized into
  `generated_plan_json` and never extracted. No table, no entity, no repository.
- The programme/Gantt view **fabricates** tasks client-side from `services.slice(0,18)`
  with hardcoded start/span arrays (use-design-dashboard-data.ts buildProgrammeTasks).
- There is no real unit of executable work in the model → coordination has nothing to track.

### P4 — Dependency graph is decorative, not structural
- Dependency **edges** are persisted, but the frontend renders them on **hardcoded**
  node positions and bezier paths, sliced to the first 11/12. Layout is not data-driven.
- Polymorphic `from_type`/`to_type` (SERVICE|WORKSTREAM) means the same edge table mixes
  granularities with no validation that both ends resolve.

### P5 — Identity is by mutable display-derived slug, not stable id
- `service_code` / `workstream_code` are slugs derived from names via `uniqueCode`/`slug`.
- Rename the display name and the slug (hence every soft reference to it) can shift.
- UUIDs exist on every row but are **not** used for the relationships — the slugs are.

### P6 — Three normalize passes papering over the model
- The pipeline runs `normalize → mergeWithCatalog → normalize` and the snapshot does
  prefix-tolerant matching, all to reconcile slug forms (`x` vs `workstream-x`). These are
  symptoms of P1/P5 — the producers don't agree on identity, so we keep re-canonicalizing.

### P7 — Catalog dependency knowledge is dropped
- `EventCatalogEntry.dependsOnSlugs` encodes deterministic service→service dependencies,
  but it is only piped into a service's `serviceDependencies.dependsOn` JSON — never lifted
  into top-level `DependencyEdge` rows. The deterministic dependency graph is lost.

---

## 5. One-paragraph summary

The planning phase is a pipeline that assembles a **graph** (services, workstreams,
dependencies, risks, and notionally tasks) but persists it as **disconnected rows glued by
mutable string slugs**, with no foreign keys, no task entity, and a structural spine
(workstreams) whose authorship flips between the deterministic catalog and the AI depending
on which path runs. The catalog knows the correct taxonomy; the AI is allowed to override
the part everything else hangs off. That mismatch — plus identity-by-slug and client-side
fabrication of tasks and dependency layout — is the source of the orphaned services today
and the coordination failures waiting downstream.
