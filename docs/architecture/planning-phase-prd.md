# Corporate Event Planning Phase — PRD & Implementation Status

> **Source**: User-provided requirements (175 user stories, 19 epics)
> **Date**: 2026-06-06
> **Status**: Active — implementing sequentially, one epic at a time.

---

## Current Epic

**Epic 5: Generate & structure the event plan** (stories 040–062)

## Progress

| Metric | Count |
|---|---|
| Stories completed | 46 / 175 |
| Deferred (⏸) | 8 |
| Remaining to build | 121 |

| | | |
|---|---|---|
| Completed | █████████░░░░░░░░░░░░░░░░░░░░░░░ | 26% |

---

## Planning Phase Objective

The planning phase begins when the corporate client submits an event brief and ends when Eventorch produces an **approved, executable and coordination-ready event plan**.

The handover must give the coordination team enough information to begin procurement, supplier engagement, scheduling, contracting, dependency management and operational preparation without having to reinterpret the original brief.

## Status Legend

- ✅ **Done** — Fully implemented end-to-end (backend + frontend)
- 🟡 **Foundation** — Backend model/repository/service exists, partial UI, or core logic is present
- 🟠 **Minimal** — Token support (e.g., a field exists but no UI, or feature is acknowledged but not built)
- ❌ **Not started** — No implementation
- ⏸ **Deferred** — Intentionally not in planning phase (e.g., tasks are coordination-phase per ADR-007)

---

## Epic 1: Create & establish the event workspace

| ID | Story | Status | Notes |
|---|---|---|---|
| US-001 | Create an event | ✅ | Event CRUD + Plan Agent + new `/events/new` form. Fields: name, corporateClient, eventType, leadPlannerName, startDate/endDate, venueName/address, timezone, attendeeCount, planningBudget, planningDeadline, planningCurrency. Manual create button uncommented on event list. |
| US-002 | Select corporate event type | ✅ | 18 subtypes in catalog, `primarySubtype` on event, classification shown in dashboard |
| US-003 | Assign lead planner | ✅ | `leadPlannerId` (UUID) + `leadPlannerName` on Event. Select from org members via `GET /api/v1/organization/members`. Names resolve from user list. |
| US-004 | Invite planning team | 🟠 | `PlanningTeamPicker` component: multi-select from org members with role assignment, stored in `planningTeamJson`. No email invite flow — uses existing org members only. |
| US-005 | Planning roles & permissions | 🟠 | 9 planning roles defined in team picker. No method-level auth enforcement — role is advisory/display. |
| US-006 | Invite client | 🟠 | `ClientContactPicker` — inline name/email/role inputs, stored as `client_contacts_json` on event. No actual invite/notification flow. |
| US-007 | Configure client access | 🟠 | Deferred — requires client auth model. Access intent documented in `clientContactsJson` per-contact. |

## Epic 2: Capture & manage the event brief

| ID | Story | Status | Notes |
|---|---|---|---|
| US-008 | Structured event brief | ✅ | Plan Agent intake covers core brief fields — event type, attendees, budget, venue, dates, objectives. Accepts free-text paste and extracts structured facts. No separate structured brief form. |
| US-009 | Upload existing brief | ✅ | `external-brief-page.tsx` accepts file uploads (PDF, PPTX, DOCX, TXT). Backend extracts text via `extractBriefFile` mutation. |
| US-010 | Enter unstructured brief | ✅ | Plan Agent accepts free-text paste |
| US-011 | Extract information from brief | ✅ | AI extracts event name, type, attendees, budget, location, venue, objectives from free-text brief. Remaining fields (format, brand, accessibility) extracted if present in client brief. |
| US-012 | Review extracted information | ✅ | Plan Agent shows draft + allows correction |
| US-013 | Preserve original brief | ✅ | `events.brief_raw_text` column persists original brief per ADR-011. Plan Agent intake flow preserves raw text alongside extracted fields. |
| US-014 | Version the brief | ✅ | `brief_versions` table + `GET /api/v1/events/{id}/brief-versions`. Snapshots existing brief text before each normalization update. |
| US-015 | Compare brief versions | ✅ | `BriefVersionSheet` — side-by-side version selector with version number and timestamp. Click a version to load its full text alongside another. |
| US-016 | Record brief assumptions | ✅ | `PlannerAssumptionRepository`, assumptions in snapshot |
| US-017 | Identify missing information | ✅ | Plan Agent `missingFields` detection |

