# Coordination Slice 2 — Award → Delivery → Acceptance Implementation Plan

> **For agentic workers:** implement this plan task-by-task. Steps use checkbox
> (`- [ ]`) syntax for tracking. **This repo OVERRIDES the superpowers TDD /
> frequent-commit defaults** (see Global Constraints): implement first, write
> **no** new tests (log candidates to `.ai/state/awaiting-tests.md`), and **never
> commit** — the owner owns git. Use `superpowers:executing-plans` for inline
> batch execution, or `superpowers:subagent-driven-development` for a fresh
> subagent per task.

**Goal:** Make a provider's work submittable, acceptable, and — by default —
self-closing (deemed-accepted after a tunable, event-aware window), with
acceptance auto-advancing the engagement while the package sign-off stays a
guided human action.

**Architecture:** Extend the existing ADR-020 Coordination model. Only
`PackageDeliverable` grows (5 fields + 1 enum + 1 migration). A pure
`DeemedAcceptanceEvaluator` computes event-aware deadlines; a daily
`DeemedAcceptanceJob` sweeps due deliverables; an actor-parameterised cascade
advances the engagement on any accept/waive. The Slice-1 Service Workspace is
wired to drive it, plus a guided "Accept package" modal.

**Tech Stack:** Spring Boot 4 / Java (Hexagonal/DDD), Jackson 3, Flyway,
Postgres; Next.js App Router, React, `@eventorch/ui`, TanStack Query via
`HttpAdapter` wrappers.

**Spec:** `docs/superpowers/specs/2026-08-07-coordination-slice2-award-delivery-acceptance-design.md`

## Global Constraints

- **Testing workflow OVERRIDES TDD:** implement first; write **no** new tests;
  log each candidate to `.ai/state/awaiting-tests.md` (file · behaviour · why).
  Existing suites must stay green. Baseline is **82/85** app tests (3
  pre-existing unrelated failures — two Concept nav/breadcrumb + one planning
  `ResolutionEngine`); do not weaken or count them.
- **Never commit and never push/PR.** The owner does all git. Leave work on disk;
  report "done, uncommitted."
- **Verify before declaring a task done:** backend `./gradlew check`; frontend
  `pnpm --filter eventorch typecheck && pnpm --filter eventorch lint && pnpm --filter eventorch test && pnpm --filter eventorch build`; Chrome-verify UI on a real event.
- **Backend layering:** controllers parse → one application-service call → DTO
  (≤15 lines/handler); `application/` never imports `infrastructure/` (depend on
  `CoordinationCommercialPort`); subsystem components (`*Evaluator`) are stateless
  `@Component`s taking preloaded aggregates, **no repository injection**; domain
  has no Spring annotations beyond `@Entity`/`@Embeddable`; never edit an applied
  Flyway migration (latest is `V133`); permission annotations use
  `@eventPerms.canPackageAction(#eventId, #packageId, '<PERM>')`.
- **Frontend:** service calls via `HttpAdapter` wrappers only (no raw `fetch`);
  `MainButton` from `@eventorch/ui/lib/button` (never primitive `Button`);
  compose every `className` with `cn()`; token-backed utilities only (no
  arbitrary `px`/`rem`/hex); ground in `@eventorch/ui`; props-based single
  components, never compound assembly in feature code; learner-facing comment on
  every touched function/component.
- **Jackson:** `tools.jackson.databind.json.JsonMapper` — never
  `com.fasterxml.jackson…`.

---

## File map

**Backend (create):**
- `domain/enums/DeliverableAcceptanceMethod.java`
- `application/extraction/DeemedAcceptanceEvaluator.java`
- `application/DeemedAcceptanceService.java`
- `application/DeemedAcceptanceJob.java`
- `application/AdvanceDeliveryLifecycleService.java`
- `src/main/resources/db/migration/V134__deliverable_timing_and_deemed_acceptance.sql`

**Backend (modify):**
- `domain/coordination/PackageDeliverable.java` (+5 fields)
- `application/PackageDeliveryService.java` (lifecycle verbs; accept stamps method; create reads new inputs; invokes cascade)
- `application/port/CoordinationCommercialPort.java` (+candidate finder)
- `infrastructure/…/CoordinationCommercialAdapter` + repository (implement finder)
- `interfaces/PackageDeliveryController.java` (+3 endpoints)
- `interfaces/dto/CoordinationCommercialRequests.java` (create fields; waive/request-changes/reason records)
- `interfaces/dto/CoordinationCommercialMutationResponse.java` (`Deliverable` +fields)
- `interfaces/dto/CoordinationCommercialWorkspaceResponse.java` (`PackageDeliverableDto` +fields + computed deadline; package DTO +`readyToAccept`)
- `application/CoordinationCommercialQueryService.java` (pass event date; compute `readyToAccept`)

**Frontend (create):**
- `_views/coordination/rfp-builder/accept-package-flow.tsx`

**Frontend (modify):**
- `types/coordination-commercial.ts` (`PackageDeliverable` +fields; package view +`readyToAccept`)
- `services/corporate-event-plan.service.ts` (+3 wrappers; extend create input)
- `hooks/use-corporate-plan.ts` (+3 mutation hooks)
- `_views/coordination/planner-language.ts` (timing/method/deemed labels; fix `CHANGES_REQUIRED`)
- `_views/coordination/rfp-builder/service-deliverables-panel.tsx` (actionable + countdown)
- `_views/coordination/rfp-builder/service-lifecycle-rail.tsx` / `service-workspace-view.tsx` (reflect cascade; surface guided accept)
- `_views/coordination/delivery-package-workspace-dialog.tsx` (create/edit deliverable: timing + deemed inputs)

---

## Task 1: Domain model — enum, `PackageDeliverable` fields, migration

**Files:**
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/enums/DeliverableAcceptanceMethod.java`
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/coordination/PackageDeliverable.java`
- Create: `server/src/main/resources/db/migration/V134__deliverable_timing_and_deemed_acceptance.sql`

