# Systems Inventory

Snapshot of every system currently implemented or scaffolded in the app.
Update this file whenever a new module or cross-cutting system is added, removed, or materially changed.

Last updated: 2026-05-25

---

## Backend — `server/src/main/java/org/i19n/eventorch/`

### Bounded contexts (`modules/`)

| System | Module | Status | Purpose / Key Artifacts |
|---|---|---|---|
| Authentication & Identity | `organization` | Implemented | `User`, `Organization`, `RefreshToken`, registration controller, JWT-based login |
| Event Orchestration (core) | `event` | Implemented | `Event`, `EventLifecycleStateMachine`, `EventType`, `EventStatus`, `Priority`, `EventService` |
| Service Planning | `event` | Implemented | `Service`, `ServiceStatus`, `ServiceStatusStateMachine`, `ServiceTiming`, `ServiceDeliverable`, `DeliverableStatus`, `ServiceService` |
| Plan Engine | `event` | Implemented (backend slice 1) | `PlanEngineService`, `PlanTemplateCatalog`, `PlanEngineController` — deterministic service/dependency generation from event type and planning intent |
| Corporate Planning | `event` | Implemented | `CorporateEventPlan`, structured `ServiceRequirement`, `PlanningServiceNormalizer`, `PlanningDashboardSnapshotService` — brief-derived mega plan with first-class planning service capability objects, typed dependency references, relationship IDs, and planning readiness signals |
| Dependency Management | `event` | Implemented | `ServiceDependency`, `DependencyType`, `BlockPropagation`, `CircularDependencyException`, `DependencyService` |
| Budget Tracking | `event` | Implemented | `BudgetService`, `BudgetController` |
| Blueprint Review | `event` | Implemented | `BlueprintReviewItem`, `BlueprintReviewService`, `BlueprintReviewController` |
| Risk Assessment | `event` | Implemented | `RiskAssessmentService`, `RiskController` |
| Providers | `provider` | Implemented | `Provider`, `ProviderCategory`, `ProviderController` |
| Provider Invitations | `invitation` | Implemented | `ProviderInvitation` aggregate, `InvitationStatusStateMachine`, accept/decline via token, `ProviderInvitationController` |
| Messaging Gateway | `invitation` | Implemented (logging adapter) | `MessagingGateway` interface, `LoggingMessagingGateway`, `OutboundInvitationMessage`, `MessagingChannel` — WhatsApp/SMS adapters slot in here |
| Domain Events / Outbox | `invitation` + `event` | Implemented | `ProviderAcceptedEvent`, `ProviderDeclinedEvent`, `ServiceInvitationListener`, Spring Modulith `event_publication` table (V8 migration) |
| Audit | `audit` | Scaffolded (infra + interfaces only) | Audit logging plumbing |
| Notifications | `notification` | Scaffolded (app + infra) | In-app/email notification listeners |
| Actors | `actor` | Scaffolded (DTOs only) | Reserved for actor/role expansion |
| Resources | `resource` | Scaffolded (DTOs only) | Reserved for resource booking |
| Tasks | `task` | Scaffolded (DTOs only) | Reserved for task tracking |

### Cross-cutting (`shared/`)

| System | Location | Purpose |
|---|---|---|
| Security | `shared/infrastructure/SecurityConfiguration.java` | Spring Security wiring, JWT filter chain |
| JWT Service | `shared/infrastructure/JsonWebTokenService.java` | Token issue/verify |
| Multi-Tenancy | `shared/infrastructure/TenantFilter.java`, `shared/config/TenantContext.java`, `shared/domain/TenantAwareEntity.java` | Per-request tenant resolution, row-level scoping |
| CORS | `shared/infrastructure/CorsConfigurationProvider.java` | Configurable CORS |
| Global Error Handling | `shared/error/GlobalExceptionHandler.java`, `ErrorResponse.java`, `InvariantViolationException.java` | Uniform HTTP error responses |
| Clock | `shared/config/ClockConfiguration.java` | Injectable `Clock` for deterministic time |
| Base Entities | `shared/domain/BaseEntity.java`, `TenantAwareEntity.java` | JPA auditing + tenant scoping |
| API Envelope | `shared/config/ApiResponse.java`, `shared/dto/PaginatedResponse.java`, `SortParser.java` | Standard response shape, pagination |

### Persistence

- Flyway migrations under `server/src/main/resources/db/migration/`
- Notable: `V7__provider_invitations.sql`, `V8__spring_modulith_event_publication.sql` (transactional outbox)

---

## Frontend — `client/apps/eventorch-app/src/modules/`

| System | Views |
|---|---|
| Auth | `login`, `register`, `forgot-password`, `reset-password`, `input-otp-card` |
| Event Planning | `events/_views/planning` |
| Plan Engine UI | `events/_views/planning/plan-engine-generator.tsx` |
| Event Coordination | `events/_views/coordination` |
| Event Execution | `events/_views/execution` |
| Dependencies | `events/_views/dependencies` |
| Orchestration Dashboard | `events/_views/orchestration-dashboard` |
| Service Library | `events/_views/service-library` |
| Providers | `events/_views/providers` (provider picker + quick-add with invite hook) |

---

## External / Planned Integrations

| Integration | Status | Notes |
|---|---|---|
| WhatsApp Business API | Planned | Will implement `MessagingGateway`; current adapter is logging-only. 1K free messages/month tier targeted. |
| Email provider | Not started | Slot for password-reset and notification module |
| SMS provider | Not started | Alternate `MessagingChannel` for invitations |

---

## Conventions

- **Modular monolith** — each `modules/<context>/` follows DDD layering: `domain/`, `application/`, `infrastructure/`, `interfaces/`.
- **No cross-module domain imports** — modules communicate via Spring Modulith application events.
- **Outbox pattern** — `event_publication` table guarantees at-least-once delivery for domain events.
- **State machines** in `domain/` enforce legal status transitions (Event, Service, Invitation).