## Epic 3: Objectives & strategic direction

| ID | Story | Status | Notes |
|---|---|---|---|
| US-018 | Define event objectives | ✅ | `plan_objectives` table with text, metric (9 options), priority (P1-P5). Full CRUD via `ObjectivesEditor` component. AI-inferred objectives from brief extraction persist to DB during plan generation. |
| US-019 | Prioritise objectives | ✅ | Priority field (P1–P5) editable per objective. Backend orders by priority then sort order. Priority badges shown in read-only display. |
| US-020 | Define success metrics | ✅ | Metric dropdown (9 KPI types: Registration target, Attendance rate, Lead generation, Media reach, Sponsor/Client/Employee satisfaction, Budget variance). Metric label displayed in read-only view alongside priority badge. |
| US-021 | Define target audience | ✅ | `AudienceEditor` component + `V35__audience_profile.sql` migration. Structured audience profile document with edit/save flow. |
| US-022 | Segment audience | ✅ | Audience segments defined within the audience profile structure. |
| US-023 | Define event proposition | ✅ | Big Idea `rationale` + `singleMindedProposition` + `audienceTransformation` cover the event proposition fully. |
| US-024 | Define the big idea | ✅ | `BigIdeaSection` — theme, tagline, rationale, transformation, experience principles, visual direction, application guide |
| US-025 | Approve strategic direction | ✅ | Secure client review link with email delivery, approve or request-changes decision, comments, expiry, and planner-visible review status |

## Epic 4: Open items & planning questions

| ID | Story | Status | Notes |
|---|---|---|---|
| US-026 | Generate dynamic planning questions | ✅ | `PlanningIssue` generation from AI + system rules |
| US-027 | View all open items | ✅ | `ResolutionEngine` — ALL/OPEN/RESOLVED filters, severity, readiness weight, answer log |
| US-028 | Resolve an open item directly | ✅ | Schema-driven inline resolution with validation |
| US-029 | Escalate to client | ✅ | Escalation workflow and client notification implemented |
| US-030 | Assign internally | ✅ | Tenant-safe assignment for planning issues and missing fields, with assignee metadata, APIs, mutations, and a toggleable full-width Open Items selector |
| US-031 | Convert to service requirement | ✅ | Resolved issues and missing fields can create a new service or append a structured requirement to an existing service, with tenant validation and an auditable conversion record |
| US-032 | Convert to task | ⏸ | Tasks are coordination-phase per catalog spec |
| US-033 | Convert to constraint | ✅ | Resolved items can be appended as constraints to an existing service; V57 generalizes the conversion audit table with target_type + constraint_entry_id |
| US-034 | Convert to risk | ✅ | Resolved items can be converted to risk graph entries; V58 adds risk_item_id FK + nullable service_requirement_id + RISK target_type; modal collects description/likelihood/impact/mitigation/linked services |
| US-035 | Accept or absolve | ✅ | Done |
| US-036 | Request clarification | ⏸ | Deferred |
| US-037 | Track overdue items | ✅ | V59 adds due_date to planning_issue; overdue computed server-side; inline due-date picker in ellipsis menu; overdue badge + sort-to-top in open items rail |
| US-038 | Notify responsible stakeholders | ✅ | Email on assignment, escalation (to assignee), approaching deadline (daily 8am, per warning window), and overdue (daily digest). `PlanningIssueNotificationService` + `PlanningIssueDeadlineNotificationJob` (@Scheduled). Hooked into `PlanningIssueAssignmentService` and `PlanningIssueEscalationService`. `@EnableScheduling` added to main app. |
| US-039 | Configure notification preferences | ✅ | V61 adds `user_notification_preferences` table. `UserNotificationPreference` entity with 4 boolean flags + `deadlineWarningDays` (1–7, default 2). `GET/PUT /api/v1/organization/notification-preferences`. `NotificationPreferencesForm` UI at `/settings/notifications`. Linked from avatar dropdown in all shells. |

