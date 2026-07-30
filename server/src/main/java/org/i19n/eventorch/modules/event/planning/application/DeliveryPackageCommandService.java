package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.PackageDependencyGraphValidator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAssignment;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialBudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialGuardrailStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CoordinationPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageAssignmentRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.UUID;

/**
 * Owns package creation, accountability, and lifecycle transitions. Financial
 * facts and provider engagement commands remain in their dedicated services.
 */
@Service
@RequiredArgsConstructor
public class DeliveryPackageCommandService {

    private static final String ENTITY_TYPE = "DELIVERY_PACKAGE";

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventTeamMemberPort teamMemberPort;
    private final EventCollaborationService collaborationService;
    private final PackageDependencyGraphValidator packageDependencyGraphValidator;
    private final PackageCommercialService packageCommercialService;
    private final PackageDeliveryService packageDeliveryService;
    private final TenantContext tenantContext;

    /**
     * Creates a package from approved scope, planner judgment, or a governed
     * change. The Coordination plan and budget are initialized from a confirmed
     * guardrail on first use.
     */
    @Transactional
    public DeliveryPackage create(String eventIdOrSlug, CreatePackageCommand command) {
        Event event = requireEvent(eventIdOrSlug);
        validateCreate(command);
        CoordinationPlan plan = ensurePlan(event);
        ensureBudget(event);

        UUID packageId = UUID.randomUUID();
        DeliveryPackage deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(packageId);
        deliveryPackage.setCoordinationPlanId(plan.getId());
        deliveryPackage.setEventId(event.getId());
        deliveryPackage.setPackageCode(
            "PKG-" + packageId.toString().substring(0, 8).toUpperCase(Locale.ROOT));
        deliveryPackage.setName(command.name().trim());
        deliveryPackage.setOutcome(command.outcome().trim());
        deliveryPackage.setScope(command.scope().trim());
        deliveryPackage.setDeliveryStrategy(
            command.deliveryStrategy() == null
                ? DeliveryStrategy.UNDECIDED
                : command.deliveryStrategy());
        deliveryPackage.setBudgetTreatment(
            command.budgetTreatment() == null
                ? PackageBudgetTreatment.TO_BE_ESTIMATED
                : command.budgetTreatment());
        deliveryPackage.setReportingCategory(trimToNull(command.reportingCategory()));
        deliveryPackage.setSourceType(normalizeSource(command.sourceType()));
        deliveryPackage.setSourceReference(trimToNull(command.sourceReference()));
        deliveryPackage.setTargetStartDate(command.targetStartDate());
        deliveryPackage.setTargetEndDate(command.targetEndDate());
        deliveryPackage.setScheduleWindow(command.scheduleWindow() == null
            ? PackageScheduleWindow.PRE_EVENT
            : command.scheduleWindow());
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);