**Interfaces:**
- Produces: `DeliverableAcceptanceMethod{EXPLICIT,DEEMED}`; `PackageDeliverable`
  getters/setters `getTimingProfile()/setTimingProfile(PackageScheduleWindow)`,
  `getSubmittedAt()/setSubmittedAt(Instant)`,
  `isDeemedAcceptanceEnabled()/setDeemedAcceptanceEnabled(boolean)`,
  `getDeemedAcceptanceDays()/setDeemedAcceptanceDays(int)`,
  `getAcceptanceMethod()/setAcceptanceMethod(DeliverableAcceptanceMethod)`.

- [ ] **Step 1: Create the acceptance-method enum**

```java
package org.i19n.eventorch.modules.event.planning.domain.enums;

/** Records how a deliverable reached ACCEPTED, so a deemed (system) accept is
 *  auditably distinct from a human one. WAIVED is a status, not an acceptance. */
public enum DeliverableAcceptanceMethod {
    EXPLICIT, // a human accepted it
    DEEMED    // the deemed-acceptance sweep accepted it after its window elapsed
}
```

- [ ] **Step 2: Add the five fields to `PackageDeliverable`**

Add imports (`PackageScheduleWindow`, `DeliverableAcceptanceMethod`) and, after
the existing `acceptedAt` field, insert:

```java
    /** Where this output sits on the event timeline; shapes the deemed window. */
    @Enumerated(EnumType.STRING)
    @Column(name = "timing_profile", nullable = false, length = 20)
    private PackageScheduleWindow timingProfile = PackageScheduleWindow.PRE_EVENT;

    /** Stamped when the deliverable enters SUBMITTED; starts the deemed clock. */
    @Column(name = "submitted_at")
    private Instant submittedAt;

    /** When true (default), an untouched SUBMITTED deliverable auto-accepts. */
    @Column(name = "deemed_acceptance_enabled", nullable = false)
    private boolean deemedAcceptanceEnabled = true;

    /** Tunable N: days from submission before deemed-acceptance (per profile). */
    @Column(name = "deemed_acceptance_days", nullable = false)
    private int deemedAcceptanceDays = 5;

    /** How this deliverable was accepted, once accepted; null until then. */
    @Enumerated(EnumType.STRING)
    @Column(name = "acceptance_method", length = 20)
    private DeliverableAcceptanceMethod acceptanceMethod;
```

- [ ] **Step 3: Write the migration**

`V134__deliverable_timing_and_deemed_acceptance.sql`:

```sql
-- Slice 2: per-deliverable timing profile + deemed-acceptance config + audit.
-- Defaults backfill existing rows safely (pre-event, deemed on, 5 days).
ALTER TABLE package_deliverables
    ADD COLUMN timing_profile VARCHAR(20) NOT NULL DEFAULT 'PRE_EVENT',
    ADD COLUMN submitted_at TIMESTAMPTZ,
    ADD COLUMN deemed_acceptance_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN deemed_acceptance_days INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN acceptance_method VARCHAR(20);
```

- [ ] **Step 4: Verify**

Run: `cd server && ./gradlew check`
Expected: PASS (compiles; Flyway validates; existing tests green). If a local DB
runs, confirm `V134` applies without error.

- [ ] **Step 5: Log candidate tests** (do not write)

Append to `.ai/state/awaiting-tests.md`: "V134 backfill — an existing
`package_deliverables` row reads `timing_profile=PRE_EVENT`,
`deemed_acceptance_enabled=true`, `deemed_acceptance_days=5`,
`acceptance_method=null` after migration."

---

## Task 2: Deliverable lifecycle — service verbs, guard, endpoints, DTOs

**Files:**
- Modify: `…/application/PackageDeliveryService.java`
- Modify: `…/interfaces/PackageDeliveryController.java`
- Modify: `…/interfaces/dto/CoordinationCommercialRequests.java`
- Modify: `…/interfaces/dto/CoordinationCommercialMutationResponse.java`

**Interfaces:**
- Consumes: `CoordinationCommercialPort.findDeliverableByIdAndPackageId`,
  `saveDeliverable`; `PackageDeliverableStatus`; `DeliverableAcceptanceMethod`
  (Task 1).
- Produces: `PackageDeliveryService.submitDeliverable(event, packageId, id)`,
  `requestDeliverableChanges(event, packageId, id, reason)`,
  `waiveDeliverable(event, packageId, id, reason)`; `CreateDeliverableCommand`
  gains `timingProfile`, `deemedAcceptanceEnabled`, `deemedAcceptanceDays`.
  These reach ACCEPTED/WAIVED and call `AdvanceDeliveryLifecycleService` (Task 4)
  — until Task 4 exists, leave a `// cascade: Task 4` marker call-site.

- [ ] **Step 1: Add the transition guard** to `PackageDeliveryService`

```java
    /** Prevents deliverable states from being skipped or reversed. WAIVED is
     *  reachable from any non-terminal state; terminal states are frozen. */
    private void validateDeliverableTransition(
        PackageDeliverableStatus current,
        PackageDeliverableStatus target
    ) {
        if (current == target) {
            return;
        }
        if (target == PackageDeliverableStatus.WAIVED
            && current != PackageDeliverableStatus.ACCEPTED
            && current != PackageDeliverableStatus.WAIVED) {
            return;
        }
        EnumSet<PackageDeliverableStatus> allowed = switch (current) {
            case DEFINED -> EnumSet.of(
                PackageDeliverableStatus.IN_PROGRESS, PackageDeliverableStatus.SUBMITTED);
            case IN_PROGRESS -> EnumSet.of(PackageDeliverableStatus.SUBMITTED);
            case SUBMITTED -> EnumSet.of(
                PackageDeliverableStatus.ACCEPTED, PackageDeliverableStatus.CHANGES_REQUIRED);
            case CHANGES_REQUIRED -> EnumSet.of(PackageDeliverableStatus.SUBMITTED);
            case ACCEPTED, WAIVED -> EnumSet.noneOf(PackageDeliverableStatus.class);
        };
        if (!allowed.contains(target)) {
            throw new IllegalStateException(
                "Deliverable cannot move from " + current + " to " + target + ".");
        }
    }
```