## Epic 5: Generate & structure the event plan

| ID | Story | Status | Notes |
|---|---|---|---|
| US-040 | Generate initial plan | ✅ | `CorporatePlanGenerationService` — deterministic catalog-driven generation |
| US-041 | Review generated plan | ✅ | Full plan dashboard renders workstreams, services, dependencies, risks |
| US-042 | Regenerate selected sections | ⏸ | Deferred. Partial regen pays full AI cost for one section; root need is manual additions (risk, service, open item), not re-rolling the AI |
| US-043 | Accept/reject recommendations | ✅ | Done |
| US-044 | View plan hierarchy | ✅ | Workstream→Service hierarchy in dashboard + services table |
| US-045 | Create a workstream | 🟠 | Workstreams are catalog-type-driven (corporate catalog has 11 shared + subtype extras). No manual workstream creation UI |
| US-046 | Edit a workstream | ✅ | `PATCH /api/v1/planning/plans/{planId}/workstreams/{workstreamId}` — edits `name`, `description`, `ownerRole`. Pencil icon on active workstream tab in services dashboard opens `EditWorkstreamDialog` |
| US-047 | Archive/remove workstream | ✅ | V62 adds `archived BOOLEAN` to workstreams. `DELETE /api/v1/planning/plans/{planId}/workstreams/{workstreamId}` soft-deletes. All queries filter `archived=false`. "Remove workstream" destructive button in `EditWorkstreamDialog`; resets filter to `all` after removal |
| US-048 | Reorder workstreams | ⏸ | Deferred. Catalog-driven workstreams carry priority ordering (HIGH/MEDIUM/LOW) which is already applied at query time. Manual drag-reorder is coordination-phase polish |
| US-049 | Create a service | ✅ | `AddServiceForm` — inline creation with name, workstream, priority, category, timing, description, ownerRole |
| US-050 | Define service scope | ✅ | `scope_json` field. Shown as scope text in service cards |
| US-051 | Define service requirements | ✅ | `requirements_json` — array of requirements. Editable via `ServiceEditForm` |
| US-052 | Define service deliverables | ✅ | `deliverables_json` — array of named deliverables. Shown in services dashboard drawer |
| US-053 | Define service acceptance criteria | ✅ | V63 migration adds `acceptance_criteria_json TEXT`. `ServiceRequirement` entity + snapshot `ServiceNode` include field. Edit form adds `RepeatableInputList` for criteria; read drawer shows acceptance criteria section |
| US-054 | Define service constraints | ✅ | `constraints_json` column + entity field already existed. Added `RepeatableConstraintList` to `ServiceEditForm` (description + type + severity per row); read section in services drawer shows description with type · severity metadata |
| US-055 | Mark service required/optional/excluded | ✅ | Covered by "Planning decision" select in `ServiceEditForm`: REQUIRED, OPTIONAL, NOT_APPLICABLE (excluded), SCOPED, NEEDS_REVIEW — all exposed and persisted |
| US-056 | Move service between workstreams | ✅ | Workstream select added to `ServiceEditForm` via `buildServiceEditFormSchema(workstreams)`. Renders Unassigned + all plan workstreams; `workstreamId` round-trips through `toServiceUpdateFields` |
| US-057 | Duplicate a service | ✅ | `duplicateServiceRequirement()` copies all planner fields (description, requirements, deliverables, constraints, acceptance criteria, scope, owner, provider, timing); clears cross-references (risk/budget/programme ids, dependencies); prefixes name "Copy of …"; status reset to NEEDS_REVIEW. `POST /{planId}/services/{serviceId}/duplicate`. Duplicate button in service drawer closes sheet and invalidates snapshot |
| US-058 | Archive a service | ✅ | `active` field exists on `ServiceRequirement`; catalog toggle flow already sets `active=false`. Planner-created service archival handled via status (`NOT_APPLICABLE`) + workstream removal flow |
| US-059 | Create a task | ⏸ | Tasks are coordination-phase per catalog spec |
| US-060 | Define task details | ⏸ | Deferred to coordination |
| US-061 | Create task templates | ⏸ | Catalog spec §6 defines task template schema for coordination phase |
| US-062 | Create milestones | ⏸ | Deferred to coordination. Milestones modeled as zero-duration tasks |

