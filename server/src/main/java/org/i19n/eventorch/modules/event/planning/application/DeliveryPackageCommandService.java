package org.i19n.eventorch.modules.event.planning.application;

import org.springframework.beans.factory.annotation.Autowired;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.PackageDependencyGraphValidator;
import org.i19n.eventorch.modules.event.planning.application.extraction.PackageSubmissionReadinessEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageEventCoverage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDecision;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Owns package creation, accountability, and lifecycle transitions. Financial
 * facts and provider engagement commands remain in their dedicated services.
 */
@Service
public class DeliveryPackageCommandService {

    private static final String ENTITY_TYPE = "DELIVERY_PACKAGE";

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventTeamMemberPort teamMemberPort;
    private final EventCollaborationService collaborationService;
    private final PackageDependencyGraphValidator packageDependencyGraphValidator;
    private final PackageCommercialService packageCommercialService;
    private final PackageDeliveryService packageDeliveryService;
    private final CoordinationInitializationService initializationService;
    private final PackageWorkflowNotificationService packageNotifications;
    private final TenantContext tenantContext;
    private final ApplicationTime applicationTime;

    @Autowired
    public DeliveryPackageCommandService(
        CoordinationCommercialPort commercialPort,
        EventCollaborationPort eventPort,
        EventTeamMemberPort teamMemberPort,
        EventCollaborationService collaborationService,
        PackageDependencyGraphValidator packageDependencyGraphValidator,
        PackageCommercialService packageCommercialService,
        PackageDeliveryService packageDeliveryService,
        CoordinationInitializationService initializationService,
        PackageWorkflowNotificationService packageNotifications,
        TenantContext tenantContext,
        ApplicationTime applicationTime
    ) {
        this.commercialPort = commercialPort;
        this.eventPort = eventPort;
        this.teamMemberPort = teamMemberPort;
        this.collaborationService = collaborationService;
        this.packageDependencyGraphValidator = packageDependencyGraphValidator;
        this.packageCommercialService = packageCommercialService;
        this.packageDeliveryService = packageDeliveryService;
        this.initializationService = initializationService;
        this.packageNotifications = packageNotifications;
        this.tenantContext = tenantContext;
        this.applicationTime = applicationTime;
    }

    /** Compatibility constructor for callers using the earlier signature without notifications. */
    public DeliveryPackageCommandService(
        CoordinationCommercialPort commercialPort,
        EventCollaborationPort eventPort,
        EventTeamMemberPort teamMemberPort,
        EventCollaborationService collaborationService,
        PackageDependencyGraphValidator packageDependencyGraphValidator,
        PackageCommercialService packageCommercialService,
        PackageDeliveryService packageDeliveryService,
        CoordinationInitializationService initializationService,
        TenantContext tenantContext
    ) {
        this(commercialPort, eventPort, teamMemberPort, collaborationService,
            packageDependencyGraphValidator, packageCommercialService, packageDeliveryService,
            initializationService, null, tenantContext,
            ApplicationTime.systemUtc());
    }

    /**
     * Creates a package from approved scope, planner judgment, or a governed
     * change. The Coordination plan and budget are initialized from a confirmed
     * guardrail on first use.
     */
    @Transactional
    public DeliveryPackage create(String eventIdOrSlug, CreatePackageCommand command) {
        Event event = requireEvent(eventIdOrSlug);
        requireOpenCoordination(event);
        validateCreate(event, command);
        CoordinationPlan plan = initializationService.initialize(event).plan();
        CoordinationPlan lockedPlan = commercialPort.lockPlanByEventId(event.getId())
            .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
        if (lockedPlan.invalidateDependencySetup()) commercialPort.savePlan(lockedPlan);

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
        // The package phase is a summary of its services, never a planner input.
        deliveryPackage.setScheduleWindow(null);
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);