- [ ] **Step 2: Add `submitDeliverable`**

```java
    /** Records that the provider has handed a deliverable over for review,
     *  starting the deemed-acceptance clock. (Vendor self-submit is Slice 5.) */
    @Transactional
    public PackageDeliverable submitDeliverable(
        String eventIdOrSlug, UUID packageId, UUID deliverableId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.SUBMITTED);
        deliverable.setStatus(PackageDeliverableStatus.SUBMITTED);
        deliverable.setSubmittedAt(Instant.now());
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(event, saved.getId(), "PACKAGE_DELIVERABLE_SUBMITTED",
            "Deliverable submitted for review: " + saved.getName());
        return saved;
    }
```

Add the `requireDeliverable` helper:

```java
    /** Resolves a deliverable within its package boundary. */
    private PackageDeliverable requireDeliverable(UUID packageId, UUID deliverableId) {
        return commercialPort.findDeliverableByIdAndPackageId(deliverableId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Package deliverable not found."));
    }
```

- [ ] **Step 3: Add `requestDeliverableChanges` and `waiveDeliverable`**

```java
    /** Sends a submitted deliverable back for rework; stops the deemed clock. */
    @Transactional
    public PackageDeliverable requestDeliverableChanges(
        String eventIdOrSlug, UUID packageId, UUID deliverableId, String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain what changes are required.");
        }
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.CHANGES_REQUIRED);
        deliverable.setStatus(PackageDeliverableStatus.CHANGES_REQUIRED);
        deliverable.setSubmittedAt(null);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(event, saved.getId(), "PACKAGE_DELIVERABLE_CHANGES_REQUESTED",
            "Changes requested on " + saved.getName() + ": " + reason.trim());
        return saved;
    }

    /** Waives a deliverable that is no longer required; counts as done. */
    @Transactional
    public PackageDeliverable waiveDeliverable(
        String eventIdOrSlug, UUID packageId, UUID deliverableId, String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain why this deliverable is waived.");
        }
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.WAIVED);
        deliverable.setStatus(PackageDeliverableStatus.WAIVED);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(event, saved.getId(), "PACKAGE_DELIVERABLE_WAIVED",
            "Deliverable waived: " + saved.getName() + " — " + reason.trim());
        advanceLifecycle.onDeliverableSettled(event, saved, tenantContext.getUserId()); // Task 4
        return saved;
    }
```

- [ ] **Step 4: Update `acceptDeliverable` to stamp method + run the cascade**

In the existing `acceptDeliverable`, replace the body's status/stamp block with:

```java
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.ACCEPTED);
        deliverable.setStatus(PackageDeliverableStatus.ACCEPTED);
        deliverable.setAcceptedBy(tenantContext.getUserId());
        deliverable.setAcceptedAt(Instant.now());
        deliverable.setAcceptanceMethod(DeliverableAcceptanceMethod.EXPLICIT);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(event, saved.getId(), "PACKAGE_DELIVERABLE_ACCEPTED",
            "Deliverable accepted: " + saved.getName());
        advanceLifecycle.onDeliverableSettled(event, saved, tenantContext.getUserId()); // Task 4
        return saved;
```

Inject `AdvanceDeliveryLifecycleService advanceLifecycle` into the constructor
(field + `@RequiredArgsConstructor` picks it up). *(Compiles only after Task 4;
implement Task 4 immediately after — or stub the field temporarily.)*

- [ ] **Step 5: Read the new create inputs**

Extend `CreateDeliverableCommand` with `PackageScheduleWindow timingProfile`,
`boolean deemedAcceptanceEnabled`, `int deemedAcceptanceDays`, and in
`createDeliverable` set them on the entity (defaulting `timingProfile` to
`PRE_EVENT` when null; `deemedAcceptanceDays` to `5` when `< 1`).

- [ ] **Step 6: Add the DTO records + controller endpoints**

In `CoordinationCommercialRequests` add `record WaiveDeliverable(@NotBlank String reason){}`
and `record RequestDeliverableChanges(@NotBlank String reason){}`, and extend
`CreateDeliverable` with `PackageScheduleWindow timingProfile`, `Boolean
deemedAcceptanceEnabled`, `Integer deemedAcceptanceDays`. Extend
`CoordinationCommercialMutationResponse.Deliverable` (+`String timingProfile`,
`Instant submittedAt`, `boolean deemedAcceptanceEnabled`, `int
deemedAcceptanceDays`, `String acceptanceMethod`) and its `from(...)`.

In `PackageDeliveryController` add three handlers (≤15 lines each), mirroring the
existing `/accept`:

```java
    @PostMapping("/deliverables/{deliverableId}/submit")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> submit(
        @PathVariable String eventId, @PathVariable UUID packageId, @PathVariable UUID deliverableId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.submitDeliverable(eventId, packageId, deliverableId))));
    }

    @PostMapping("/deliverables/{deliverableId}/request-changes")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'ACCEPT_PACKAGE_OUTPUT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> requestChanges(
        @PathVariable String eventId, @PathVariable UUID packageId, @PathVariable UUID deliverableId,
        @Valid @RequestBody CoordinationCommercialRequests.RequestDeliverableChanges request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.requestDeliverableChanges(eventId, packageId, deliverableId, request.reason()))));
    }

    @PostMapping("/deliverables/{deliverableId}/waive")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'ACCEPT_PACKAGE_OUTPUT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> waive(
        @PathVariable String eventId, @PathVariable UUID packageId, @PathVariable UUID deliverableId,
        @Valid @RequestBody CoordinationCommercialRequests.WaiveDeliverable request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.waiveDeliverable(eventId, packageId, deliverableId, request.reason()))));
    }
```