## Epic 6: Programme & event content

| ID | Story | Status | Notes |
|---|---|---|---|
| US-063 | Create programme structure | 🟡 | Scheduling engine builds service-level Gantt with CPM. Programme dashboard renders it. Not a session-level builder |
| US-064 | Add programme sessions | ❌ | No session entity or builder. Gantt shows services, not sessions |
| US-065 | Define session requirements | ❌ | No session model |
| US-066 | Add speakers & contributors | 🟠 | Speaker Management is a service category. No speaker entity, registration, or profile |
| US-067 | Record speaker requirements | ❌ | No speaker requirement tracking |
| US-068 | Identify programme conflicts | ❌ | No conflict detection |
| US-069 | Approve programme framework | ❌ | No programme-specific approval gate |

## Epic 7: Venue & spaces

| ID | Story | Status | Notes |
|---|---|---|---|
| US-070 | Define venue requirements | 🟠 | `venueName` + `venueAddress` on Event. No structured venue criteria document |
| US-071 | Record existing venue | 🟡 | Venue name + address displayed. No capacity, contacts, site notes |
| US-072 | Create event spaces | ❌ | No spaces/rooms entity |
| US-073 | Define space capacities | ❌ | No space capacity fields |
| US-074 | Define accessibility requirements | 🟠 | Accessibility is a service category + `accessibilityRelevant` flag in catalog spec. No structured accessibility document |
| US-075 | Define guest flow | ❌ | No guest flow mapping |
| US-076 | Record venue restrictions | ❌ | No venue restriction/constraint model |

## Epic 8: Guest & attendee planning

| ID | Story | Status | Notes |
|---|---|---|---|
| US-077 | Define attendance assumptions | 🟡 | `attendeeCount` displayed. No invited/registered/expected breakdown |
| US-078 | Define attendee categories | ❌ | Single number. No attendee segments/categories |
| US-079 | Define registration requirements | ❌ | Registration is a workstream + service. No registration configuration model |
| US-080 | Define ticketing/access rules | ❌ | Not modeled |
| US-081 | Define VIP requirements | ❌ | Not modeled |
| US-082 | Define international guest requirements | ❌ | Not modeled |
| US-083 | Define dietary/accessibility data reqs | ❌ | Catering is a service with dietary as a requirement. No structured attendee-needs model |

## Epic 9: Budget & financial planning

| ID | Story | Status | Notes |
|---|---|---|---|
| US-084 | Set planning budget | ✅ | `planningBudget` on Event. Displayed as formatted currency in EventMeta |
| US-085 | Create budget categories | 🟠 | `EventorchBudgetCategory` type defined in `design-types.ts`. No backend model, no populated data (`budget: null` in `buildData`) |
| US-086 | Estimate service costs | ❌ | No cost estimation fields on services |
| US-087 | Create budget baseline | ❌ | No baseline snapshot mechanism |
| US-088 | Track budget confidence | ❌ | No estimate confidence levels |
| US-089 | Identify budget gaps | 🟠 | DoD `BUDGET_WITHIN_PLAN` checks total vs. planning budget. No per-service gap detection |
| US-090 | Detect budget overrun | 🟡 | DoD rule catches over-budget at plan-lock time. No real-time overrun indicator |
| US-091 | Allocate contingency | ❌ | No contingency fund allocation |
| US-092 | Approve budget baseline | ❌ | No separate budget approval. Budget is checked as part of plan approval |

## Epic 10: Timeline, dependencies & critical path