        if (command.accountableTeamMemberId() != null) {
            assign(
                event,
                saved,
                command.accountableTeamMemberId(),
                PackageAssignmentRole.ACCOUNTABLE
            );
        }
        createTemplateContents(
            eventIdOrSlug,
            saved,
            command.accountableTeamMemberId(),
            new TemplateContentsCommand(
                command.budgetPurposes(),
                command.providerServices(),
                command.deliverables(),
                command.tasks()
            )
        );
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "DELIVERY_PACKAGE_CREATED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            "Delivery package created: " + saved.getName(),
            null
        );
        return saved;
    }

    /** Creates the reviewed template contents in the same transaction as the package. */
    private void createTemplateContents(
        String eventIdOrSlug,
        DeliveryPackage deliveryPackage,
        UUID ownerTeamMemberId,
        TemplateContentsCommand command
    ) {
        for (InitialBudgetPurpose purpose : command.budgetPurposes()) {
            packageCommercialService.allocate(
                eventIdOrSlug,
                deliveryPackage.getId(),
                new PackageCommercialService.CreateAllocationCommand(
                    purpose.label(),
                    deliveryPackage.getBudgetTreatment(),
                    purpose.amount(),
                    "Added from the reviewed package template."
                )
            );
        }
        for (InitialProviderService service : command.providerServices()) {
            packageDeliveryService.createEngagement(
                eventIdOrSlug,
                deliveryPackage.getId(),
                new PackageDeliveryService.CreateEngagementCommand(
                    service.name(), service.brief(), service.estimatedAmount(), null, null,
                    deliveryPackage.getTargetEndDate()
                )
            );
        }
        for (InitialDeliverable deliverable : command.deliverables()) {
            packageDeliveryService.createDeliverable(
                eventIdOrSlug,
                deliveryPackage.getId(),
                new PackageDeliveryService.CreateDeliverableCommand(
                    null, deliverable.name(), null, deliverable.acceptanceCriteria(),
                    ownerTeamMemberId, deliveryPackage.getTargetEndDate()
                )
            );
        }
        for (InitialTask task : command.tasks()) {
            packageDeliveryService.createTask(
                eventIdOrSlug,
                deliveryPackage.getId(),
                new PackageDeliveryService.CreatePackageTaskCommand(
                    task.title(), null, "MEDIUM", ownerTeamMemberId,
                    deliveryPackage.getTargetEndDate()
                )
            );
        }
    }

    /** Fills missing records on an older template package without duplicating existing work. */
    @Transactional
    public DeliveryPackage applyTemplateContents(
        String eventIdOrSlug,
        UUID packageId,
        TemplateContentsCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        UUID ownerId = commercialPort.findActiveAssignments(packageId).stream()
            .filter(item -> item.getAssignmentRole() == PackageAssignmentRole.ACCOUNTABLE)
            .map(PackageAssignment::getTeamMemberId)
            .findFirst()
            .orElse(null);
        boolean hasDeliverables =
            !commercialPort.findDeliverablesByPackageId(packageId).isEmpty();
        TemplateContentsCommand missingOnly = new TemplateContentsCommand(
            commercialPort.findActiveAllocationsByPackageId(packageId).isEmpty()
                ? command.budgetPurposes() : List.of(),
            commercialPort.findActiveEngagementsByPackageId(packageId).isEmpty()
                ? command.providerServices() : List.of(),
            !hasDeliverables
                ? command.deliverables() : List.of(),
            !hasDeliverables
                ? command.tasks() : List.of()
        );
        createTemplateContents(eventIdOrSlug, deliveryPackage, ownerId, missingOnly);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "DELIVERY_PACKAGE_TEMPLATE_COMPLETED",
            ENTITY_TYPE,
            deliveryPackage.getId(),
            tenantContext.getUserId(),
            "Missing template setup added to " + deliveryPackage.getName(),
            null
        );
        return deliveryPackage;
    }

    /** Adds or replaces package accountability while preserving ended history. */
    @Transactional
    public DeliveryPackage assign(
        String eventIdOrSlug,
        UUID packageId,
        AssignPackageCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        assign(event, deliveryPackage, command.teamMemberId(), command.role());
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "PACKAGE_ASSIGNMENT_CHANGED",
            ENTITY_TYPE,
            deliveryPackage.getId(),
            tenantContext.getUserId(),
            command.role() + " assigned for " + deliveryPackage.getName(),
            null
        );
        return deliveryPackage;
    }

    /**
     * Moves a package through its business lifecycle. READY enforces the
     * package minimum; risk and blocking are changed through health instead.
     */
    @Transactional
    public DeliveryPackage transition(
        String eventIdOrSlug,
        UUID packageId,
        TransitionPackageCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        DeliveryPackageStatus target = command.status();
        DeliveryPackageStatus previous = deliveryPackage.getLifecycleStatus();
        if (target == null) {
            throw new IllegalArgumentException("Package status is required.");
        }
        validateTransition(deliveryPackage, target);
        if (target == DeliveryPackageStatus.READY || target == DeliveryPackageStatus.ACTIVE) {
            validateReady(deliveryPackage);
        }
        deliveryPackage.setLifecycleStatus(target);
        if (previous == DeliveryPackageStatus.ACCEPTED
            && target == DeliveryPackageStatus.DELIVERED) {
            deliveryPackage.setAcceptedAt(null);
        }
        if (target == DeliveryPackageStatus.ACCEPTED) {
            ensureDeliverablesAccepted(deliveryPackage.getId());
            deliveryPackage.setAcceptedAt(Instant.now());
        }
        if (target == DeliveryPackageStatus.CLOSED) {
            deliveryPackage.setClosedAt(Instant.now());
        }
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "DELIVERY_PACKAGE_STATUS_CHANGED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getName() + " moved from " + previous + " to "
                + saved.getLifecycleStatus(),
            null
        );
        return saved;
    }

    /**
     * Cancels a package while preserving its planning and commercial history.
     * The reason becomes part of the durable event activity trail.
     */
    @Transactional
    public DeliveryPackage cancel(
        String eventIdOrSlug,
        UUID packageId,
        String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED) {
            throw new IllegalStateException(
                "A closed or cancelled package cannot be cancelled again.");
        }
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain why this package is no longer required.");
        }
        DeliveryPackageStatus previous = deliveryPackage.getLifecycleStatus();
        packageCommercialService.releaseForCancellation(
            event,
            deliveryPackage,
            reason.trim()
        );
        cancelPackageWorkItems(event, deliveryPackage);
        deliveryPackage.setLifecycleStatus(DeliveryPackageStatus.CANCELLED);
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "DELIVERY_PACKAGE_CANCELLED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getName() + " cancelled from " + previous + ": " + reason.trim(),
            null
        );
        return saved;
    }

    /**
     * Closes active work projected directly beneath the cancelled package.
     * Rows remain for comments and history, but leave the active My Work queue.
     */
    private void cancelPackageWorkItems(Event event, DeliveryPackage deliveryPackage) {
        collaborationService
            .findWorkItemsByParent(
                event.getOrganizationId(), event.getId(), ENTITY_TYPE, deliveryPackage.getId())
            .stream()
            .filter(item -> !"DONE".equals(item.getStatus())
                && !"CANCELLED".equals(item.getStatus()))
            .forEach(item -> {
                item.setStatus("CANCELLED");
                item.setCompletedAt(Instant.now());
                collaborationService.saveWorkItem(item);
            });
    }

    /**
     * Permanently removes only an unused draft. Any operational or commercial
     * history changes the correct action from deletion to cancellation.
     */
    @Transactional
    public void deleteDraft(String eventIdOrSlug, UUID packageId) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getLifecycleStatus() != DeliveryPackageStatus.DRAFT) {
            throw new IllegalStateException(
                "Only an unused draft package can be deleted. Cancel this package instead.");
        }
        boolean hasTasks = collaborationService
            .listWorkItems(event.getOrganizationId(), event.getId(), "COORDINATION")
            .stream()
            .anyMatch(item -> packageId.equals(item.getParentContextId()));
        if (hasTasks || commercialPort.hasPackageHistory(packageId)) {
            throw new IllegalStateException(
                "This draft contains planning history and cannot be deleted. Cancel it instead.");
        }
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "DELIVERY_PACKAGE_DELETED",
            ENTITY_TYPE,
            deliveryPackage.getId(),
            tenantContext.getUserId(),
            "Unused draft package deleted: " + deliveryPackage.getName(),
            null
        );
        commercialPort.deletePackage(deliveryPackage);
    }

    /** Changes delivery confidence without corrupting lifecycle progression. */
    @Transactional
    public DeliveryPackage setHealth(
        String eventIdOrSlug,
        UUID packageId,
        PackageHealth health
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (health == null) {
            throw new IllegalArgumentException("Package health is required.");
        }
        deliveryPackage.setHealth(health);
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "DELIVERY_PACKAGE_HEALTH_CHANGED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getName() + " is " + saved.getHealth(),
            null
        );
        return saved;
    }

    /** Updates package target dates and event-time placement together. */
    @Transactional
    public DeliveryPackage schedule(
        String eventIdOrSlug,
        UUID packageId,
        SchedulePackageCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        validateSchedule(command.targetStartDate(), command.targetEndDate());
        if (command.scheduleWindow() == null) {
            throw new IllegalArgumentException("Package schedule window is required.");
        }
        deliveryPackage.setTargetStartDate(command.targetStartDate());
        deliveryPackage.setTargetEndDate(command.targetEndDate());
        deliveryPackage.setScheduleWindow(command.scheduleWindow());
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "DELIVERY_PACKAGE_SCHEDULE_CHANGED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getName() + " moved to " + saved.getScheduleWindow(),
            null
        );
        return saved;
    }

    /** Creates a planner-facing package dependency edge in the Coordination graph. */
    @Transactional
    public PackageDependency createDependency(
        String eventIdOrSlug,
        CreateDependencyCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage predecessor = requirePackage(event, command.predecessorPackageId());
        DeliveryPackage successor = requirePackage(event, command.successorPackageId());
        if (predecessor.getId().equals(successor.getId())) {
            throw new IllegalArgumentException("A package cannot depend on itself.");
        }
        if (!predecessor.getCoordinationPlanId().equals(successor.getCoordinationPlanId())) {
            throw new IllegalArgumentException("Both packages must belong to the same Coordination plan.");
        }
        packageDependencyGraphValidator.requireAcyclic(
            commercialPort.findDependenciesByPlanId(predecessor.getCoordinationPlanId()),
            predecessor.getId(),
            successor.getId()
        );
        PackageDependency dependency = new PackageDependency();
        dependency.setId(UUID.randomUUID());
        dependency.setCoordinationPlanId(predecessor.getCoordinationPlanId());
        dependency.setEventId(event.getId());
        dependency.setPredecessorPackageId(predecessor.getId());
        dependency.setSuccessorPackageId(successor.getId());
        dependency.setDependencyType(command.dependencyType() == null
            ? DependencyType.FS
            : command.dependencyType());
        dependency.setLagDays(command.lagDays() == null ? 0 : command.lagDays());
        dependency.setBlocking(command.blocking() == null || command.blocking());
        dependency.setCriticality(command.criticality() == null
            ? Priority.MEDIUM
            : command.criticality());
        dependency.setReason(trimToNull(command.reason()));
        PackageDependency saved = commercialPort.saveDependency(dependency);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "PACKAGE_DEPENDENCY_CREATED",
            "PACKAGE_DEPENDENCY",
            saved.getId(),
            tenantContext.getUserId(),
            predecessor.getName() + " blocks " + successor.getName(),
            null
        );
        return saved;
    }

    /** Changes an edge's status without deleting the dependency history. */
    @Transactional
    public PackageDependency setDependencyStatus(
        String eventIdOrSlug,
        UUID dependencyId,
        PackageDependencyStatus status
    ) {
        Event event = requireEvent(eventIdOrSlug);
        PackageDependency dependency = commercialPort
            .findDependencyByIdAndEventId(dependencyId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Package dependency not found."));
        dependency.setStatus(status);
        PackageDependency saved = commercialPort.saveDependency(dependency);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "PACKAGE_DEPENDENCY_STATUS_CHANGED",
            "PACKAGE_DEPENDENCY",
            saved.getId(),
            tenantContext.getUserId(),
            "Package dependency marked " + saved.getStatus(),
            null
        );
        return saved;
    }

    /** Initializes the event's Coordination portfolio only after Concept authority exists. */
    private CoordinationPlan ensurePlan(Event event) {
        return commercialPort.findPlanByEventId(event.getId()).orElseGet(() -> {
            CommercialGuardrail guardrail = requireConfirmedGuardrail(event.getId());
            CoordinationPlan plan = new CoordinationPlan();
            plan.setEventId(event.getId());
            plan.setStatus(CoordinationPlanStatus.IN_PLANNING);
            CoordinationPlan saved = commercialPort.savePlan(plan);
            ensureBudget(event, guardrail);
            return saved;
        });
    }

    /** Initializes the executable budget from the approved ceiling, never from AI lines. */
    private CommercialBudget ensureBudget(Event event) {
        CommercialGuardrail guardrail = requireConfirmedGuardrail(event.getId());
        return ensureBudget(event, guardrail);
    }

    /** Creates the replacement budget exactly once for the event. */
    private CommercialBudget ensureBudget(Event event, CommercialGuardrail guardrail) {
        return commercialPort.findBudgetByEventId(event.getId()).orElseGet(() -> {
            CommercialBudget budget = new CommercialBudget();
            budget.setEventId(event.getId());
            budget.setCurrency(guardrail.getCurrency());
            budget.setAuthorisedAmount(guardrail.getCeilingAmount());
            budget.setContingencyAmount(BigDecimal.ZERO);
            budget.setStatus(CommercialBudgetStatus.DRAFT);
            return commercialPort.saveBudget(budget);
        });
    }

    /** Requires Concept's confirmed commercial authority before Coordination starts. */
    private CommercialGuardrail requireConfirmedGuardrail(UUID eventId) {
        return commercialPort.findGuardrailByEventId(eventId)
            .filter(item -> item.getStatus() == CommercialGuardrailStatus.CONFIRMED)
            .orElseThrow(() -> new IllegalStateException(
                "Confirm the Concept commercial guardrail before creating delivery packages."));
    }

    /** Applies an assignment and ends a previous accountable owner when necessary. */
    private void assign(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID teamMemberId,
        PackageAssignmentRole role
    ) {
        if (teamMemberId == null || role == null) {
            throw new IllegalArgumentException("Team member and package role are required.");
        }
        teamMemberPort.findTeamMemberByIdAndEventId(teamMemberId, event.getId())
            .orElseThrow(() -> new IllegalArgumentException(
                "The assignee must belong to this event's planning team."));
        List<PackageAssignment> assignments =
            commercialPort.findActiveAssignments(deliveryPackage.getId());
        if (role == PackageAssignmentRole.ACCOUNTABLE) {
            assignments.stream()
                .filter(item -> item.getAssignmentRole() == PackageAssignmentRole.ACCOUNTABLE)
                .filter(item -> !item.getTeamMemberId().equals(teamMemberId))
                .forEach(item -> {
                    item.setActive(false);
                    item.setEndedAt(Instant.now());
                    commercialPort.saveAssignment(item);
                });
        }
        boolean alreadyAssigned = assignments.stream()
            .anyMatch(item -> item.getTeamMemberId().equals(teamMemberId)
                && item.getAssignmentRole() == role);
        if (!alreadyAssigned) {
            PackageAssignment assignment = new PackageAssignment();
            assignment.setDeliveryPackageId(deliveryPackage.getId());
            assignment.setTeamMemberId(teamMemberId);
            assignment.setAssignmentRole(role);
            assignment.setAssignedAt(Instant.now());
            commercialPort.saveAssignment(assignment);
        }
    }

    /** Validates fields needed to create an outcome boundary. */
    private void validateCreate(CreatePackageCommand command) {
        if (command.name() == null || command.name().isBlank()) {
            throw new IllegalArgumentException("Package name is required.");
        }
        if (command.outcome() == null || command.outcome().isBlank()) {
            throw new IllegalArgumentException("Package outcome is required.");
        }
        if (command.scope() == null || command.scope().isBlank()) {
            throw new IllegalArgumentException("Package scope is required.");
        }
        validateSchedule(command.targetStartDate(), command.targetEndDate());
    }

    /** Enforces the minimum package definition before work becomes executable. */
    private void validateReady(DeliveryPackage deliveryPackage) {
        if (deliveryPackage.getDeliveryStrategy() == DeliveryStrategy.UNDECIDED) {
            throw new IllegalStateException("Choose how the package will be delivered.");
        }
        if (deliveryPackage.getBudgetTreatment() == PackageBudgetTreatment.TO_BE_ESTIMATED) {
            throw new IllegalStateException("Define the package's budget treatment.");
        }
        if (deliveryPackage.getTargetEndDate() == null) {
            throw new IllegalStateException("Set the package target date.");
        }
        boolean hasOwner = commercialPort.findActiveAssignments(deliveryPackage.getId()).stream()
            .anyMatch(item -> item.getAssignmentRole() == PackageAssignmentRole.ACCOUNTABLE);
        if (!hasOwner) {
            throw new IllegalStateException("Assign exactly one accountable package owner.");
        }
        if (commercialPort.findDeliverablesByPackageId(deliveryPackage.getId()).isEmpty()) {
            throw new IllegalStateException("Define at least one accepted-output deliverable.");
        }
        if ((deliveryPackage.getDeliveryStrategy() == DeliveryStrategy.EXTERNAL
                || deliveryPackage.getDeliveryStrategy() == DeliveryStrategy.HYBRID)
            && commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId()).isEmpty()) {
            throw new IllegalStateException(
                "External and hybrid packages require a service engagement.");
        }
    }

    /**
     * Keeps lifecycle edits deliberate: planners may advance or correct one
     * adjacent stage, and may restore cancelled work through planning.
     */
    private void validateTransition(
        DeliveryPackage deliveryPackage,
        DeliveryPackageStatus target
    ) {
        DeliveryPackageStatus current = deliveryPackage.getLifecycleStatus();
        if (current == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException("A closed package cannot change lifecycle status.");
        }
        if (target == current) {
            throw new IllegalStateException("The package is already in that stage.");
        }
        if (target == DeliveryPackageStatus.CANCELLED) {
            throw new IllegalStateException(
                "Use the package cancellation workflow and provide a reason.");
        }
        if (current == DeliveryPackageStatus.CANCELLED) {
            if (target != DeliveryPackageStatus.PLANNED) {
                throw new IllegalStateException(
                    "Restore a cancelled package to planning before progressing it.");
            }
            return;
        }
        if (target != DeliveryPackageStatus.CANCELLED
            && Math.abs(target.ordinal() - current.ordinal()) != 1) {
            throw new IllegalStateException(
                "Move the package one stage at a time.");
        }
        if (target == DeliveryPackageStatus.CLOSED
            && current != DeliveryPackageStatus.ACCEPTED) {
            throw new IllegalStateException("Accept the package before closing it.");
        }
    }

    /** Ensures package acceptance reflects outputs, not task completion. */
    private void ensureDeliverablesAccepted(UUID packageId) {
        boolean incomplete = commercialPort.findDeliverablesByPackageId(packageId).stream()
            .anyMatch(item -> item.getStatus() != PackageDeliverableStatus.ACCEPTED
                && item.getStatus() != PackageDeliverableStatus.WAIVED);
        if (incomplete) {
            throw new IllegalStateException(
                "Accept or waive every required deliverable before accepting the package.");
        }
    }

    /** Resolves a package inside its event boundary. */
    private DeliveryPackage requirePackage(Event event, UUID packageId) {
        return commercialPort.findPackageByIdAndEventId(packageId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Delivery package not found."));
    }

    /** Resolves an event inside the signed-in organization. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .filter(event -> event.getOrganizationId().equals(tenantContext.getOrganizationId()))
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Normalizes the small provenance vocabulary while preserving extension. */
    private String normalizeSource(String value) {
        return value == null || value.isBlank()
            ? "PLANNER_ADDED"
            : value.trim().toUpperCase(Locale.ROOT);
    }

    /** Converts blank optional text to null at the application boundary. */
    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Keeps all schedule commands using the same date-order rule. */
    private void validateSchedule(
        java.time.LocalDate targetStartDate,
        java.time.LocalDate targetEndDate
    ) {
        if (targetStartDate != null && targetEndDate != null
            && targetEndDate.isBefore(targetStartDate)) {
            throw new IllegalArgumentException("Package end date cannot precede its start date.");
        }
    }

    /** Inputs needed to create an outcome package from approved scope. */
    public record CreatePackageCommand(
        String name,
        String outcome,
        String scope,
        DeliveryStrategy deliveryStrategy,
        PackageBudgetTreatment budgetTreatment,
        String reportingCategory,
        String sourceType,
        String sourceReference,
        java.time.LocalDate targetStartDate,
        java.time.LocalDate targetEndDate,
        PackageScheduleWindow scheduleWindow,
        UUID accountableTeamMemberId,
        List<InitialBudgetPurpose> budgetPurposes,
        List<InitialProviderService> providerServices,
        List<InitialDeliverable> deliverables,
        List<InitialTask> tasks
    ) {}

    /** One reviewed budget purpose supplied by a package template. */
    public record InitialBudgetPurpose(String label, BigDecimal amount) {}

    /** One reviewed provider need and its estimate within the package ceiling. */
    public record InitialProviderService(String name, String brief, BigDecimal estimatedAmount) {}

    /** One reviewed deliverable supplied by a package template. */
    public record InitialDeliverable(String name, String acceptanceCriteria) {}

    /** One reviewed planning task supplied by a package template. */
    public record InitialTask(String title) {}

    /** Complete reviewed child-record set supplied by a package template. */
    public record TemplateContentsCommand(
        List<InitialBudgetPurpose> budgetPurposes,
        List<InitialProviderService> providerServices,
        List<InitialDeliverable> deliverables,
        List<InitialTask> tasks
    ) {}

    /** Assigns one event-team member to a package responsibility. */
    public record AssignPackageCommand(UUID teamMemberId, PackageAssignmentRole role) {}

    /** Requests a valid package business-lifecycle transition. */
    public record TransitionPackageCommand(DeliveryPackageStatus status) {}

    /** Moves a package on the timeline and 5C projection axis. */
    public record SchedulePackageCommand(
        java.time.LocalDate targetStartDate,
        java.time.LocalDate targetEndDate,
        PackageScheduleWindow scheduleWindow
    ) {}

    /** Describes a package-to-package dependency edge requested over HTTP. */
    public record CreateDependencyCommand(
        UUID predecessorPackageId,
        UUID successorPackageId,
        DependencyType dependencyType,
        Integer lagDays,
        Boolean blocking,
        Priority criticality,
        String reason
    ) {}
}