Update the existing `deliver` (create) handler to pass the three new fields into
`CreateDeliverableCommand`.

- [ ] **Step 7: Verify** — `cd server && ./gradlew check` → PASS.

- [ ] **Step 8: Log candidate tests** (do not write): the deliverable guard
  (each allowed/forbidden pair; WAIVED from any non-terminal; terminal frozen);
  `submitDeliverable` stamps `submittedAt`; `requestDeliverableChanges` clears
  it and requires a reason; `waiveDeliverable` requires a reason; `acceptDeliverable`
  stamps `EXPLICIT`; create defaults timing/deemed.

---

## Task 3: `DeemedAcceptanceEvaluator` (pure subsystem)

**Files:**
- Create: `…/application/extraction/DeemedAcceptanceEvaluator.java`

**Interfaces:**
- Consumes: `PackageDeliverable` (Task 1), `PackageDeliverableStatus`,
  `PackageScheduleWindow`.
- Produces: `Optional<Instant> deemedDeadline(PackageDeliverable d, LocalDate eventStart)`;
  `boolean isDue(PackageDeliverable d, LocalDate eventStart, Instant now)`.

- [ ] **Step 1: Implement the evaluator** (stateless `@Component`, no repo access)

```java
package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

/**
 * Canonical, event-aware deemed-acceptance math. Given a preloaded deliverable
 * and its event start date, it returns the instant at which an untouched
 * SUBMITTED deliverable is deemed accepted — pre-event work is capped at event
 * start so it never auto-accepts after the event has already relied on it.
 * Stateless; callers load the data and pass it in (subsystem contract).
 */
@Component
public class DeemedAcceptanceEvaluator {

    /** Empty unless the deliverable is SUBMITTED, deemed-enabled, and has a
     *  submission time. Event start at UTC start-of-day is the pre-event cap. */
    public Optional<Instant> deemedDeadline(PackageDeliverable d, LocalDate eventStart) {
        if (d.getStatus() != PackageDeliverableStatus.SUBMITTED
            || !d.isDeemedAcceptanceEnabled()
            || d.getSubmittedAt() == null) {
            return Optional.empty();
        }
        Instant submitted = d.getSubmittedAt();
        return switch (d.getTimingProfile()) {
            case EVENT_DAY -> Optional.of(submitted.plus(24, ChronoUnit.HOURS));
            case POST_EVENT -> Optional.of(submitted.plus(d.getDeemedAcceptanceDays(), ChronoUnit.DAYS));
            case PRE_EVENT -> {
                Instant byDays = submitted.plus(d.getDeemedAcceptanceDays(), ChronoUnit.DAYS);
                if (eventStart == null) {
                    yield Optional.of(byDays); // no cap available
                }
                Instant cap = eventStart.atStartOfDay(ZoneOffset.UTC).toInstant();
                // Submitted after the event started: cap is in the past, fall back to N days.
                yield Optional.of(cap.isBefore(submitted) ? byDays : min(byDays, cap));
            }
        };
    }

    /** True when the deemed deadline exists and now is at/after it. */
    public boolean isDue(PackageDeliverable d, LocalDate eventStart, Instant now) {
        return deemedDeadline(d, eventStart).map(dl -> !now.isBefore(dl)).orElse(false);
    }

    private Instant min(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }
}
```

- [ ] **Step 2: Verify** — `cd server && ./gradlew check` → PASS.

- [ ] **Step 3: Log candidate tests** (do not write): PRE_EVENT capped at event
  start; PRE_EVENT with null event / late submission falls back to N days;
  EVENT_DAY → +24h; POST_EVENT → +N days; non-SUBMITTED / disabled / null
  `submittedAt` → empty; `isDue` boundary at exactly the deadline.

---

## Task 4: Cascade — `AdvanceDeliveryLifecycleService` + `readyToAccept`

**Files:**
- Create: `…/application/AdvanceDeliveryLifecycleService.java`
- Modify: `…/application/CoordinationCommercialQueryService.java` (compute `readyToAccept`)

**Interfaces:**
- Consumes: `CoordinationCommercialPort` (`findDeliverablesByPackageId`,
  `findActiveEngagementsByPackageId`, `findEngagementByIdAndPackageId`,
  `saveEngagement`); `ServiceEngagementStatus`; `PackageDeliverableStatus`;
  `EventCollaborationService.trackActivity`.
- Produces: `onDeliverableSettled(Event event, PackageDeliverable deliverable, UUID actorOrNull)`
  — advances the linked engagement to ACCEPTED when all its deliverables are
  done; never touches the package. `packageReadyToAccept(PackageView)` helper
  (or inline in query service).

- [ ] **Step 1: Implement the cascade service**