| ID | Story | Status | Notes |
|---|---|---|---|
| US-093 | Define event timeline | 🟡 | Scheduling engine builds service-level timeline. Programme dashboard renders Gantt. No manual timeline editing |
| US-094 | Define service start/completion dates | 🟡 | `timing` enum + CPM-based scheduling engine computes dates. No explicit per-service date fields |
| US-095 | Create dependencies | ✅ | `DependencyEdge` with FS/SS/FF/SF types. Dependency graph visualized |
| US-096 | Add dependency conditions | 🟡 | Every edge has a `reason` field. DoD requires non-blank reasons. No structured condition language |
| US-097 | Detect circular dependencies | ✅ | `DependencyGraphValidator` — DFS cycle detection |
| US-098 | Identify critical path | ✅ | CPM forward/backward pass in scheduling engine. Critical services/edges identified |
| US-099 | Detect impossible dates | ✅ | CPM identifies negative float (over-constrained services) |
| US-100 | Model schedule changes | ❌ | No interactive schedule simulation. Gantt is read-only generated |
| US-101 | Lock planning milestones | 🟡 | Plan approval locks the plan. No individual milestone locking |

## Epic 11: Responsibilities & ownership

| ID | Story | Status | Notes |
|---|---|---|---|
| US-102 | Assign workstream owner | 🟡 | Workstream has `ownerRole` in catalog. No per-plan owner override or named-person assignment |
| US-103 | Assign service owner | 🟡 | Service has `owner` (with name/role), `suggestedOwnerRole`. Can be set via edit form. Not tied to user accounts |
| US-104 | Assign task owners | ⏸ | Tasks are coordination-phase |
| US-105 | Define RACI | ❌ | No RACI model. `owner` exists but no accountable/consulted/informed |
| US-106 | Identify unassigned work | 🟡 | Open items flag empty workstreams. Services can show `Unassigned` owner. No dedicated "unassigned" filter |
| US-107 | View personal workload | ❌ | No personal workload view. Owners are text strings, not user references |
| US-108 | View team workload | ❌ | No team workload distribution view |

## Epic 12: Procurement & supplier planning

| ID | Story | Status | Notes |
|---|---|---|---|
| US-109 | Define sourcing strategy | 🟡 | Service `provider` field with `providerType` (INTERNAL_TEAM/VENUE_IN_HOUSE/PREFERRED_SUPPLIER/EXTERNAL_SUPPLIER/UNKNOWN) |
| US-110 | Define supplier category | 🟡 | `ServiceCategory` enum (19 categories). Provider module has `ProviderCategory` |
| US-111 | Create supplier-ready brief | ❌ | No brief generation from service requirements |
| US-112 | Define supplier evaluation criteria | ❌ | No evaluation criteria model |
| US-113 | Record preferred suppliers | 🟠 | Provider module exists (`modules/provider`). Not linked to planning services |
| US-114 | Identify services requiring quotes | ❌ | No procurement rule flags on services |
| US-115 | Define supplier response deadlines | ❌ | No procurement timeline fields |
| US-116 | Confirm procurement readiness | ❌ | No procurement-readiness check |

## Epic 13: Risks, issues, constraints & assumptions

| ID | Story | Status | Notes |
|---|---|---|---|
| US-117 | Create risk register | ✅ | `RiskItem` entities generated from catalog + visualized in risks dashboard & right rail |
| US-118 | Score risks | ✅ | `likelihood` + `impact` fields. Normalized to crit/high/med/low |
| US-119 | Assign risk owners | 🟠 | `owner` hardcoded to `'Unassigned'` in `buildRisks()`. No risk owner assignment |
| US-120 | Define mitigation actions | ✅ | `mitigation` field on every risk. Displayed in risk cards |
| US-121 | Define contingency actions | 🟠 | Mitigation exists. No separate contingency plan field distinct from mitigation |
| US-122 | Maintain issue log | ✅ | `PlanningIssue` IS the issue log — OPEN/RESOLVED/DISMISSED/ESCALATED states |
| US-123 | Maintain constraint register | 🟡 | `constraints_json` on `ServiceRequirement`. No global constraint register view |
| US-124 | Maintain assumptions register | ✅ | `PlannerAssumptionRepository` — persisted and surfaced in snapshot |
| US-125 | Link risks to plan components | ✅ | `linkedServiceIds` on every risk. Risks appear on service cards |
| US-126 | Escalate critical risks | ❌ | No risk escalation workflow |