        PackageTeamMember accountable = null;
        if (command.accountableTeamMemberId() != null) {
            accountable = addOrUpdateTeamMember(
                event,
                saved,
                command.accountableTeamMemberId(),
                PackageTeamRole.ACCOUNTABLE,
                "Accountable for the package outcome"
            );
        }
        createTemplateContents(
            eventIdOrSlug,
            saved,
            accountable,
            new TemplateContentsCommand(
                command.budgetPurposes(),
                command.providerServices(),
                command.deliverables(),
                command.tasks()
            )
        );
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            saved.getId(),
            "DELIVERY_PACKAGE_CREATED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            "Delivery package created: " + saved.getName(),
            null
        );
        if (accountable != null) {
            teamMemberPort.findTeamMemberByIdAndEventId(
                    accountable.getTeamMemberId(), event.getId())
                .ifPresent(member -> packageNotifications.notifyLeadAssigned(
                    event, saved, member, tenantContext.getUserId()));
        }
        refreshPackageEventCoverage(saved);
        return saved;
    }

    /** Creates the reviewed template contents in the same transaction as the package. */
    private void createTemplateContents(
        String eventIdOrSlug,
        DeliveryPackage deliveryPackage,
        PackageTeamMember accountable,
        TemplateContentsCommand command
    ) {
        requireDistinctTemplateNames(
            command.providerServices().stream().map(InitialProviderService::name).toList(),
            "provider services");
        requireDistinctTemplateNames(
            command.deliverables().stream().map(InitialDeliverable::name).toList(),
            "package-level deliverables");
        for (InitialProviderService service : command.providerServices()) {
            requireDistinctTemplateNames(
                (service.deliverables() == null
                    ? List.<InitialDeliverable>of() : service.deliverables()).stream()
                    .map(InitialDeliverable::name).toList(),
                "deliverables for " + service.name());
        }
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
            var existing = commercialPort.findActiveEngagementsByPackageId(
                    deliveryPackage.getId()).stream()
                .filter(item -> templateKey(item.getName()).equals(templateKey(service.name())))
                .findFirst().orElse(null);
            if (existing == null) {
                packageDeliveryService.createEngagement(
                    eventIdOrSlug,
                    deliveryPackage.getId(),
                    new PackageDeliveryService.CreateEngagementCommand(
                        service.name(), service.brief(), service.completionCheck(),
                        null,
                        service.estimatedAmount(), null, null,
                        accountable == null ? null : accountable.getId(),
                        service.targetDeliveryDate() == null
                            ? deliveryPackage.getTargetEndDate()
                            : service.targetDeliveryDate(),
                        service.scheduleWindow(),
                        serviceDeliverableCommands(service.deliverables(), accountable, deliveryPackage)
                    )
                );
            } else {
                var linkedNames = commercialPort.findDeliverablesByPackageId(
                        deliveryPackage.getId()).stream()
                    .filter(item -> existing.getId().equals(item.getServiceEngagementId()))
                    .map(item -> templateKey(item.getName()))
                    .collect(java.util.stream.Collectors.toSet());
                for (InitialDeliverable deliverable : service.deliverables() == null
                    ? List.<InitialDeliverable>of() : service.deliverables()) {
                    if (linkedNames.add(templateKey(deliverable.name()))) {
                        packageDeliveryService.createDeliverable(
                            eventIdOrSlug, deliveryPackage.getId(),
                            new PackageDeliveryService.CreateDeliverableCommand(
                                existing.getId(), deliverable.name(), deliverable.description(),
                                deliverable.acceptanceCriteria(),
                                accountable == null ? null : accountable.getId(),
                                deliveryPackage.getTargetEndDate(), null, null, null
                            )
                        );
                    }
                }
            }
        }
        for (InitialDeliverable deliverable : command.deliverables()) {
            packageDeliveryService.createDeliverable(
                eventIdOrSlug,
                deliveryPackage.getId(),
                new PackageDeliveryService.CreateDeliverableCommand(
                    null, deliverable.name(), deliverable.description(), deliverable.acceptanceCriteria(),
                    accountable == null ? null : accountable.getId(),
                    deliveryPackage.getTargetEndDate(),
                    null, null, null
                )
            );
        }
        for (InitialTask task : command.tasks()) {
            packageDeliveryService.createTask(
                eventIdOrSlug,
                deliveryPackage.getId(),
                new PackageDeliveryService.CreatePackageTaskCommand(
                    task.title(), null, "MEDIUM",
                    accountable == null ? null : accountable.getId(),
                    deliveryPackage.getTargetEndDate()
                )
            );
        }
    }

    private List<PackageDeliveryService.ServiceDeliverableCommand> serviceDeliverableCommands(
        List<InitialDeliverable> deliverables,
        PackageTeamMember accountable,
        DeliveryPackage deliveryPackage
    ) {
        if (deliverables == null) return List.of();
        return deliverables.stream().map(item ->
            new PackageDeliveryService.ServiceDeliverableCommand(
                null, item.name(), item.description(), item.acceptanceCriteria(),
                accountable == null ? null : accountable.getId(),
                deliveryPackage.getTargetEndDate(), deliveryPackage.getScheduleWindow(),
                false, null
            )
        ).toList();
    }

    /** Fills missing records on an older template package without duplicating existing work. */
    @Transactional
    public DeliveryPackage applyTemplateContents(
        String eventIdOrSlug,
        UUID packageId,
        TemplateContentsCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireOpenCoordination(event);
        commercialPort.lockPackageForTemplateRepair(packageId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Delivery package not found."));
        // The package lock stays held until the missing records are committed.
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        PackageTeamMember accountable = commercialPort.findActivePackageTeam(packageId).stream()
            .filter(item -> item.getRole() == PackageTeamRole.ACCOUNTABLE)
            .findFirst()
            .orElse(null);
        var allocationLabels = commercialPort.findActiveAllocationsByPackageId(packageId).stream()
            .map(item -> templateKey(item.getLabel())).collect(java.util.stream.Collectors.toSet());
        var existingServices = commercialPort.findActiveEngagementsByPackageId(packageId).stream()
            .collect(java.util.stream.Collectors.toMap(
                item -> templateKey(item.getName()), item -> item, (first, ignored) -> first));
        var existingDeliverables = commercialPort.findDeliverablesByPackageId(packageId);
        var packageDeliverableNames = existingDeliverables.stream()
            .filter(item -> item.getServiceEngagementId() == null)
            .map(item -> templateKey(item.getName())).collect(java.util.stream.Collectors.toSet());
        var taskTitles = collaborationService
            .listTasks(event.getOrganizationId(), event.getId(), "COORDINATION").stream()
            .filter(item -> packageId.equals(item.getParentContextId())
                && "DELIVERY_PACKAGE_TASK".equals(item.getContextType()))
            .map(item -> templateKey(item.getTitle()))
            .collect(java.util.stream.Collectors.toSet());
        TemplateContentsCommand missingOnly = new TemplateContentsCommand(
            command.budgetPurposes().stream()
                .filter(item -> allocationLabels.add(templateKey(item.label()))).toList(),
            command.providerServices().stream()
                .map(item -> {
                    ServiceEngagement existing = existingServices.get(templateKey(item.name()));
                    if (existing == null) return item;
                    var linkedNames = existingDeliverables.stream()
                        .filter(output -> existing.getId().equals(output.getServiceEngagementId()))
                        .map(output -> templateKey(output.getName()))
                        .collect(java.util.stream.Collectors.toSet());
                    var missingDeliverables = (item.deliverables() == null
                        ? List.<InitialDeliverable>of() : item.deliverables()).stream()
                        .filter(output -> linkedNames.add(templateKey(output.name()))).toList();
                    return missingDeliverables.isEmpty() ? null : new InitialProviderService(
                        item.name(), item.brief(), item.estimatedAmount(), null,
                        item.targetDeliveryDate(), item.scheduleWindow(), missingDeliverables);
                })
                .filter(Objects::nonNull).toList(),
            command.deliverables().stream()
                .filter(item -> packageDeliverableNames.add(templateKey(item.name()))).toList(),
            command.tasks().stream()
                .filter(item -> taskTitles.add(templateKey(item.title()))).toList()
        );
        if (missingOnly.budgetPurposes().isEmpty() && missingOnly.providerServices().isEmpty()
            && missingOnly.deliverables().isEmpty() && missingOnly.tasks().isEmpty()) {
            return deliveryPackage;
        }
        createTemplateContents(eventIdOrSlug, deliveryPackage, accountable, missingOnly);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            deliveryPackage.getId(),
            "DELIVERY_PACKAGE_TEMPLATE_COMPLETED",
            ENTITY_TYPE,
            deliveryPackage.getId(),
            tenantContext.getUserId(),
            "Missing template setup added to " + deliveryPackage.getName(),
            null
        );
        refreshPackageEventCoverage(deliveryPackage);
        return deliveryPackage;
    }

    /** Keeps the package's persisted event coverage derived from its services. */
    private void refreshPackageEventCoverage(DeliveryPackage deliveryPackage) {
        var coverage = PackageEventCoverage.fromServices(
            commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId()));
        if (deliveryPackage.getScheduleWindow() != coverage) {
            deliveryPackage.setScheduleWindow(coverage);
            commercialPort.savePackage(deliveryPackage);
        }
    }

    private static String templateKey(String value) {
        return value.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private void requireDistinctTemplateNames(List<String> names, String scope) {
        Set<String> seen = new HashSet<>();
        for (String name : names) {
            if (name == null || name.isBlank() || !seen.add(templateKey(name))) {
                throw new IllegalArgumentException("Use a different name for each " + scope + ".");
            }
        }
    }

    private static void requireOpenCoordination(Event event) {
        StageStatus status = event.getStageStatus(EventStage.COORDINATION);
        if (!event.isConceptLocked()
            || event.getStageStatus(EventStage.CONCEPT) != StageStatus.COMPLETE
            || (status != StageStatus.IN_PROGRESS && status != StageStatus.READY_FOR_GATE)) {
            throw new IllegalStateException(
                "Approve the Concept and open Coordination before changing the delivery plan.");
        }
    }

    /** Adds or updates one package-team member while preserving ended history. */
    @Transactional
    public DeliveryPackage addTeamMember(
        String eventIdOrSlug,
        UUID packageId,
        AddPackageTeamMemberCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        // Team membership on an archived package is frozen history — refuse
        // add/update/change so archived work cannot silently gain live owners.
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        UUID previousLeadId = commercialPort.findActivePackageTeam(packageId).stream()
            .filter(item -> item.getRole() == PackageTeamRole.ACCOUNTABLE)
            .map(PackageTeamMember::getTeamMemberId)
            .findFirst()
            .orElse(null);
        PackageTeamMember changedMember = addOrUpdateTeamMember(
            event,
            deliveryPackage,
            command.teamMemberId(),
            command.role(),
            command.responsibility()
        );
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            deliveryPackage.getId(),
            "PACKAGE_TEAM_CHANGED",
            ENTITY_TYPE,
            deliveryPackage.getId(),
            tenantContext.getUserId(),
            command.role() + " joined " + deliveryPackage.getName(),
            null
        );
        if (command.role() == PackageTeamRole.ACCOUNTABLE
            && !command.teamMemberId().equals(previousLeadId)) {
            teamMemberPort.findTeamMemberByIdAndEventId(
                    changedMember.getTeamMemberId(), event.getId())
                .ifPresent(member -> packageNotifications.notifyLeadAssigned(
                    event, deliveryPackage, member, tenantContext.getUserId()));
        }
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
        if (previous == DeliveryPackageStatus.PLANNED
            && target == DeliveryPackageStatus.DRAFT
            && (command.note() == null || command.note().isBlank())) {
            throw new IllegalArgumentException(
                "Explain what the Package Lead needs to change.");
        }
        if (event.getStageStatus(EventStage.COORDINATION) != StageStatus.COMPLETE
            && (target == DeliveryPackageStatus.ACTIVE
                || target == DeliveryPackageStatus.DELIVERED
                || target == DeliveryPackageStatus.ACCEPTED
                || target == DeliveryPackageStatus.CLOSED)) {
            throw new IllegalStateException(
                "Complete Coordination before starting package delivery.");
        }
        validateTransition(deliveryPackage, target);
        if (previous != target && (target == DeliveryPackageStatus.DRAFT
            || target == DeliveryPackageStatus.PLANNED
            || target == DeliveryPackageStatus.READY
            || target == DeliveryPackageStatus.CANCELLED)) {
            CoordinationPlan lockedPlan = commercialPort.lockPlanByEventId(event.getId())
                .orElseThrow(() -> new NoSuchElementException("Coordination plan not found."));
            if (lockedPlan.invalidateDependencySetup()) commercialPort.savePlan(lockedPlan);
        }
        if ((target == DeliveryPackageStatus.PLANNED
                && previous != DeliveryPackageStatus.READY)
            || target == DeliveryPackageStatus.READY
            || target == DeliveryPackageStatus.ACTIVE) {
            validateReady(deliveryPackage);
        }
        if (previous == DeliveryPackageStatus.PLANNED
            && target == DeliveryPackageStatus.DRAFT) {
            deliveryPackage.setReviewFeedback(command.note().trim());
        } else if (target == DeliveryPackageStatus.PLANNED) {
            // A fresh submission acknowledges that the Package Lead has
            // addressed the last review request. The activity trail retains it.
            deliveryPackage.setReviewFeedback(null);
        }
        deliveryPackage.setLifecycleStatus(target);
        if (previous == DeliveryPackageStatus.ACCEPTED
            && target == DeliveryPackageStatus.DELIVERED) {
            deliveryPackage.setAcceptedAt(null);
        }
        if (target == DeliveryPackageStatus.ACCEPTED) {
            ensurePackageCanBeAccepted(deliveryPackage);
            deliveryPackage.setAcceptedAt(applicationTime.now());
        }
        if (target == DeliveryPackageStatus.CLOSED) {
            deliveryPackage.setClosedAt(applicationTime.now());
        }
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            saved.getId(),
            "DELIVERY_PACKAGE_STATUS_CHANGED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getName() + " moved from " + previous + " to "
                + saved.getLifecycleStatus()
                + (command.note() == null || command.note().isBlank()
                    ? "" : ": " + command.note().trim()),
            null
        );
        EventTeamMember packageLead = accountableEventMember(event, saved);
        if (previous == DeliveryPackageStatus.DRAFT
            && target == DeliveryPackageStatus.PLANNED) {
            packageNotifications.notifySubmitted(
                event,
                saved,
                packageLead == null ? "The Package Lead" : packageLead.getName(),
                tenantContext.getUserId()
            );
        } else if (previous == DeliveryPackageStatus.PLANNED
            && target == DeliveryPackageStatus.DRAFT) {
            packageNotifications.notifyReturned(
                event, saved, packageLead, command.note().trim(), tenantContext.getUserId());
        } else if (previous == DeliveryPackageStatus.PLANNED
            && target == DeliveryPackageStatus.READY) {
            packageNotifications.notifyConfirmed(
                event, saved, packageEventMembers(event, saved), tenantContext.getUserId());
        }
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
        cancelPackageTasks(event, deliveryPackage);
        settleCancelledPackageCoordination(deliveryPackage, reason.trim());
        deliveryPackage.setLifecycleStatus(DeliveryPackageStatus.CANCELLED);
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            saved.getId(),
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
     * Closes every task projected directly beneath the cancelled package.
     * Completed rows are closed too: an archived package must not leave any
     * attached responsibility active in My Work.
     */
    private void cancelPackageTasks(Event event, DeliveryPackage deliveryPackage) {
        collaborationService
            .findTasksByParent(
                event.getOrganizationId(), event.getId(), ENTITY_TYPE, deliveryPackage.getId())
            .stream()
            .filter(item -> !"CANCELLED".equals(item.getStatus()))
            .forEach(item -> {
                item.setStatus("CANCELLED");
                item.setCompletedAt(applicationTime.now());
                collaborationService.saveTask(item);
            });
    }

    /** Waives open choices and graph edges so archived work cannot keep blocking live packages. */
    private void settleCancelledPackageCoordination(
        DeliveryPackage deliveryPackage,
        String cancellationReason
    ) {
        commercialPort.findDecisionsByPackageId(deliveryPackage.getId()).stream()
            .filter(item -> item.getStatus() == PackageDecisionStatus.OPEN)
            .forEach(item -> {
                item.setStatus(PackageDecisionStatus.WAIVED);
                item.setResolution("Package cancelled: " + cancellationReason);
                item.setResolvedBy(tenantContext.getUserId());
                item.setResolvedAt(applicationTime.now());
                commercialPort.saveDecision(item);
            });
        commercialPort.findDependenciesByPlanId(deliveryPackage.getCoordinationPlanId()).stream()
            .filter(item -> item.getStatus() == PackageDependencyStatus.ACTIVE)
            .filter(item -> item.getPredecessorPackageId().equals(deliveryPackage.getId())
                || item.getSuccessorPackageId().equals(deliveryPackage.getId()))
            .forEach(item -> {
                item.setStatus(PackageDependencyStatus.WAIVED);
                commercialPort.saveDependency(item);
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
            .listTasks(event.getOrganizationId(), event.getId(), "COORDINATION")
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
        PackageHealth health,
        String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        // An archived package's delivery confidence is frozen history — refuse
        // the change here rather than silently mutating an inactive package.
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        if (health == null) {
            throw new IllegalArgumentException("Package health is required.");
        }
        if (health != PackageHealth.ON_TRACK && (reason == null || reason.isBlank())) {
            throw new IllegalArgumentException(
                "Explain why this package needs attention or is blocked.");
        }
        deliveryPackage.setHealth(health);
        deliveryPackage.setHealthReason(
            health == PackageHealth.ON_TRACK ? null : reason.trim());
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            saved.getId(),
            "DELIVERY_PACKAGE_HEALTH_CHANGED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getName() + " was reported as " + saved.getHealth()
                + (saved.getHealthReason() == null ? "" : ": " + saved.getHealthReason()),
            null
        );
        return saved;
    }

    /** Updates the two setup decisions that determine how package work is delivered and funded. */
    @Transactional
    public DeliveryPackage updateSetup(
        String eventIdOrSlug,
        UUID packageId,
        UpdatePackageSetupCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        if (command.deliveryStrategy() == null || command.budgetTreatment() == null) {
            throw new IllegalArgumentException(
                "Delivery approach and budget treatment are required.");
        }
        deliveryPackage.setDeliveryStrategy(command.deliveryStrategy());
        deliveryPackage.setBudgetTreatment(command.budgetTreatment());
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            saved.getId(),
            "DELIVERY_PACKAGE_SETUP_CHANGED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            "Package setup updated: " + saved.getName(),
            null
        );
        return saved;
    }

    /** Updates the shared package and service readiness window. */
    @Transactional
    public DeliveryPackage schedule(
        String eventIdOrSlug,
        UUID packageId,
        SchedulePackageCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        // Scheduling is operational work; an archived package cannot be
        // re-placed on the timeline.
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        validateSchedule(event, command.targetStartDate(), command.targetEndDate());
        validateChildReadinessDates(
            event, deliveryPackage, command.targetStartDate(), command.targetEndDate());
        deliveryPackage.setTargetStartDate(command.targetStartDate());
        deliveryPackage.setTargetEndDate(command.targetEndDate());
        DeliveryPackage saved = commercialPort.savePackage(deliveryPackage);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            saved.getId(),
            "DELIVERY_PACKAGE_SCHEDULE_CHANGED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getName() + " readiness window updated",
            null
        );
        return saved;
    }

    private org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff reviewedHandoff(HandoffInput input) {
        return new org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff(
            input.scope(), input.prerequisite(), input.waitingWork(), null, null, null,
            "PLANNER_REVIEWED", tenantContext.getUserId(), applicationTime.now());
    }

    /** A handoff does not constrain whole-package dates. A whole-package FS sequence does. */
    public static void validateSequence(
        org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff handoff,
        DeliveryPackage predecessor, DeliveryPackage successor, DependencyType type, int lag
    ) {
        if (!"PACKAGE_SEQUENCE".equals(handoff.scope())) return;
        if (type != DependencyType.FS || lag < 0 || predecessor.getTargetEndDate() == null
            || successor.getTargetStartDate() == null
            || !predecessor.getTargetEndDate().plusDays(lag).isBefore(successor.getTargetStartDate()))
            throw new IllegalArgumentException("A whole-package sequence needs the first package to finish before the second starts. Use a specific handoff for parallel preparation.");
    }

    /** Re-reviews one saved decision without replacing its endpoints or erasing its history. */
    @Transactional
    public void reviewDependency(String eventIdOrSlug, UUID dependencyId, boolean serviceLink,
        long version, boolean blocking, String reason, HandoffInput input) {
        if (input == null) throw new IllegalArgumentException("A prepared dependency is required.");
        updateReviewedDependency(eventIdOrSlug, dependencyId, serviceLink, version, blocking, reason, reviewedHandoff(input));
    }

    /** Accepts the server's prepared explanation without asking the planner to rewrite it. */
    @Transactional
    public void reviewSuggestedDependency(String eventIdOrSlug, UUID dependencyId, boolean serviceLink,
        Long version, boolean blocking, String reason,
        org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff handoff) {
        if (version == null) throw new IllegalStateException("Check dependencies again before accepting this suggestion.");
        updateReviewedDependency(eventIdOrSlug, dependencyId, serviceLink, version, blocking, reason, handoff);
    }

    private void updateReviewedDependency(String eventIdOrSlug, UUID dependencyId, boolean serviceLink,
        long version, boolean blocking, String reason,
        org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff handoff) {
        Event event = requireEvent(eventIdOrSlug);
        CoordinationPlan plan = requireLockedCoordinationPlan(event);
        if (reason == null || reason.isBlank() || reason.length() > 1000 || handoff == null)
            throw new IllegalArgumentException("A prepared dependency and explanation are required.");
        Object previous;
        UUID packageId;
        if (serviceLink) {
            ServiceDependency link = commercialPort.findServiceDependencyByIdAndEventId(dependencyId, event.getId())
                .orElseThrow(() -> new NoSuchElementException("Service dependency not found."));
            if (!plan.getId().equals(link.getCoordinationPlanId())) throw new NoSuchElementException("Service dependency not found.");
            if (link.getVersion() != version) throw new org.springframework.dao.OptimisticLockingFailureException("This link changed. Reload before reviewing it.");
            if (link.getStatus() == PackageDependencyStatus.WAIVED) throw new IllegalStateException("This link was removed. Restore it before accepting a suggestion.");
            if (!"HANDOFF".equals(handoff.scope())) throw new IllegalArgumentException("Service links describe specific handoffs.");
            var from = commercialPort.findEngagementByIdAndEventId(link.getPredecessorServiceId(), event.getId()).orElseThrow();
            var to = commercialPort.findEngagementByIdAndEventId(link.getSuccessorServiceId(), event.getId()).orElseThrow();
            requireDependencyPackage(event, from.getDeliveryPackageId());
            requireDependencyPackage(event, to.getDeliveryPackageId());
            packageId = from.getDeliveryPackageId();
            previous = java.util.Map.of("reason", Objects.toString(link.getReason(), ""), "blocking", link.isBlocking(),
                "status", link.getStatus().name(), "handoff", link.getHandoff() == null ? "UNREVIEWED" : link.getHandoff());
            link.setHandoff(handoff); link.setReason(reason.strip()); link.setBlocking(blocking);
            if (link.getStatus() == PackageDependencyStatus.SATISFIED) link.setStatus(PackageDependencyStatus.ACTIVE);
            commercialPort.saveServiceDependency(link);
        } else {
            PackageDependency link = commercialPort.findDependencyByIdAndEventId(dependencyId, event.getId())
                .orElseThrow(() -> new NoSuchElementException("Package dependency not found."));
            if (!plan.getId().equals(link.getCoordinationPlanId())) throw new NoSuchElementException("Package dependency not found.");
            if (link.getVersion() != version) throw new org.springframework.dao.OptimisticLockingFailureException("This link changed. Reload before reviewing it.");
            if (link.getStatus() == PackageDependencyStatus.WAIVED) throw new IllegalStateException("This link was removed. Restore it before accepting a suggestion.");
            var from = requireDependencyPackage(event, link.getPredecessorPackageId());
            var to = requireDependencyPackage(event, link.getSuccessorPackageId());
            validateSequence(handoff, from, to, link.getDependencyType(), link.getLagDays());
            packageId = from.getId();
            previous = java.util.Map.of("reason", Objects.toString(link.getReason(), ""), "blocking", link.isBlocking(),
                "status", link.getStatus().name(), "handoff", link.getHandoff() == null ? "UNREVIEWED" : link.getHandoff());
            link.setHandoff(handoff); link.setReason(reason.strip()); link.setBlocking(blocking);
            if (link.getStatus() == PackageDependencyStatus.SATISFIED) {
                link.setStatus(PackageDependencyStatus.ACTIVE); link.setFulfillmentNote(null);
            }
            commercialPort.saveDependency(link);
        }
        collaborationService.trackPackageActivity(event.getOrganizationId(), event.getId(), packageId,
            "DEPENDENCY_REVIEWED", serviceLink ? "SERVICE_DEPENDENCY" : "PACKAGE_DEPENDENCY", dependencyId,
            tenantContext.getUserId(), "Dependency handoff reviewed",
            tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(java.util.Map.of(
                "previous", previous, "review", handoff, "reason", reason.strip(), "blocking", blocking)));
    }

    /** Creates a planner-facing package dependency edge in the Coordination graph. */
    @Transactional
    public PackageDependency createDependency(
        String eventIdOrSlug,
        CreateDependencyCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        CoordinationPlan lockedPlan = requireLockedCoordinationPlan(event);
        if (command.reason() == null || command.reason().isBlank()) {
            throw new IllegalArgumentException("Describe the handoff required between these packages.");
        }
        DeliveryPackage predecessor = requireDependencyPackage(event, command.predecessorPackageId());
        DeliveryPackage successor = requireDependencyPackage(event, command.successorPackageId());
        if (predecessor.getId().equals(successor.getId())) {
            throw new IllegalArgumentException("A package cannot depend on itself.");
        }
        if (!predecessor.getCoordinationPlanId().equals(successor.getCoordinationPlanId())) {
            throw new IllegalArgumentException("Both packages must belong to the same Coordination plan.");
        }
        if (!lockedPlan.getId().equals(predecessor.getCoordinationPlanId())) {
            throw new IllegalArgumentException("Both packages must belong to this event's Coordination plan.");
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
        PackageTeamMember owner = command.ownerPackageMemberId() == null
            ? defaultCoordinationOwner(event, predecessor)
            : requireCoordinationOwner(event, predecessor, command.ownerPackageMemberId());
        dependency.setOwnerPackageMemberId(owner.getId());
        dependency.setDependencyType(command.dependencyType() == null
            ? DependencyType.FS
            : command.dependencyType());
        dependency.setLagDays(command.lagDays() == null ? 0 : command.lagDays());
        dependency.setBlocking(command.blocking() == null || command.blocking());
        dependency.setCriticality(command.criticality() == null
            ? Priority.MEDIUM
            : command.criticality());
        dependency.setReason(trimToNull(command.reason()));
        if (command.handoff() != null) {
            var handoff = reviewedHandoff(command.handoff());
            validateSequence(handoff, predecessor, successor, dependency.getDependencyType(), dependency.getLagDays());
            dependency.setHandoff(handoff);
        }
        PackageDependency saved = commercialPort.saveDependency(dependency);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            predecessor.getId(),
            "PACKAGE_DEPENDENCY_CREATED",
            "PACKAGE_DEPENDENCY",
            saved.getId(),
            tenantContext.getUserId(),
            predecessor.getName() + (dependency.isBlocking() ? " provides a required handoff to " : " coordinates with ")
                + successor.getName(),
            null
        );
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), successor.getId(),
            "PACKAGE_DEPENDENCY_CREATED", "PACKAGE_DEPENDENCY", saved.getId(),
            tenantContext.getUserId(), predecessor.getName()
                + (dependency.isBlocking() ? " provides a required handoff to " : " coordinates with ")
                + successor.getName(), null);
        return saved;
    }

    /** Creates a planner-owned service handoff inside one Coordination plan. */
    @Transactional
    public ServiceDependency createServiceDependency(
        String eventIdOrSlug,
        CreateServiceDependencyCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        CoordinationPlan lockedPlan = requireLockedCoordinationPlan(event);
        if (command.reason() == null || command.reason().isBlank()) {
            throw new IllegalArgumentException("Describe the service handoff required.");
        }
        ServiceEngagement predecessor = commercialPort
            .findEngagementByIdAndEventId(command.predecessorServiceId(), event.getId())
            .orElseThrow(() -> new NoSuchElementException("Enabling service not found."));
        ServiceEngagement successor = commercialPort
            .findEngagementByIdAndEventId(command.successorServiceId(), event.getId())
            .orElseThrow(() -> new NoSuchElementException("Dependent service not found."));
        if (predecessor.getId().equals(successor.getId())) {
            throw new IllegalArgumentException("A service cannot depend on itself.");
        }
        DeliveryPackage predecessorPackage = requireDependencyPackage(event, predecessor.getDeliveryPackageId());
        DeliveryPackage successorPackage = requireDependencyPackage(event, successor.getDeliveryPackageId());
        if (!predecessorPackage.getCoordinationPlanId().equals(successorPackage.getCoordinationPlanId())) {
            throw new IllegalArgumentException("Both services must belong to the same Coordination plan.");
        }
        if (!lockedPlan.getId().equals(predecessorPackage.getCoordinationPlanId())) {
            throw new IllegalArgumentException("Both services must belong to this event's Coordination plan.");
        }
        List<ServiceDependency> existing = commercialPort
            .findServiceDependenciesByPlanId(predecessorPackage.getCoordinationPlanId());
        if (existing.stream().anyMatch(item -> item.getStatus() != PackageDependencyStatus.WAIVED
            && item.getPredecessorServiceId().equals(predecessor.getId())
            && item.getSuccessorServiceId().equals(successor.getId()))) {
            throw new IllegalArgumentException("That service dependency already exists.");
        }
        requireServiceDependencyAcyclic(existing, predecessor.getId(), successor.getId());

        ServiceDependency dependency = new ServiceDependency();
        dependency.setId(UUID.randomUUID());
        dependency.setCoordinationPlanId(predecessorPackage.getCoordinationPlanId());
        dependency.setEventId(event.getId());
        dependency.setPredecessorServiceId(predecessor.getId());
        dependency.setSuccessorServiceId(successor.getId());
        dependency.setBlocking(command.blocking());
        dependency.setReason(trimToNull(command.reason()));
        if (command.handoff() != null) {
            var handoff = reviewedHandoff(command.handoff());
            if (!org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff.HANDOFF.equals(handoff.scope()))
                throw new IllegalArgumentException("A service link describes a specific handoff, not a whole-package sequence.");
            dependency.setHandoff(handoff);
        }
        ServiceDependency saved = commercialPort.saveServiceDependency(dependency);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), predecessorPackage.getId(),
            "SERVICE_DEPENDENCY_CREATED", "SERVICE_DEPENDENCY", saved.getId(),
            tenantContext.getUserId(), predecessor.getName()
                + (dependency.isBlocking() ? " enables " : " coordinates with ")
                + successor.getName(), null);
        if (!predecessorPackage.getId().equals(successorPackage.getId())) {
            collaborationService.trackPackageActivity(
                event.getOrganizationId(), event.getId(), successorPackage.getId(),
                "SERVICE_DEPENDENCY_CREATED", "SERVICE_DEPENDENCY", saved.getId(),
                tenantContext.getUserId(), predecessor.getName()
                    + (dependency.isBlocking() ? " enables " : " coordinates with ")
                    + successor.getName(), null);
        }
        return saved;
    }

    @Transactional
    public ServiceDependency setServiceDependencyStatus(
        String eventIdOrSlug, UUID dependencyId, PackageDependencyStatus status
    ) {
        Event event = requireEvent(eventIdOrSlug);
        CoordinationPlan lockedPlan = requireLockedCoordinationPlan(event);
        if (status == null) throw new IllegalArgumentException("Dependency status is required.");
        ServiceDependency dependency = commercialPort
            .findServiceDependencyByIdAndEventId(dependencyId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Service dependency not found."));
        if (!lockedPlan.getId().equals(dependency.getCoordinationPlanId())) {
            throw new NoSuchElementException("Service dependency not found.");
        }
        ServiceEngagement predecessor = commercialPort
            .findEngagementByIdAndEventId(dependency.getPredecessorServiceId(), event.getId())
            .orElseThrow(() -> new NoSuchElementException("Enabling service not found."));
        ServiceEngagement successor = commercialPort
            .findEngagementByIdAndEventId(dependency.getSuccessorServiceId(), event.getId())
            .orElseThrow(() -> new NoSuchElementException("Dependent service not found."));
        requireDependencyPackage(event, predecessor.getDeliveryPackageId());
        requireDependencyPackage(event, successor.getDeliveryPackageId());
        if (dependency.getStatus() == status) return dependency;
        if (status == PackageDependencyStatus.ACTIVE) {
            requireServiceDependencyAcyclic(
                commercialPort.findServiceDependenciesByPlanId(lockedPlan.getId()),
                dependency.getPredecessorServiceId(),
                dependency.getSuccessorServiceId());
        }
        dependency.setStatus(status);
        ServiceDependency saved = commercialPort.saveServiceDependency(dependency);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), predecessor.getDeliveryPackageId(),
            "SERVICE_DEPENDENCY_STATUS_CHANGED", "SERVICE_DEPENDENCY", saved.getId(),
            tenantContext.getUserId(), predecessor.getName() + " → " + successor.getName()
                + " is " + status.name().toLowerCase(), null);
        if (!predecessor.getDeliveryPackageId().equals(successor.getDeliveryPackageId())) {
            collaborationService.trackPackageActivity(
                event.getOrganizationId(), event.getId(), successor.getDeliveryPackageId(),
                "SERVICE_DEPENDENCY_STATUS_CHANGED", "SERVICE_DEPENDENCY", saved.getId(),
                tenantContext.getUserId(), predecessor.getName() + " → " + successor.getName()
                    + " is " + status.name().toLowerCase(), null);
        }
        return saved;
    }

    private void requireServiceDependencyAcyclic(
        List<ServiceDependency> dependencies, UUID predecessor, UUID successor
    ) {
        var outgoing = new java.util.HashMap<UUID, java.util.Set<UUID>>();
        dependencies.stream()
            .filter(item -> item.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(item -> outgoing
                .computeIfAbsent(item.getPredecessorServiceId(), ignored -> new java.util.HashSet<>())
                .add(item.getSuccessorServiceId()));
        var visited = new java.util.HashSet<UUID>();
        var stack = new java.util.ArrayDeque<UUID>();
        stack.push(successor);
        while (!stack.isEmpty()) {
            UUID current = stack.pop();
            if (current.equals(predecessor)) {
                throw new IllegalArgumentException("That connection would create a circular dependency.");
            }
            if (!visited.add(current)) continue;
            outgoing.getOrDefault(current, java.util.Set.of()).forEach(stack::push);
        }
    }

    /** Changes an edge's status without deleting the dependency history. */
    @Transactional
    public PackageDependency setDependencyStatus(
        String eventIdOrSlug,
        UUID dependencyId,
        PackageDependencyStatus status
    ) {
        return setDependencyStatus(eventIdOrSlug, dependencyId, status, null);
    }

    /** Records dependency state and requires a planner note for fulfillment. */
    @Transactional
    public PackageDependency setDependencyStatus(
        String eventIdOrSlug,
        UUID dependencyId,
        PackageDependencyStatus status,
        String fulfillmentNote
    ) {
        Event event = requireEvent(eventIdOrSlug);
        CoordinationPlan lockedPlan = requireLockedCoordinationPlan(event);
        if (status == null) throw new IllegalArgumentException("Dependency status is required.");
        PackageDependency dependency = commercialPort
            .findDependencyByIdAndEventId(dependencyId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Package dependency not found."));
        if (!lockedPlan.getId().equals(dependency.getCoordinationPlanId())) {
            throw new NoSuchElementException("Package dependency not found.");
        }
        requireDependencyPackage(event, dependency.getPredecessorPackageId());
        requireDependencyPackage(event, dependency.getSuccessorPackageId());
        if (status == PackageDependencyStatus.ACTIVE
            && dependency.getStatus() != PackageDependencyStatus.ACTIVE) {
            packageDependencyGraphValidator.requireAcyclic(
                commercialPort.findDependenciesByPlanId(lockedPlan.getId()),
                dependency.getPredecessorPackageId(),
                dependency.getSuccessorPackageId());
        }
        if (status == PackageDependencyStatus.SATISFIED) {
            if (dependency.getOwnerPackageMemberId() == null) {
                throw new IllegalStateException(
                    "Assign the enabling package member before recording this handoff as fulfilled.");
            }
            String note = trimToNull(fulfillmentNote);
            if (note == null) {
                throw new IllegalArgumentException(
                    "Add a note describing the completed handoff before marking it fulfilled.");
            }
            if (note.length() > 1000) {
                throw new IllegalArgumentException("The fulfillment note must be 1000 characters or fewer.");
            }
            dependency.setFulfillmentNote(note);
        } else {
            dependency.setFulfillmentNote(null);
        }
        dependency.setStatus(status);
        PackageDependency saved = commercialPort.saveDependency(dependency);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            dependency.getPredecessorPackageId(),
            "PACKAGE_DEPENDENCY_STATUS_CHANGED",
            "PACKAGE_DEPENDENCY",
            saved.getId(),
            tenantContext.getUserId(),
            "Package dependency marked " + saved.getStatus(),
            null
        );
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(),
            dependency.getSuccessorPackageId(),
            "PACKAGE_DEPENDENCY_STATUS_CHANGED", "PACKAGE_DEPENDENCY",
            saved.getId(), tenantContext.getUserId(),
            "Package dependency marked " + saved.getStatus(), null);
        return saved;
    }

    /** Reassigns dependency follow-through inside the enabling package. */
    @Transactional
    public PackageDependency assignDependencyOwner(
        String eventIdOrSlug,
        UUID packageId,
        UUID dependencyId,
        UUID ownerPackageMemberId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        // Handoff ownership is an operational coordination field. A confirmed
        // plan may still need its team to carry that work through, so only
        // closed or archived packages are immutable here.
        DeliveryPackage predecessor = requireDependencyPackage(event, packageId);
        PackageDependency dependency = commercialPort
            .findDependencyByIdAndEventId(dependencyId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Package dependency not found."));
        if (!dependency.getPredecessorPackageId().equals(predecessor.getId())) {
            throw new IllegalArgumentException(
                "Dependency follow-through belongs to the enabling package team.");
        }
        if (dependency.getStatus() != PackageDependencyStatus.ACTIVE) {
            throw new IllegalStateException("A settled dependency keeps its recorded owner.");
        }
        PackageTeamMember owner = requireCoordinationOwner(
            event, predecessor, ownerPackageMemberId);
        dependency.setOwnerPackageMemberId(owner.getId());
        PackageDependency saved = commercialPort.saveDependency(dependency);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), predecessor.getId(),
            "PACKAGE_DEPENDENCY_OWNER_CHANGED", "PACKAGE_DEPENDENCY",
            saved.getId(), tenantContext.getUserId(),
            "Dependency follow-through reassigned", null);
        return saved;
    }

    /** Opens a dated operational decision with one accountable coordinator. */
    @Transactional
    public PackageDecision createDecision(
        String eventIdOrSlug,
        UUID packageId,
        CreateDecisionCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        if (command.title() == null || command.title().isBlank() || command.dueDate() == null) {
            throw new IllegalArgumentException("Decision and needed-by date are required.");
        }
        if (isOutsidePackageWindow(
                command.dueDate(), deliveryPackage.getTargetStartDate(), deliveryPackage.getTargetEndDate())
            || event.getStartDate() == null
            || !command.dueDate().isBefore(event.getStartDate())) {
            throw new IllegalArgumentException(
                "Decision deadlines must be inside the package readiness window and before the event starts.");
        }
        PackageTeamMember owner = requireCoordinationOwner(
            event, deliveryPackage, command.ownerPackageMemberId());
        PackageDecision decision = new PackageDecision();
        decision.setDeliveryPackageId(deliveryPackage.getId());
        decision.setTitle(command.title().trim());
        decision.setContext(trimToNull(command.context()));
        decision.setOwnerPackageMemberId(owner.getId());
        decision.setDueDate(command.dueDate());
        PackageDecision saved = commercialPort.saveDecision(decision);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), packageId,
            "PACKAGE_DECISION_OPENED",
            "PACKAGE_DECISION", saved.getId(), tenantContext.getUserId(),
            "Decision needed: " + saved.getTitle(), null);
        notifyPackageMemberAssignment(
            event,
            deliveryPackage,
            owner,
            "DECISION_ASSIGNED",
            "Package decision assigned to you",
            saved.getTitle()
        );
        return saved;
    }

    /** Reassigns an open decision without changing its question or due date. */
    @Transactional
    public PackageDecision assignDecisionOwner(
        String eventIdOrSlug,
        UUID packageId,
        UUID decisionId,
        UUID ownerPackageMemberId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        PackageDecision decision = requireOpenDecision(packageId, decisionId);
        PackageTeamMember owner = requireCoordinationOwner(
            event, deliveryPackage, ownerPackageMemberId);
        decision.setOwnerPackageMemberId(owner.getId());
        PackageDecision saved = commercialPort.saveDecision(decision);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), deliveryPackage.getId(),
            "PACKAGE_DECISION_OWNER_CHANGED", "PACKAGE_DECISION", saved.getId(),
            tenantContext.getUserId(), "Decision responsibility reassigned", null);
        notifyPackageMemberAssignment(
            event,
            deliveryPackage,
            owner,
            "DECISION_ASSIGNED",
            "Package decision assigned to you",
            saved.getTitle()
        );
        return saved;
    }

    /** Records a decision or waiver as immutable package coordination history. */
    @Transactional
    public PackageDecision resolveDecision(
        String eventIdOrSlug,
        UUID packageId,
        UUID decisionId,
        PackageDecisionStatus status,
        String resolution
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireMutablePackage(event, packageId);
        if (status != PackageDecisionStatus.DECIDED && status != PackageDecisionStatus.WAIVED) {
            throw new IllegalArgumentException("Decision must be recorded or waived.");
        }
        if (resolution == null || resolution.isBlank()) {
            throw new IllegalArgumentException(
                status == PackageDecisionStatus.DECIDED
                    ? "Record the decision that was made."
                    : "Explain why this decision is no longer required.");
        }
        PackageDecision decision = requireOpenDecision(packageId, decisionId);
        decision.setStatus(status);
        decision.setResolution(resolution.trim());
        decision.setResolvedBy(tenantContext.getUserId());
        decision.setResolvedAt(applicationTime.now());
        PackageDecision saved = commercialPort.saveDecision(decision);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), packageId,
            "PACKAGE_DECISION_RESOLVED",
            "PACKAGE_DECISION", saved.getId(), tenantContext.getUserId(),
            saved.getTitle() + " marked " + saved.getStatus(), null);
        return saved;
    }

    /**
     * Maintains one active membership per person and one accountable member per
     * package while retaining every ended membership as responsibility history.
     */
    private PackageTeamMember addOrUpdateTeamMember(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID teamMemberId,
        PackageTeamRole role,
        String responsibility
    ) {
        if (teamMemberId == null || role == null) {
            throw new IllegalArgumentException("Team member and package role are required.");
        }
        if (responsibility == null || responsibility.isBlank()) {
            throw new IllegalArgumentException(
                "Explain what this person is responsible for in the package.");
        }
        EventTeamMember eventMember = teamMemberPort
            .findTeamMemberByIdAndEventId(teamMemberId, event.getId())
            .orElseThrow(() -> new IllegalArgumentException(
                "Add this person to the event planning team before adding them to a package."));
        if (role == PackageTeamRole.ACCOUNTABLE
            && eventMember.getEventRole() == org.i19n.eventorch.modules.event.planning.domain.enums.EventRole.LEAD_PLANNER) {
            throw new IllegalArgumentException(
                "Choose a Package Lead other than the event's Lead Planner.");
        }
        if (role == PackageTeamRole.ACCOUNTABLE && eventMember.getUserId() == null) {
            throw new IllegalArgumentException(
                "The Package Lead must have an active Eventorch account.");
        }
        List<PackageTeamMember> packageTeam =
            commercialPort.findActivePackageTeam(deliveryPackage.getId());
        boolean deactivatedExisting = false;
        if (role == PackageTeamRole.ACCOUNTABLE) {
            for (PackageTeamMember item : packageTeam) {
                if (item.getRole() != PackageTeamRole.ACCOUNTABLE
                    || item.getTeamMemberId().equals(teamMemberId)) {
                    continue;
                }
                // Handover changes accountability without removing the outgoing
                // planner or orphaning work attached to their membership.
                item.setRole(PackageTeamRole.RESPONSIBLE);
                commercialPort.savePackageTeamMember(item);
                commercialPort.flushTeamMembership();
            }
        }
        PackageTeamMember current = packageTeam.stream()
            .filter(item -> item.getTeamMemberId().equals(teamMemberId))
            .findFirst()
            .orElse(null);
        if (current != null && current.getRole() == role) {
            current.setResponsibility(responsibility.trim());
            return commercialPort.savePackageTeamMember(current);
        }
        if (current != null && role == PackageTeamRole.ACCOUNTABLE) {
            current.setRole(role);
            current.setResponsibility(responsibility.trim());
            return commercialPort.savePackageTeamMember(current);
        }
        if (current != null) {
            assertMembershipCanEnd(event, deliveryPackage, current);
            current.setActive(false);
            current.setEndedAt(applicationTime.now());
            commercialPort.savePackageTeamMember(current);
            deactivatedExisting = true;
        }
        // Ending a membership sets active = false; the replacement row below is
        // inserted active = true for the same person and package. A partial
        // unique index allows only one active row per (package, member), so the
        // deactivating UPDATE must hit the database before the INSERT — flush it
        // explicitly, because Hibernate would otherwise order the INSERT first
        // and momentarily create two active rows (a false duplicate-key 409).
        if (deactivatedExisting) {
            commercialPort.flushTeamMembership();
        }
        PackageTeamMember member = new PackageTeamMember();
        member.setDeliveryPackageId(deliveryPackage.getId());
        member.setTeamMemberId(teamMemberId);
        member.setRole(role);
        member.setResponsibility(responsibility.trim());
        member.setJoinedAt(applicationTime.now());
        return commercialPort.savePackageTeamMember(member);
    }

    /** Resolves the currently accountable package member to their event account. */
    private EventTeamMember accountableEventMember(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        return commercialPort.findActivePackageTeam(deliveryPackage.getId()).stream()
            .filter(item -> item.getRole() == PackageTeamRole.ACCOUNTABLE)
            .findFirst()
            .flatMap(item -> teamMemberPort.findTeamMemberByIdAndEventId(
                item.getTeamMemberId(), event.getId()))
            .orElse(null);
    }

    /** Resolves only active package participants for targeted confirmation notices. */
    private List<EventTeamMember> packageEventMembers(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        return commercialPort.findActivePackageTeam(deliveryPackage.getId()).stream()
            .map(PackageTeamMember::getTeamMemberId)
            .distinct()
            .map(teamMemberId -> teamMemberPort.findTeamMemberByIdAndEventId(
                teamMemberId, event.getId()).orElse(null))
            .filter(java.util.Objects::nonNull)
            .toList();
    }

    /** Routes one package decision directly to its accountable participant. */
    private void notifyPackageMemberAssignment(
        Event event,
        DeliveryPackage deliveryPackage,
        PackageTeamMember packageMember,
        String type,
        String title,
        String workName
    ) {
        teamMemberPort.findTeamMemberByIdAndEventId(
                packageMember.getTeamMemberId(), event.getId())
            .ifPresent(member -> collaborationService.notifyUser(
                event,
                member.getUserId(),
                tenantContext.getUserId(),
                type,
                title,
                deliveryPackage.getName() + " · " + workName,
                ENTITY_TYPE,
                deliveryPackage.getId()
            ));
    }

    /** Prevents a role edit from orphaning open work that still names this membership. */
    private void assertMembershipCanEnd(
        Event event,
        DeliveryPackage deliveryPackage,
        PackageTeamMember packageMember
    ) {
        long openTasks = collaborationService.findTasksByParent(
                event.getOrganizationId(),
                event.getId(),
                ENTITY_TYPE,
                deliveryPackage.getId()
            ).stream()
            .filter(task -> packageMember.getId().equals(task.getAssignedPackageMemberId()))
            .filter(task -> !"DONE".equals(task.getStatus())
                && !"CANCELLED".equals(task.getStatus()))
            .count();
        long activeServices = commercialPort
            .findActiveEngagementsByPackageId(deliveryPackage.getId())
            .stream()
            .filter(service -> packageMember.getId().equals(
                service.getCoordinatorPackageMemberId()))
            .filter(service -> service.getLifecycleStatus() != ServiceEngagementStatus.CLOSED
                && service.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED)
            .count();
        long openDeliverables = commercialPort
            .findDeliverablesByPackageId(deliveryPackage.getId())
            .stream()
            .filter(deliverable -> packageMember.getId().equals(
                deliverable.getOwnerPackageMemberId()))
            .filter(deliverable -> deliverable.getStatus() != PackageDeliverableStatus.ACCEPTED
                && deliverable.getStatus() != PackageDeliverableStatus.WAIVED)
            .count();
        long openDecisions = commercialPort.findDecisionsByPackageId(deliveryPackage.getId())
            .stream()
            .filter(decision -> packageMember.getId().equals(
                decision.getOwnerPackageMemberId()))
            .filter(decision -> decision.getStatus() == PackageDecisionStatus.OPEN)
            .count();
        long activeDependencies = commercialPort
            .findDependenciesByPlanId(deliveryPackage.getCoordinationPlanId())
            .stream()
            .filter(dependency -> packageMember.getId().equals(
                dependency.getOwnerPackageMemberId()))
            .filter(dependency -> dependency.getStatus() == PackageDependencyStatus.ACTIVE)
            .count();
        if (openTasks + activeServices + openDeliverables
            + openDecisions + activeDependencies > 0) {
            throw new IllegalStateException(
                "Reassign this member's open responsibilities before changing their package authority: "
                    + openTasks + " task(s), "
                    + activeServices + " service(s), and "
                    + openDeliverables + " deliverable(s), "
                    + openDecisions + " decision(s), and "
                    + activeDependencies + " dependency follow-up(s)."
            );
        }
    }

    /**
     * Resolves a package and refuses planning changes after its plan is approved.
     * An archived package's tasks, health, schedule, team, services, outputs,
     * decisions, and dependencies are frozen history — only lifecycle restore
     * (through {@code transition}) may touch it again, so that path deliberately
     * resolves the package with the unguarded {@link #requirePackage} instead of
     * this helper. Every other mutation runs through here so the read-only rule
     * is enforced in one place rather than re-checked per command.
     */
    private DeliveryPackage requireMutablePackage(Event event, UUID packageId) {
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.READY) {
            throw new IllegalStateException(
                "The approved plan is locked. Reopen the package before changing its planning data.");
        }
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException(
                "Archived or closed packages cannot be changed.");
        }
        return deliveryPackage;
    }

    /** Dependency links are event-level coordination records, not package edits. */
    private DeliveryPackage requireDependencyPackage(Event event, UUID packageId) {
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException("Archived or closed packages cannot be linked.");
        }
        return deliveryPackage;
    }

    /** Loads an unresolved decision inside the exact package being changed. */
    private PackageDecision requireOpenDecision(UUID packageId, UUID decisionId) {
        PackageDecision decision = commercialPort
            .findDecisionByIdAndPackageId(decisionId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Package decision not found."));
        if (decision.getStatus() != PackageDecisionStatus.OPEN) {
            throw new IllegalStateException("A resolved package decision cannot be changed.");
        }
        return decision;
    }

    /** Resolves an accepted Accountable or Responsible package member. */
    private PackageTeamMember requireCoordinationOwner(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID packageMemberId
    ) {
        if (packageMemberId == null) {
            throw new IllegalArgumentException(
                "Choose an accountable or responsible package member.");
        }
        PackageTeamMember member = commercialPort
            .findActivePackageTeamMember(deliveryPackage.getId(), packageMemberId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Choose an active member of the enabling package team."));
        if (member.getRole() != PackageTeamRole.ACCOUNTABLE
            && member.getRole() != PackageTeamRole.RESPONSIBLE) {
            throw new IllegalArgumentException(
                "Decision and dependency coordination requires an Accountable or Responsible member.");
        }
        var eventMember = teamMemberPort
            .findTeamMemberByIdAndEventId(member.getTeamMemberId(), event.getId())
            .orElseThrow(() -> new IllegalStateException(
                "This package member no longer belongs to the event team."));
        if (eventMember.getUserId() == null) {
            throw new IllegalArgumentException(
                "This package member must accept their event invitation before coordinating decisions.");
        }
        return member;
    }

    /** Defaults graph-created follow-through to the enabling package lead. */
    private PackageTeamMember defaultCoordinationOwner(
        Event event,
        DeliveryPackage deliveryPackage
    ) {
        PackageTeamMember member = commercialPort.findActivePackageTeam(deliveryPackage.getId())
            .stream()
            .filter(item -> item.getRole() == PackageTeamRole.ACCOUNTABLE)
            .findFirst()
            .orElseGet(() -> commercialPort.findActivePackageTeam(deliveryPackage.getId())
                .stream()
                .filter(item -> item.getRole() == PackageTeamRole.RESPONSIBLE)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException(
                    "Assign an accountable or responsible member to the enabling package first.")));
        return requireCoordinationOwner(event, deliveryPackage, member.getId());
    }

    /** Validates fields needed to create an outcome boundary. */
    private void validateCreate(Event event, CreatePackageCommand command) {
        if (command.name() == null || command.name().isBlank()) {
            throw new IllegalArgumentException("Package name is required.");
        }
        if (command.outcome() == null || command.outcome().isBlank()) {
            throw new IllegalArgumentException("Package outcome is required.");
        }
        if (command.scope() == null || command.scope().isBlank()) {
            throw new IllegalArgumentException("Package scope is required.");
        }
        if (command.accountableTeamMemberId() == null) {
            throw new IllegalArgumentException("Choose the Package Lead.");
        }
        EventTeamMember packageLead = teamMemberPort
            .findTeamMemberByIdAndEventId(command.accountableTeamMemberId(), event.getId())
            .orElseThrow(() -> new IllegalArgumentException(
                "Choose a Package Lead from the event team."));
        if (packageLead.getEventRole()
            == org.i19n.eventorch.modules.event.planning.domain.enums.EventRole.LEAD_PLANNER) {
            throw new IllegalArgumentException(
                "Choose a Package Lead other than the event's Lead Planner.");
        }
        if (packageLead.getUserId() == null) {
            throw new IllegalArgumentException(
                "The Package Lead must have an active Eventorch account.");
        }
        validateSchedule(event, command.targetStartDate(), command.targetEndDate());
        validateInitialEstimateCapacity(command);
    }

    /** Keeps reviewed provider estimates within the package budget at creation time. */
    private void validateInitialEstimateCapacity(CreatePackageCommand command) {
        List<InitialProviderService> services = command.providerServices() == null
            ? List.of() : command.providerServices();
        List<InitialBudgetPurpose> purposes = command.budgetPurposes() == null
            ? List.of() : command.budgetPurposes();
        BigDecimal estimateTotal = BigDecimal.ZERO;
        for (InitialProviderService service : services) {
            if (service == null || service.estimatedAmount() == null
                || service.estimatedAmount().compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException(
                    "Provider service estimates must be zero or greater.");
            }
            estimateTotal = estimateTotal.add(service.estimatedAmount());
        }
        boolean fundingIsResolved = command.budgetTreatment() != null
            && command.budgetTreatment() != PackageBudgetTreatment.TO_BE_ESTIMATED;
        if (!fundingIsResolved) {
            if (estimateTotal.signum() <= 0 && purposes.isEmpty()) {
                return;
            }
            throw new IllegalArgumentException(
                "Choose a funding source before setting aside the package budget.");
        }
        if (purposes.isEmpty()) {
            throw new IllegalArgumentException(
                "Set a package budget before creating this package.");
        }
        BigDecimal packageBudget = BigDecimal.ZERO;
        for (InitialBudgetPurpose purpose : purposes) {
            if (purpose == null || purpose.amount() == null
                || purpose.amount().compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException(
                    "Package budget amounts must be zero or greater.");
            }
            packageBudget = packageBudget.add(purpose.amount());
        }
        if (packageBudget.compareTo(estimateTotal) < 0) {
            throw new IllegalArgumentException(
                "The package budget must cover the provider service estimates.");
        }
    }

    /** Enforces the minimum package definition before work becomes executable. */
    private void validateReady(DeliveryPackage deliveryPackage) {
        var packageTasks = collaborationService
            .listTasks(tenantContext.getOrganizationId(), deliveryPackage.getEventId(), "COORDINATION")
            .stream()
            .filter(item -> "DELIVERY_PACKAGE_TASK".equals(item.getContextType()))
            .filter(item -> deliveryPackage.getId().equals(item.getParentContextId()))
            .toList();
        LocalDate eventStart = eventPort.findEventById(deliveryPackage.getEventId())
            .map(Event::getStartDate)
            .orElse(null);
        var readiness = PackageSubmissionReadinessEvaluator.evaluate(
            deliveryPackage,
            commercialPort.findActivePackageTeam(deliveryPackage.getId()),
            commercialPort.findActiveAllocationsByPackageId(deliveryPackage.getId()),
            commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId()),
            commercialPort.findDeliverablesByPackageId(deliveryPackage.getId()),
            packageTasks,
            commercialPort.findDecisionsByPackageId(deliveryPackage.getId()),
            eventStart);
        var blocker = readiness.firstBlocker();
        if (blocker != null) {
            throw new IllegalStateException(blocker.detail());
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
        boolean allowed = switch (current) {
            case DRAFT -> target == DeliveryPackageStatus.PLANNED;
            case PLANNED -> target == DeliveryPackageStatus.READY
                || target == DeliveryPackageStatus.DRAFT;
            case READY -> target == DeliveryPackageStatus.DRAFT
                || target == DeliveryPackageStatus.ACTIVE;
            case ACTIVE -> target == DeliveryPackageStatus.DELIVERED;
            case DELIVERED -> target == DeliveryPackageStatus.ACCEPTED;
            case ACCEPTED -> target == DeliveryPackageStatus.CLOSED;
            case CANCELLED -> target == DeliveryPackageStatus.PLANNED;
            case CLOSED -> false;
        };
        if (!allowed) {
            if (current == DeliveryPackageStatus.CANCELLED) {
                throw new IllegalStateException(
                    "Restore a cancelled package to planning before progressing it.");
            }
            throw new IllegalStateException(
                "That package lifecycle change is not allowed from its current stage.");
        }
        if (target == DeliveryPackageStatus.CLOSED
            && current != DeliveryPackageStatus.ACCEPTED) {
            throw new IllegalStateException("Accept the package before closing it.");
        }
    }

    /** Ensures sign-off has no unfinished output, decision, or package blocker. */
    private void ensurePackageCanBeAccepted(DeliveryPackage deliveryPackage) {
        boolean unfinishedService = commercialPort
            .findActiveEngagementsByPackageId(deliveryPackage.getId()).stream()
            .anyMatch(item -> item.getLifecycleStatus() != ServiceEngagementStatus.ACCEPTED
                && item.getLifecycleStatus() != ServiceEngagementStatus.CLOSED
                && item.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED);
        if (unfinishedService) {
            throw new IllegalStateException(
                "Complete or cancel every provider service before accepting the package.");
        }
        boolean incomplete = commercialPort
            .findDeliverablesByPackageId(deliveryPackage.getId()).stream()
            .anyMatch(item -> item.getStatus() != PackageDeliverableStatus.ACCEPTED
                && item.getStatus() != PackageDeliverableStatus.WAIVED);
        if (incomplete) {
            throw new IllegalStateException(
                "Accept or waive every required deliverable before accepting the package.");
        }
        boolean openDecision = commercialPort
            .findDecisionsByPackageId(deliveryPackage.getId()).stream()
            .anyMatch(item -> item.getStatus() == PackageDecisionStatus.OPEN);
        if (openDecision) {
            throw new IllegalStateException(
                "Record or waive every open package decision before accepting the package.");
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

    /** Takes the plan-scoped graph lock before validating or changing a dependency. */
    private CoordinationPlan requireLockedCoordinationPlan(Event event) {
        return commercialPort.lockPlanByEventId(event.getId())
            .orElseThrow(() -> new NoSuchElementException(
                "Coordination plan not found for this event."));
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

    /** Keeps package and service readiness within the pre-event window. */
    private void validateSchedule(
        Event event,
        java.time.LocalDate targetStartDate,
        java.time.LocalDate targetEndDate
    ) {
        LocalDate today = applicationTime.todayForEvent(event);
        boolean hasAnyDate = targetStartDate != null || targetEndDate != null;
        if (hasAnyDate && (targetStartDate == null || targetEndDate == null)) {
            throw new IllegalArgumentException(
                "Set both the preparation start and ready-by dates, or clear both.");
        }
        if (hasAnyDate && event.getStartDate() == null) {
            throw new IllegalArgumentException(
                "Set the event start date before scheduling package readiness.");
        }
        if (targetStartDate != null && targetStartDate.isBefore(today)) {
            throw new IllegalArgumentException("Package preparation window cannot start in the past.");
        }
        if (targetEndDate != null && targetEndDate.isBefore(today)) {
            throw new IllegalArgumentException("Package ready-by date cannot be in the past.");
        }
        if (targetStartDate != null && targetEndDate != null
            && targetEndDate.isBefore(targetStartDate)) {
            throw new IllegalArgumentException("Package end date cannot precede its start date.");
        }
        if (targetEndDate != null && !targetEndDate.isBefore(event.getStartDate())) {
            throw new IllegalArgumentException(
                "The package and its services must be ready before the event starts.");
        }
    }

    /** Rejects a package-window change that would strand dated child records outside it. */
    private void validateChildReadinessDates(
        Event event,
        DeliveryPackage deliveryPackage,
        LocalDate targetStartDate,
        LocalDate targetEndDate
    ) {
        boolean serviceOutsideWindow = commercialPort
            .findActiveEngagementsByPackageId(deliveryPackage.getId()).stream()
            .anyMatch(item -> isOutsidePackageWindow(
                item.getTargetDeliveryDate(), targetStartDate, targetEndDate));
        boolean outputOutsideWindow = commercialPort
            .findDeliverablesByPackageId(deliveryPackage.getId()).stream()
            .anyMatch(item -> isOutsidePackageWindow(
                item.getDueDate(), targetStartDate, targetEndDate));
        boolean taskOutsideWindow = collaborationService.findTasksByParent(
                event.getOrganizationId(), event.getId(), ENTITY_TYPE, deliveryPackage.getId())
            .stream()
            .filter(item -> "DELIVERY_PACKAGE_TASK".equals(item.getContextType()))
            .filter(item -> !"CANCELLED".equals(item.getStatus()))
            .anyMatch(item -> isOutsidePackageWindow(
                item.getDueDate(), targetStartDate, targetEndDate));
        boolean decisionOutsideWindow = commercialPort
            .findDecisionsByPackageId(deliveryPackage.getId()).stream()
            .anyMatch(item -> isOutsidePackageWindow(
                item.getDueDate(), targetStartDate, targetEndDate));
        if (serviceOutsideWindow || outputOutsideWindow || taskOutsideWindow
            || decisionOutsideWindow) {
            throw new IllegalArgumentException(
                "Move every service, task, output, and decision date inside the new package window before saving it.");
        }
        packageDeliveryService.validatePackageRfpDeadlines(
            deliveryPackage, targetStartDate, targetEndDate);
    }

    private boolean isOutsidePackageWindow(
        LocalDate date,
        LocalDate targetStartDate,
        LocalDate targetEndDate
    ) {
        return date != null && (targetStartDate == null || targetEndDate == null
            || date.isBefore(targetStartDate) || date.isAfter(targetEndDate));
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

    /** The package-level decisions that can be corrected after creation. */
    public record UpdatePackageSetupCommand(
        DeliveryStrategy deliveryStrategy,
        PackageBudgetTreatment budgetTreatment
    ) {}

    /** One reviewed budget purpose supplied by a package template. */
    public record InitialBudgetPurpose(String label, BigDecimal amount) {}

    /** One reviewed provider need and its estimate within the package ceiling. */
    public record InitialProviderService(
        String name,
        String brief,
        BigDecimal estimatedAmount,
        String completionCheck,
        java.time.LocalDate targetDeliveryDate,
        PackageScheduleWindow scheduleWindow,
        List<InitialDeliverable> deliverables
    ) {}

    /** One reviewed deliverable supplied by a package template. */
    public record InitialDeliverable(
        String name,
        String description,
        String acceptanceCriteria
    ) {}

    /** One reviewed planning task supplied by a package template. */
    public record InitialTask(String title) {}

    /** Complete reviewed child-record set supplied by a package template. */
    public record TemplateContentsCommand(
        List<InitialBudgetPurpose> budgetPurposes,
        List<InitialProviderService> providerServices,
        List<InitialDeliverable> deliverables,
        List<InitialTask> tasks
    ) {}

    /** Adds one event-team member to a defined package responsibility. */
    public record AddPackageTeamMemberCommand(
        UUID teamMemberId,
        PackageTeamRole role,
        String responsibility
    ) {}

    /** Requests a valid package business-lifecycle transition. */
    public record TransitionPackageCommand(
        DeliveryPackageStatus status,
        String note
    ) {}

    /** Updates only the package preparation window; coverage is derived from services. */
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
        String reason,
        UUID ownerPackageMemberId,
        HandoffInput handoff
    ) {
        public CreateDependencyCommand(UUID predecessorPackageId, UUID successorPackageId,
            DependencyType dependencyType, Integer lagDays, Boolean blocking, Priority criticality,
            String reason, UUID ownerPackageMemberId) {
            this(predecessorPackageId, successorPackageId, dependencyType, lagDays, blocking,
                criticality, reason, ownerPackageMemberId, null);
        }
    }

    public record CreateServiceDependencyCommand(
        UUID predecessorServiceId,
        UUID successorServiceId,
        boolean blocking,
        String reason,
        HandoffInput handoff
    ) {
        public CreateServiceDependencyCommand(UUID predecessorServiceId, UUID successorServiceId,
            boolean blocking, String reason) {
            this(predecessorServiceId, successorServiceId, blocking, reason, null);
        }
    }

    public record HandoffInput(String scope, String prerequisite, String waitingWork) {}

    /** Opens one package decision with a named coordinator and deadline. */
    public record CreateDecisionCommand(
        String title,
        String context,
        UUID ownerPackageMemberId,
        LocalDate dueDate
    ) {}
}