```java
package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

/**
 * When a deliverable settles (accepted or waived), auto-advances its provider
 * engagement toward ACCEPTED once ALL of that engagement's deliverables are done.
 * The package sign-off is deliberately NOT touched here — it stays a guided human
 * action (see readyToAccept). Actor may be null for the system sweep.
 */
@Service
@RequiredArgsConstructor
public class AdvanceDeliveryLifecycleService {

    private static final String ENTITY = "DELIVERY_PACKAGE";
    private static final EnumSet<PackageDeliverableStatus> DONE =
        EnumSet.of(PackageDeliverableStatus.ACCEPTED, PackageDeliverableStatus.WAIVED);

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationService collaborationService;

    /** Cascade entry point; safe to call from a request or the system sweep. */
    @Transactional
    public void onDeliverableSettled(Event event, PackageDeliverable deliverable, UUID actorOrNull) {
        UUID engagementId = deliverable.getServiceEngagementId();
        if (engagementId == null) {
            return; // package-level deliverable; no engagement to advance
        }
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, deliverable.getDeliveryPackageId())
            .orElse(null);
        if (engagement == null || isTerminal(engagement) || !isPastContract(engagement)) {
            return;
        }
        List<PackageDeliverable> forEngagement = commercialPort
            .findDeliverablesByPackageId(deliverable.getDeliveryPackageId()).stream()
            .filter(d -> engagementId.equals(d.getServiceEngagementId()))
            .toList();
        if (forEngagement.isEmpty() || !forEngagement.stream().allMatch(d -> DONE.contains(d.getStatus()))) {
            return; // nothing to complete, or work still outstanding
        }
        ServiceEngagementStatus before = engagement.getLifecycleStatus();
        advanceToAccepted(engagement);
        if (engagement.getLifecycleStatus() != before) {
            commercialPort.saveEngagement(engagement);
            collaborationService.trackActivity(
                event.getOrganizationId(), event.getId(),
                "SERVICE_ENGAGEMENT_AUTO_ACCEPTED", ENTITY, engagement.getId(),
                actorOrNull,
                engagement.getName() + " auto-advanced to ACCEPTED (all deliverables done)",
                null);
        }
    }

    /** Walks the linear engagement chain up to ACCEPTED, stamping acceptance. */
    private void advanceToAccepted(ServiceEngagement e) {
        while (e.getLifecycleStatus() != ServiceEngagementStatus.ACCEPTED) {
            ServiceEngagementStatus next = switch (e.getLifecycleStatus()) {
                case CONTRACTED -> ServiceEngagementStatus.IN_DELIVERY;
                case IN_DELIVERY -> ServiceEngagementStatus.DELIVERED;
                case DELIVERED -> ServiceEngagementStatus.ACCEPTED;
                default -> null; // not in the delivery span; stop
            };
            if (next == null) {
                return;
            }
            e.setLifecycleStatus(next);
            if (next == ServiceEngagementStatus.ACCEPTED) {
                e.setAcceptedAt(Instant.now());
            }
        }
    }

    private boolean isPastContract(ServiceEngagement e) {
        return EnumSet.of(ServiceEngagementStatus.CONTRACTED, ServiceEngagementStatus.IN_DELIVERY,
            ServiceEngagementStatus.DELIVERED).contains(e.getLifecycleStatus());
    }

    private boolean isTerminal(ServiceEngagement e) {
        return e.getLifecycleStatus() == ServiceEngagementStatus.CLOSED
            || e.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED;
    }
}
```

- [ ] **Step 2: Compute `readyToAccept`** in `CoordinationCommercialQueryService`

Add a derived flag when building each `PackageView` (or in the response mapping,
Task 6). A package is ready to accept when it is in the delivery span, every
active engagement is ACCEPTED, and every deliverable is ACCEPTED/WAIVED:

```java
    /** Derived: all engagements accepted and all deliverables done, and the
     *  package is far enough along to be marked delivered/accepted by a human. */
    private boolean readyToAccept(DeliveryPackage p, List<ServiceEngagement> engagements,
                                  List<PackageDeliverable> deliverables) {
        boolean inDeliverySpan = p.getLifecycleStatus() == DeliveryPackageStatus.ACTIVE
            || p.getLifecycleStatus() == DeliveryPackageStatus.DELIVERED;
        boolean engagementsDone = engagements.stream()
            .allMatch(e -> e.getLifecycleStatus() == ServiceEngagementStatus.ACCEPTED
                || e.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED);
        boolean deliverablesDone = !deliverables.isEmpty() && deliverables.stream()
            .allMatch(d -> d.getStatus() == PackageDeliverableStatus.ACCEPTED
                || d.getStatus() == PackageDeliverableStatus.WAIVED);
        return inDeliverySpan && engagementsDone && deliverablesDone;
    }
```

Thread this into the `PackageView` (add a `boolean readyToAccept` component) so
Task 6 can surface it. Update the `packageView(...)` constructor call and the
`PackageView` record accordingly.

- [ ] **Step 3: Complete Task 2's wiring** — with `AdvanceDeliveryLifecycleService`
  now existing, the `advanceLifecycle` field + `onDeliverableSettled(...)` calls
  in `PackageDeliveryService` (Task 2 Steps 3–4) compile.

- [ ] **Step 4: Verify** — `cd server && ./gradlew check` → PASS.

- [ ] **Step 5: Log candidate tests** (do not write): engagement auto-advances to
  ACCEPTED only when all its deliverables are done and it is CONTRACTED+;
  engagement with no deliverables does not cascade; a package-level deliverable
  (null engagement) cascades to nothing; `readyToAccept` true only when in the
  delivery span with all engagements + deliverables done; actor-null path records
  a system-attributed activity.

---

## Task 5: Deemed-acceptance sweep — service, job, port finder

**Files:**
- Create: `…/application/DeemedAcceptanceService.java`
- Create: `…/application/DeemedAcceptanceJob.java`
- Modify: `…/application/port/CoordinationCommercialPort.java`
- Modify: infra adapter + repository implementing the port

**Interfaces:**
- Consumes: `DeemedAcceptanceEvaluator` (Task 3); `AdvanceDeliveryLifecycleService`
  (Task 4); `CoordinationCommercialPort`; `EventCollaborationPort.findEventById`.
- Produces: `CoordinationCommercialPort.findSubmittedDeemedCandidates()` →
  `List<PackageDeliverable>`; `DeemedAcceptanceService.sweep()`.

- [ ] **Step 1: Add the port finder + implement it**

In `CoordinationCommercialPort`:

```java
    /** All SUBMITTED, deemed-enabled deliverables across tenants, for the sweep. */
    List<PackageDeliverable> findSubmittedDeemedCandidates();
```

Implement in the JPA adapter via a repository query:
`findByStatusAndDeemedAcceptanceEnabledTrue(PackageDeliverableStatus.SUBMITTED)`.