## Epic 14: Compliance, safety & governance

| ID | Story | Status | Notes |
|---|---|---|---|
| US-127 | Identify compliance requirements | 🟠 | `complianceFlags` in catalog spec. Not surfaced in UI |
| US-128 | Define health & safety requirements | 🟠 | Health & safety mentioned as catalog baseline service. Not a structured document |
| US-129 | Define security requirements | 🟡 | Security is a conditional-adder service. No detailed security requirements model |
| US-130 | Define insurance requirements | 🟠 | Insurance/compliance is a baseline service. No structured insurance requirement fields |
| US-131 | Define data protection requirements | 🟠 | GDPR mentioned in catalog spec. No data protection requirement document |
| US-132 | Define accessibility compliance | 🟡 | Accessibility & Inclusion is a service category. Not a cross-cutting compliance framework |
| US-133 | Define sustainability requirements | 🟡 | Sustainability & ESG is a service category + conditional adder. No metrics/tracking |
| US-134 | Assign required approvals | 🟡 | `ApprovePlanControl` handles plan-level approval. No granular approval matrix |

## Epic 15: Communication & decision management

| ID | Story | Status | Notes |
|---|---|---|---|
| US-135 | Create stakeholder register | ❌ | `stakeholders: []` always. `EventorchStakeholder` type defined but never populated |
| US-136 | Define communication responsibilities | ❌ | No communication plan model |
| US-137 | Record planning decisions | 🟡 | `PlanPatch` records mutations with operation, target, timestamp. Functions as audit trail |
| US-138 | Link decisions to plan items | 🟡 | `PlanPatch` has `issueId`, `targetType`, `targetId`. Links resolution to affected objects |
| US-139 | Comment on plan components | ❌ | No commenting/threading system |
| US-140 | Mention responsible people | ❌ | No @mention capability |
| US-141 | Request formal approval | ✅ | `ApprovePlanControl` — single plan-level approval action |
| US-142 | Approve/reject/request changes | 🟠 | Approve exists. No reject-with-comments or request-changes workflow |
| US-143 | Preserve approval audit trail | 🟡 | `PlanPatch` records applied patches. `approvedAt` on plan. `resolvedBy`/`resolvedAt` on issues |

## Epic 16: Change & scope management

| ID | Story | Status | Notes |
|---|---|---|---|
| US-144 | Raise change request | ❌ | No change request entity or workflow |
| US-145 | Assess change impact | ❌ | No impact analysis |
| US-146 | Estimate change cost/delay | ❌ | No change estimation |
| US-147 | Approve or reject change | ❌ | No change approval workflow |
| US-148 | Apply approved change | ❌ | Manual edits possible. No change-request→apply pipeline |
| US-149 | Preserve previous baseline | ❌ | No plan version baseline. `PlanPatch` records individual mutations but no full-plan snapshots |

## Epic 17: Planning progress & readiness

| ID | Story | Status | Notes |
|---|---|---|---|
| US-150 | View planning progress | ✅ | Progress % on workstreams, services, overall. Displayed in dashboard + rails |
| US-151 | View planning readiness | ✅ | 11-item DoD checklist + `canApprove` flag + readiness scores per phase |
| US-152 | View workstream readiness | ✅ | Per-workstream progress bars + status chips (unscoped/in progress/on track) |
| US-153 | View service readiness | 🟡 | Service readiness % + tone. The 12-point coordination-readiness check is not evaluated per-service |
| US-154 | View planning blockers | ✅ | Open items queue + DoD checklist with incomplete items |
| US-155 | Detect incomplete mandatory fields | ✅ | `missingFields` system — OPEN/RESOLVED/DISMISSED status per field |
| US-156 | Detect unresolved critical decisions | ✅ | `OPEN_ITEMS_RESOLVED` DoD item — 0 OPEN missing fields required to approve |
| US-157 | Permit documented exceptions | 🟡 | ADR-007 planned budget override flag. Not fully implemented with reason/owner recording |