- [ ] **Step 2: Implement `DeemedAcceptanceService.sweep()`**

```java
package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.extraction.DeemedAcceptanceEvaluator;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliverableAcceptanceMethod;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * Flips SUBMITTED deliverables whose deemed window has elapsed to ACCEPTED
 * (method DEEMED, no human acceptor), then runs the same cascade a human accept
 * would. System context: no TenantContext, so events are resolved per deliverable.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DeemedAcceptanceService {

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final DeemedAcceptanceEvaluator evaluator;
    private final AdvanceDeliveryLifecycleService advanceLifecycle;
    private final EventCollaborationService collaborationService;

    /** Idempotent by construction — only SUBMITTED+enabled+due rows are flipped. */
    @Transactional
    public void sweep() {
        Instant now = Instant.now();
        for (PackageDeliverable d : commercialPort.findSubmittedDeemedCandidates()) {
            DeliveryPackage pkg = commercialPort
                .findPackageByIdAndEventId(d.getDeliveryPackageId(), null) // see note
                .orElse(null);
            // The package finder is event-scoped; resolve the event via the package's eventId.
            // In practice: load the package by id (add a by-id finder if needed), then its event.
            Event event = pkg == null ? null : eventPort.findEventById(pkg.getEventId()).orElse(null);
            if (event == null) {
                continue;
            }
            if (!evaluator.isDue(d, event.getStartDate(), now)) {
                continue;
            }
            d.setStatus(PackageDeliverableStatus.ACCEPTED);
            d.setAcceptedBy(null);
            d.setAcceptedAt(now);
            d.setAcceptanceMethod(DeliverableAcceptanceMethod.DEEMED);
            PackageDeliverable saved = commercialPort.saveDeliverable(d);
            collaborationService.trackActivity(
                event.getOrganizationId(), event.getId(),
                "PACKAGE_DELIVERABLE_DEEMED_ACCEPTED", "DELIVERY_PACKAGE", saved.getId(),
                null, "Deliverable deemed accepted after its window: " + saved.getName(), null);
            advanceLifecycle.onDeliverableSettled(event, saved, null);
        }
    }
}
```

> **Note for the implementer:** `findPackageByIdAndEventId` needs the eventId,
> which the sweep doesn't have up front. Add a small port method
> `Optional<DeliveryPackage> findPackageById(UUID id)` (+ repo `findById`) and use
> it here instead of the event-scoped finder. Keep it minimal.

- [ ] **Step 3: Implement the scheduled job** (mirrors `PlanningIssueDeadlineNotificationJob`)

```java
package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Runs the deemed-acceptance sweep once daily. Thin trigger; logic lives in
 *  DeemedAcceptanceService so it is unit-testable without the scheduler. */
@Component
@RequiredArgsConstructor
@Slf4j
public class DeemedAcceptanceJob {

    private final DeemedAcceptanceService service;

    @Scheduled(cron = "0 30 8 * * *")
    public void run() {
        log.info("Running deemed-acceptance sweep");
        service.sweep();
    }
}
```

- [ ] **Step 4 (OPTIONAL — §5.3 heads-up, owner may trim):** a 48h "will
  auto-accept soon" notification. If included, add a second method that finds
  candidates whose deadline is within 48h and notifies the deliverable owner via
  the existing notification path. **Skip unless the owner confirms** — the core
  loop works without it. If skipped, note the omission in `awaiting-tests.md` and
  `last-output.md`.

- [ ] **Step 5: Verify** — `cd server && ./gradlew check` → PASS. Confirm
  `@Scheduled` is enabled (scheduling is already on via `EventorchApplication`).

- [ ] **Step 6: Log candidate tests** (do not write): `sweep()` accepts only due
  rows and marks them `DEEMED`/`acceptedBy=null`; is idempotent on re-run;
  triggers the engagement cascade; skips rows whose event/package is missing;
  respects `deemedAcceptanceEnabled=false`.

---

## Task 6: Expose new fields + computed deadline + `readyToAccept` on the workspace

**Files:**
- Modify: `…/interfaces/dto/CoordinationCommercialWorkspaceResponse.java`
- Modify: `…/application/CoordinationCommercialQueryService.java` (pass event date)
- Modify: the controller/assembler that builds the workspace response (pass the
  event's `startDate` + `DeemedAcceptanceEvaluator` into the deliverable mapping)

**Interfaces:**
- Consumes: `DeemedAcceptanceEvaluator` (Task 3); `PackageView.readyToAccept`
  (Task 4).
- Produces: `PackageDeliverableDto` gains `timingProfile`, `submittedAt`,
  `deemedAcceptanceEnabled`, `deemedAcceptanceDays`, `acceptanceMethod`,
  `deemedDeadline` (nullable `Instant`); the package DTO gains `readyToAccept`.

- [ ] **Step 1: Extend `PackageDeliverableDto`** with the six fields and a
  `from(PackageDeliverable item, LocalDate eventStart, DeemedAcceptanceEvaluator evaluator)`
  overload that fills `deemedDeadline = evaluator.deemedDeadline(item, eventStart).orElse(null)`
  and maps `timingProfile`/`acceptanceMethod` via `.name()` (null-safe for method).

- [ ] **Step 2: Add `readyToAccept`** to the package-level response record and set
  it from `PackageView.readyToAccept()`.

- [ ] **Step 3: Thread the event start date + evaluator** through the workspace
  assembler so each deliverable DTO is built with them. Inject the evaluator where
  the response is assembled (application/query service or a mapper — keep
  controllers thin).

- [ ] **Step 4: Verify** — `cd server && ./gradlew check` → PASS. Manually hit
  `GET …/coordination/commercial` (or the workspace endpoint) on a seeded event
  and confirm the new deliverable fields + `readyToAccept` serialise.

- [ ] **Step 5: Log candidate tests** (do not write): the DTO carries the computed
  `deemedDeadline` for a SUBMITTED enabled deliverable and null otherwise;
  `readyToAccept` reflects the derivation.

---

## Task 7: Frontend — types, service wrappers, hooks

**Files:**
- Modify: `…/types/coordination-commercial.ts`
- Modify: `…/services/corporate-event-plan.service.ts`
- Modify: `…/hooks/use-corporate-plan.ts`

**Interfaces:**
- Produces: `PackageDeliverable` type gains `timingProfile: string`,
  `submittedAt: string | null`, `deemedAcceptanceEnabled: boolean`,
  `deemedAcceptanceDays: number`, `acceptanceMethod: string | null`,
  `deemedDeadline: string | null`; package view type gains `readyToAccept: boolean`.
  Service: `submitPackageDeliverable`, `requestPackageDeliverableChanges`,
  `waivePackageDeliverable`; `createPackageDeliverable` input gains
  `timingProfile`, `deemedAcceptanceEnabled`, `deemedAcceptanceDays`. Hooks:
  `useSubmitPackageDeliverableMutation`, `useRequestPackageDeliverableChangesMutation`,
  `useWaivePackageDeliverableMutation`.

- [ ] **Step 1: Extend the types** in `coordination-commercial.ts` (the
  `PackageDeliverable` interface at line ~124 and the package view interface that
  holds `deliverables` at line ~168 — add `readonly readyToAccept: boolean`).

- [ ] **Step 2: Add the three service wrappers** mirroring
  `acceptPackageDeliverable` (line ~479), e.g.:

```ts
  /** Records the provider's submission of a deliverable for review. */
  async submitPackageDeliverable(eventId: string, packageId: string, deliverableId: string) {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}/submit`,
      {},
    );
    return unwrap(response?.data, "Unable to submit the deliverable.");
  }
```

Add `requestPackageDeliverableChanges(…, reason)` → POST `/request-changes` with
`{ reason }`, and `waivePackageDeliverable(…, reason)` → POST `/waive` with
`{ reason }`. Extend `createPackageDeliverable`'s `input` type with
`timingProfile?: string; deemedAcceptanceEnabled?: boolean; deemedAcceptanceDays?: number`.

- [ ] **Step 3: Add the three mutation hooks** in `use-corporate-plan.ts`
  mirroring `useAcceptPackageDeliverableMutation` (line ~670), each invalidating
  the same coordination-workspace query key the accept hook invalidates.

- [ ] **Step 4: Verify** — `pnpm --filter eventorch typecheck && pnpm --filter eventorch lint` → PASS.

- [ ] **Step 5: Log candidate tests** (do not write): each wrapper hits the right
  URL with the right body; each hook invalidates the workspace query.

---

## Task 8: Frontend — actionable deliverables panel + labels

**Files:**
- Modify: `…/_views/coordination/rfp-builder/service-deliverables-panel.tsx`
- Modify: `…/_views/coordination/planner-language.ts`

**Interfaces:**
- Consumes: the Task 7 hooks + extended `PackageDeliverable` type; `canManage`
  (GOVERN_COORDINATION) passed from the workspace view.
- Produces: a `ServiceDeliverablesPanel` that renders per-deliverable actions and
  a deemed countdown.

- [ ] **Step 1: Fix the label/tone mismatch** — in `service-deliverables-panel.tsx`
  the `STATUS_TONE` map keys `REJECTED`; the backend status is `CHANGES_REQUIRED`.
  Rename the key to `CHANGES_REQUIRED` (tone `text-warning`). Ensure
  `planner-language.ts` `DELIVERABLE_STATUS_LABELS` has `CHANGES_REQUIRED:
  "Changes requested"`, `SUBMITTED: "Submitted"`, `WAIVED: "Waived"`, etc.

- [ ] **Step 2: Add the action props + controls** — extend
  `ServiceDeliverablesPanelProps` with `canManage: boolean` and per-action
  callbacks (or accept `eventId`/`packageId` and call the hooks internally — match
  how the RFP panel receives intent). Render, per deliverable, permission-gated
  `MainButton`s appropriate to its status: `DEFINED/IN_PROGRESS` → **Submit**;
  `SUBMITTED` → **Accept**, **Request changes**; `CHANGES_REQUIRED` → **Submit**
  (resubmit); any non-terminal → **Waive**. Compose all classes with `cn()`.

- [ ] **Step 3: Add the deemed countdown** — when `deemedDeadline` is present,
  show "Auto-accepts {relative time}" (derive from `deemedDeadline`); when
  `deemedAcceptanceEnabled` is false, show "Requires explicit sign-off"; on an
  accepted row show the acceptance method ("Accepted" vs "Auto-accepted"). Add a
  `formatRelativeDeadline` helper (learner-commented) using `Intl` — no arbitrary
  Tailwind values.

- [ ] **Step 4: Verify** — `pnpm --filter eventorch typecheck && lint && build`;
  Chrome-verify on a real event: submit a deliverable, see the countdown; accept
  it; request changes; waive one; confirm read-only viewer sees no action buttons.

- [ ] **Step 5: Log candidate tests** (do not write): the panel shows the correct
  actions per status; hides them without `canManage`; renders the countdown vs
  "explicit sign-off" vs acceptance-method correctly.

---

## Task 9: Frontend — deliverable create/edit gains timing + deemed config

**Files:**
- Modify: `…/_views/coordination/delivery-package-workspace-dialog.tsx`

**Interfaces:**
- Consumes: `createPackageDeliverable` extended input (Task 7).

- [ ] **Step 1: Add the inputs** to the deliverable create/edit form: a timing
  profile select (`Pre-event` / `Event day` / `Post-event`, values
  `PRE_EVENT`/`EVENT_DAY`/`POST_EVENT`), a "deemed-acceptance" toggle
  (default on) and a days field (default 5, min 1) shown when enabled. Use
  `@eventorch/ui` form primitives, `MainButton`, `cn()`. Learner-comment the
  new field group.

- [ ] **Step 2: Pass the values** into `createPackageDeliverable`.

- [ ] **Step 3: Verify** — typecheck/lint/build; Chrome: create a deliverable with
  a chosen profile + custom N and confirm it round-trips (panel shows the
  countdown consistent with the profile).

- [ ] **Step 4: Log candidate tests** (do not write): the form submits the new
  fields; the days input hides/validates with the toggle.

---

## Task 10: Frontend — rail + workspace reflect cascade, surface guided accept

**Files:**
- Modify: `…/_views/coordination/rfp-builder/service-lifecycle-rail.tsx`
- Modify: `…/_views/coordination/service-workspace-view.tsx`

**Interfaces:**
- Consumes: extended workspace data (`readyToAccept`, cascaded engagement status);
  Task 11's `AcceptPackageFlow` trigger.

- [ ] **Step 1: Reflect the cascade** — the rail already derives stage state from
  the engagement status (no change needed to its projection); confirm the
  Delivered/Accepted stages now read as done when the cascade advanced the
  engagement. Where the planner still acts (engagement at CONTRACTED → "Mark in
  delivery"), keep the existing `transitionEngagement` action.

- [ ] **Step 2: Surface the guided accept** — in `service-workspace-view.tsx`,
  when the package `readyToAccept` is true and `canManage`, render the
  `AcceptPackageFlow` trigger (Task 11) in the workspace header/footer. Otherwise
  hide it.

- [ ] **Step 3: Verify** — typecheck/lint/build; Chrome: with all deliverables
  accepted, the engagement shows Accepted (auto) and the "Accept package" action
  appears.

- [ ] **Step 4: Log candidate tests** (do not write): the guided-accept trigger
  shows only when `readyToAccept && canManage`.

---

## Task 11: Frontend — guided "Accept package" modal journey

**Files:**
- Create: `…/_views/coordination/rfp-builder/accept-package-flow.tsx`

**Interfaces:**
- Consumes: the existing package-transition wrapper (moves the package
  `ACTIVE → DELIVERED → ACCEPTED` via the existing `/status` endpoint); package +
  engagement + deliverable summary for the confirm step.
- Produces: `<AcceptPackageFlow eventId packageId package … />` — a guided modal.

- [ ] **Step 1: Model the flow** on `share-for-review-flow.tsx` (the canonical
  guided-modal pattern). One `Step` union — e.g.
  `type Step = { name: "confirm" } | { name: "working" } | { name: "done" } | { name: "error"; message: string }`
  — never independent booleans. The trigger names the outcome ("Accept package &
  its outcomes"), the confirm step **names exactly which engagements/deliverables
  are affected**, dispatch walks the package to `ACCEPTED` (calling the transition
  endpoint once per required step), the terminal state is a **success modal** the
  user dismisses (not a toast), and a failure keeps the user on the confirm step
  with a toast. `MainButton`, `cn()`, `@eventorch/ui` dialog primitives only.

- [ ] **Step 2: Verify** — typecheck/lint/build; Chrome: run the full journey to
  the success modal; force a failure (e.g. a still-open deliverable) and confirm
  it stays on the step with an explanatory toast; dark/light; mobile.

- [ ] **Step 3: Log candidate tests** (do not write): the `Step` union is only
  ever in one valid state; the confirm step lists the affected records; success
  is a modal; failure keeps the step and surfaces the reason.

---

## Task 12: Record — awaiting-tests + state

**Files:**
- Modify: `.ai/state/awaiting-tests.md`, `.ai/state/current-feature.md`,
  `.ai/state/last-output.md`

- [ ] **Step 1: Consolidate** all candidate tests logged during Tasks 1–11 into
  `.ai/state/awaiting-tests.md` in the file's established format (Where / Behavior
  to cover / Why it matters / Added date+branch).
- [ ] **Step 2: Update state** — `current-feature.md` and `last-output.md` describe
  what shipped (Slice 2), how it was verified (gates + Chrome), any owner-vetoable
  item left out (e.g. the §5.3 heads-up if trimmed), and that nothing is committed.
- [ ] **Step 3:** Report to the owner: done, uncommitted, gates green, Chrome
  evidence — and **wait** for the owner to review `awaiting-tests.md` before any
  test is written.

---

## Self-review

**Spec coverage:** §3 domain → Task 1; §4 lifecycle+endpoints → Task 2; §5.1
evaluator → Task 3; §5.2 sweep+job → Task 5; §5.3 heads-up → Task 5 Step 4
(optional, flagged); §6 cascade+readyToAccept → Task 4; §7 layering → honored
across Tasks 2–6 (thin controllers, subsystem evaluator, port finder); §8 frontend
→ Tasks 7–11 (panel, form, rail/workspace, guided modal, wrappers/hooks); §9
testing/verification → every task's verify + log steps, Task 12; §10 out-of-scope
respected (no portal/money/dependency/READY-UI work); §11 defaults carried (48h
optional, engagement→ACCEPTED, READY deferred).

**Placeholder scan:** the two intentional "implementer note" markers (Task 4
completing Task 2's wiring; Task 5's `findPackageById` note) are explicit
sequencing/aid notes, not vague TODOs. No "add error handling"/"write tests for
the above" placeholders. Frontend edits to large existing files (panel/dialog)
give precise instructions + representative code rather than reproducing 100+
lines — deliberate, since the files already exist and the change is additive.

**Type consistency:** `onDeliverableSettled(Event, PackageDeliverable, UUID)` is
defined in Task 4 and called in Tasks 2 & 5 with matching arguments;
`deemedDeadline(PackageDeliverable, LocalDate)` / `isDue(…, Instant)` defined in
Task 3 and consumed in Tasks 5 & 6; `readyToAccept` defined in Task 4 and
surfaced in Task 6, typed in Task 7, consumed in Task 10; the three service
wrappers/hooks named in Task 7 are the ones the panel (Task 8) uses.