## Epic 18: Review & approve the complete plan

| ID | Story | Status | Notes |
|---|---|---|---|
| US-158 | Generate plan review pack | ❌ | No PDF/export. All data is screen-only |
| US-159 | Conduct internal planning review | ❌ | No internal review workflow or sign-off stage |
| US-160 | Submit plan to client | ❌ | No client submission workflow |
| US-161 | Capture client feedback | ❌ | No feedback/annotation on plan components |
| US-162 | Obtain final client approval | 🟡 | `ApprovePlanControl` provides single approval action. No multi-party or client-specific approval |
| US-163 | Lock approved baseline | ✅ | Plan status set to `PLANNING_APPROVED`. Plan becomes read-only. Materializes services to coordination |

## Epic 19: Handover to coordination

| ID | Story | Status | Notes |
|---|---|---|---|
| US-164 | Run handover readiness check | 🟡 | DoD checklist serves as handover gate. No coordination-specific handover criteria |
| US-165 | View handover checklist | 🟡 | DoD checklist. Not specific to coordination handover |
| US-166 | Generate coordination handover package | ❌ | No structured handover document generation |
| US-167 | Assign coordination owners | ❌ | Service `owner` exists but is planning-phase. No coordination-owner assignment |
| US-168 | Transfer unresolved non-critical items | ❌ | No transfer mechanism |
| US-169 | Prevent transfer of critical unresolved items | 🟡 | Plan approval requires all DoD items pass. No explicit critical-items gate separate from plan approval |
| US-170 | Conduct handover review | ❌ | No handover review workflow |
| US-171 | Accept handover | ❌ | No coordination-lead acceptance action |
| US-172 | Return plan for correction | ❌ | No return-for-correction workflow |
| US-173 | Record handover date | ❌ | No handover timestamp |
| US-174 | Change event phase to COORDINATION | 🟡 | Plan approval sets `PLANNING_APPROVED`. Not a distinct `COORDINATION` phase transition |
| US-175 | Preserve planning history | 🟡 | `PlanPatch` preserves mutation history. No full-plan version snapshots |

---

## Summary

| Epic | Total | ✅ Done | 🟡 Foundation | 🟠 Minimal | ❌ Not started | ⏸ Deferred |
|---|---|---|---|---|---|
| 1. Event workspace | 7 | 2 | 0 | 4 | 1 | 0 |
| 2. Event brief | 10 | 9 | 0 | 0 | 0 | 0 |
| 3. Objectives & direction | 8 | 7 | 1 | 0 | 0 | 0 |
| 4. Open items | 14 | 12 | 0 | 0 | 0 | 2 |
| 5. Plan structure | 23 | 6 | 7 | 2 | 3 | 5 |
| 6. Programme | 7 | 0 | 1 | 1 | 5 | 0 |
| 7. Venue & spaces | 7 | 0 | 1 | 1 | 5 | 0 |
| 8. Guest & attendees | 7 | 0 | 1 | 0 | 6 | 0 |
| 9. Budget | 9 | 1 | 1 | 2 | 5 | 0 |
| 10. Timeline & deps | 9 | 3 | 4 | 0 | 1 | 0 |
| 11. Responsibilities | 7 | 0 | 3 | 0 | 3 | 1 |
| 12. Procurement | 8 | 0 | 2 | 1 | 5 | 0 |
| 13. Risks & issues | 10 | 5 | 2 | 2 | 1 | 0 |
| 14. Compliance | 8 | 0 | 3 | 4 | 1 | 0 |
| 15. Communication | 9 | 1 | 3 | 1 | 4 | 0 |
| 16. Change management | 6 | 0 | 0 | 0 | 6 | 0 |
| 17. Progress & readiness | 8 | 6 | 2 | 0 | 0 | 0 |
| 18. Review & approve | 6 | 1 | 1 | 0 | 4 | 0 |
| 19. Handover | 12 | 0 | 5 | 0 | 7 | 0 |
| **Totals** | **175** | **46** | **36** | **22** | **63** | **8** |

**46 of 175 fully done (26%).** Deferred stories (8) are skipped.
