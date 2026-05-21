package org.i19n.eventorch.modules.event.application.snapshot;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.application.plan.EventTypeDefinition;
import org.i19n.eventorch.modules.event.application.plan.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.PlanTemplateCatalog;
import org.i19n.eventorch.modules.event.application.plan.ServiceReadinessRequirement;
import org.i19n.eventorch.modules.event.application.plan.ServiceReadinessRequirementType;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDeliverableRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.i19n.eventorch.shared.config.TenantContext;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Slf4j
public class PlanningSnapshotService {

    private final EventRepository eventRepository;
    private final ServiceRepository serviceRepository;
    private final ServiceDependencyRepository dependencyRepository;
    private final ServiceDeliverableRepository deliverableRepository;
    private final TenantContext tenantContext;
    private final EventLifecycleStateMachine eventLifecycleStateMachine;

    @Transactional(readOnly = true)
    public PlanningSnapshotView getSnapshot(UUID eventId) {
        return buildSnapshot(eventId);
    }

    @Transactional
    public PlanningSnapshotView lockPlan(UUID eventId) {
        PlanningSnapshotView snapshot = buildSnapshot(eventId);
        if (!snapshot.getLockReadiness().isLockable()) {
            throw new InvalidTransitionException(
                "Plan is not ready to lock. " + String.join(" ", snapshot.getLockReadiness().getReasons())
            );
        }

        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
                                     .orElseThrow(() -> new EventNotFoundException(eventId));
        event.transitionStatus(EventStatus.COORDINATION, eventLifecycleStateMachine);
        eventRepository.save(event);
        return buildSnapshot(eventId);
    }

    private PlanningSnapshotView buildSnapshot(UUID eventId) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
                                     .orElseThrow(() -> new EventNotFoundException(eventId));
        List<Service> services = serviceRepository.findByEventIdOrderByCreatedAtAsc(eventId);
        List<ServiceDependency> dependencies = dependencyRepository.findByEventId(eventId);

        Map<UUID, Service> serviceById = new LinkedHashMap<>();
        for (Service service : services) {
            serviceById.put(service.getId(), service);
        }

        Map<UUID, List<ServiceDependency>> incoming = incomingDependencies(dependencies);
        boolean graphValid = hasNoCycle(services, dependencies);
        Map<UUID, Integer> priorities = priorityByService(services, dependencies);
        List<PlanningSnapshotView.PlanningWarning> warnings = new ArrayList<>();
        Map<UUID, List<PlanningSnapshotView.BlockedReason>> blockedReasons =
            blockedReasonsByService(serviceById, incoming, warnings);
        Map<UUID, Long> deliverableCounts = deliverableCounts(services);
        EventTypeDefinition definition = definitionFor(event);
        PlanningSnapshotView.BudgetStatus budgetStatus = budgetStatus(event, services);

        if (services.isEmpty()) {
            warnings.add(new PlanningSnapshotView.PlanningWarning(
                PlanningWarningSeverity.CRITICAL,
                "No services have been added to this event plan.",
                null,
                null,
                "Generate or add at least one service before validating the plan."
            ));
        }
        if (!services.isEmpty() && budgetStatus.getPlanningBudget() == null) {
            warnings.add(new PlanningSnapshotView.PlanningWarning(
                PlanningWarningSeverity.CRITICAL,
                "A planning budget is required before locking the plan.",
                null,
                null,
                "Set the planning budget before locking the plan."
            ));
        }
        if (budgetStatus.isOverBudget()) {
            warnings.add(new PlanningSnapshotView.PlanningWarning(
                PlanningWarningSeverity.CRITICAL,
                "Planned service budgets exceed the planning budget by " +
                    formatMoney(budgetStatus.getOverBudgetAmount()) + ".",
                null,
                null,
                "Review budget allocations before locking the plan."
            ));
        }
        if (!graphValid) {
            warnings.add(new PlanningSnapshotView.PlanningWarning(
                PlanningWarningSeverity.CRITICAL,
                "The service dependency graph contains a cycle.",
                null,
                null,
                "Remove one dependency from the cycle so the plan can be ordered."
            ));
        }
        addDependencyReasonWarnings(dependencies, warnings);

        List<PlanningSnapshotView.ServiceNode> nodes =
            serviceNodes(services, blockedReasons, priorities, deliverableCounts, definition);
        List<PlanningSnapshotView.ServiceEdge> edges = serviceEdges(dependencies, serviceById);
        PlanningSnapshotView.Readiness readiness = readiness(nodes, graphValid);
        PlanningSnapshotView.EventTypeExpectations typeExpectations = typeExpectations(definition);
        List<PlanningSnapshotView.PlanningWarning> copiedWarnings = List.copyOf(warnings);
        PlanningSnapshotView.LockReadiness lockReadiness = lockReadiness(event, readiness, copiedWarnings, nodes);

        log.info(
            "planning_snapshot_generated eventId={} services={} dependencies={} serviceReady={} graphValid={} " +
                "lockStatus={}",
            eventId,
            nodes.size(),
            edges.size(),
            readiness.getServiceReadyPercentage(),
            readiness.isGraphValid(),
            lockReadiness.getStatus()
                );

        return new PlanningSnapshotView(
            new PlanningSnapshotView.EventPlan(
                event.getId(),
                event.getName(),
                event.getEventType(),
                event.getStatus(),
                event.getAttendeeCount(),
                event.getPlanningBudget()
            ),
            nodes,
            edges,
            readiness,
            typeExpectations,
            budgetStatus,
            copiedWarnings,
            lockReadiness,
            graphProjection(nodes, edges)
        );
    }

    private EventTypeDefinition definitionFor(Event event) {
        return PlanTemplateCatalog.definitionFor(
            event.getEventType(),
            PlanComplexity.STANDARD
                                                );
    }

    private PlanningSnapshotView.BudgetStatus budgetStatus(Event event, List<Service> services) {
        BigDecimal planningBudget = event.getPlanningBudget();
        BigDecimal totalPlanned = services.stream()
            .map(Service::getBudgetPlanned)
            .filter(value -> value != null)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (planningBudget == null) {
            return new PlanningSnapshotView.BudgetStatus(
                null,
                totalPlanned,
                null,
                BigDecimal.ZERO,
                false
            );
        }

        BigDecimal remainingBudget = planningBudget.subtract(totalPlanned);
        BigDecimal overBudgetAmount = remainingBudget.signum() < 0
            ? remainingBudget.abs()
            : BigDecimal.ZERO;

        return new PlanningSnapshotView.BudgetStatus(
            planningBudget,
            totalPlanned,
            remainingBudget,
            overBudgetAmount,
            overBudgetAmount.signum() > 0
        );
    }

    private String formatMoney(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }

    private PlanningSnapshotView.EventTypeExpectations typeExpectations(EventTypeDefinition definition) {
        return new PlanningSnapshotView.EventTypeExpectations(
            definition.getEventType(),
            definition.getLabel(),
            definition.getSummary(),
            definition.getDefaultAttendeeCount(),
            definition.getDefaultPlanningBudget(),
            definition.requiredServiceCount(),
            definition.defaultDependencyCount(),
            definition.getReadinessExpectations()
        );
    }

    private Map<UUID, List<ServiceDependency>> incomingDependencies(List<ServiceDependency> dependencies) {
        Map<UUID, List<ServiceDependency>> incoming = new HashMap<>();
        for (ServiceDependency dependency : dependencies) {
            incoming.computeIfAbsent(dependency.getDownstreamServiceId(), ignored -> new ArrayList<>())
                    .add(dependency);
        }
        return incoming;
    }

    private Map<UUID, Long> deliverableCounts(List<Service> services) {
        if (services.isEmpty()) {
            return Map.of();
        }
        Set<UUID> serviceIds = new HashSet<>();
        for (Service service : services) {
            serviceIds.add(service.getId());
        }
        Map<UUID, Long> counts = new HashMap<>();
        deliverableRepository.findByServiceIdIn(serviceIds).forEach(deliverable ->
                counts.merge(deliverable.getServiceId(), 1L, Long::sum)
                                                                   );
        return counts;
    }

    private Map<UUID, List<PlanningSnapshotView.BlockedReason>> blockedReasonsByService(
        Map<UUID, Service> serviceById,
        Map<UUID, List<ServiceDependency>> incoming,
        List<PlanningSnapshotView.PlanningWarning> warnings
                                                                                       ) {
        Map<UUID, List<PlanningSnapshotView.BlockedReason>> blockedReasons = new HashMap<>();
        for (Service service : serviceById.values()) {
            if (service.getStatus() == ServiceStatus.BLOCKED) {
                blockedReasons.computeIfAbsent(service.getId(), ignored -> new ArrayList<>())
                              .add(new PlanningSnapshotView.BlockedReason(
                                  null,
                                  null,
                                  null,
                                  service.getName() + " is manually marked as blocked.",
                                  "Review the service status and move it forward when the blocker is resolved."
                              ));
            }
            for (ServiceDependency dependency : incoming.getOrDefault(service.getId(), List.of())) {
                Service upstream = serviceById.get(dependency.getUpstreamServiceId());
                if (dependency.isBlocking() && upstream != null && !satisfiesDependency(upstream)) {
                    String reason = service.getName() + " is blocked until " + upstream.getName() + " is confirmed.";
                    String action = "Confirm " + upstream.getName() + " or remove this blocking dependency.";
                    blockedReasons.computeIfAbsent(service.getId(), ignored -> new ArrayList<>())
                                  .add(new PlanningSnapshotView.BlockedReason(
                                      dependency.getId(),
                                      upstream.getId(),
                                      upstream.getName(),
                                      reason,
                                      action
                                  ));
                    warnings.add(new PlanningSnapshotView.PlanningWarning(
                        dependency.isCritical()
                            ? PlanningWarningSeverity.CRITICAL
                            : PlanningWarningSeverity.WARNING,
                        reason,
                        service.getId(),
                        dependency.getId(),
                        action
                    ));
                }
            }
        }
        return blockedReasons;
    }

    private boolean satisfiesDependency(Service service) {
        return service.getStatus() == ServiceStatus.CONFIRMED
            || service.getStatus() == ServiceStatus.IN_PROGRESS
            || service.getStatus() == ServiceStatus.COMPLETED;
    }

    private List<PlanningSnapshotView.ServiceNode> serviceNodes(
        List<Service> services,
        Map<UUID, List<PlanningSnapshotView.BlockedReason>> blockedReasons,
        Map<UUID, Integer> priorities,
        Map<UUID, Long> deliverableCounts,
        EventTypeDefinition definition
                                                               ) {
        return services.stream()
                       .map(service -> {
                           List<PlanningSnapshotView.BlockedReason> reasons =
                               List.copyOf(blockedReasons.getOrDefault(service.getId(), List.of()));
                           boolean blocked = !reasons.isEmpty();
                           List<PlanningSnapshotView.ServiceRequirementStatus> readinessRequirements =
                               readinessRequirements(
                                   service,
                                   blocked,
                                   deliverableCounts.getOrDefault(service.getId(), 0L),
                                   definition.getServiceReadinessRequirements()
                                                    );
                           List<String> confirmationRequirements = confirmationRequirements(
                               service,
                               readinessRequirements
                                                                                           );
                           boolean canConfirm = service.getStatus() == ServiceStatus.ASSIGNED
                               && preConfirmationRequirementsSatisfied(readinessRequirements);
                           return new PlanningSnapshotView.ServiceNode(
                               service.getId(),
                               service.getName(),
                               service.getTiming(),
                               service.getStatus(),
                               true,
                               service.getProviderId() != null,
                               isServiceReady(readinessRequirements),
                               blocked,
                               priorities.getOrDefault(service.getId(), 0),
                               assignmentStatus(service),
                               confirmationStatus(service),
                               executionStatus(service),
                               canConfirm,
                               confirmationRequirements,
                               readinessRequirements,
                               reasons,
                               displayFor(service, blocked, reasons, confirmationRequirements, canConfirm)
                           );
                       })
                       .sorted(Comparator.comparingInt(PlanningSnapshotView.ServiceNode::getPriority))
                       .toList();
    }

    private boolean isServiceReady(List<PlanningSnapshotView.ServiceRequirementStatus> requirements) {
        return requirements.stream().allMatch(PlanningSnapshotView.ServiceRequirementStatus::isSatisfied);
    }

    private String assignmentStatus(Service service) {
        return service.getProviderId() == null && service.getStatus() == ServiceStatus.NOT_ASSIGNED
            ? "UNASSIGNED"
            : "ASSIGNED";
    }

    private String confirmationStatus(Service service) {
        return satisfiesDependency(service) ? "CONFIRMED" : "NOT_CONFIRMED";
    }

    private String executionStatus(Service service) {
        return switch (service.getStatus()) {
            case IN_PROGRESS -> "IN_PROGRESS";
            case COMPLETED -> "COMPLETED";
            default -> "NOT_STARTED";
        };
    }

    private List<String> confirmationRequirements(
        Service service,
        List<PlanningSnapshotView.ServiceRequirementStatus> readinessRequirements
                                                 ) {
        if (service.getStatus() != ServiceStatus.ASSIGNED) {
            return List.of();
        }
        return readinessRequirements.stream()
                                    .filter(requirement -> requirement.getType() != ServiceReadinessRequirementType.SERVICE_CONFIRMED)
                                    .filter(requirement -> !requirement.isSatisfied())
                                    .map(PlanningSnapshotView.ServiceRequirementStatus::getMessage)
                                    .toList();
    }

    private boolean preConfirmationRequirementsSatisfied(
        List<PlanningSnapshotView.ServiceRequirementStatus> requirements
                                                        ) {
        return requirements.stream()
                           .filter(requirement -> requirement.getType() != ServiceReadinessRequirementType.SERVICE_CONFIRMED)
                           .allMatch(PlanningSnapshotView.ServiceRequirementStatus::isSatisfied);
    }

    private List<PlanningSnapshotView.ServiceRequirementStatus> readinessRequirements(
        Service service,
        boolean blocked,
        long deliverableCount,
        List<ServiceReadinessRequirement> rules
                                                                                     ) {
        return rules.stream()
                    .map(rule -> {
                        boolean satisfied = readinessRequirementSatisfied(rule.getType(), service, blocked,
                            deliverableCount);
                        return new PlanningSnapshotView.ServiceRequirementStatus(
                            rule.getType(),
                            rule.getLabel(),
                            satisfied,
                            satisfied ? null : rule.getMissingMessage(),
                            satisfied ? null : rule.getAction()
                        );
                    })
                    .toList();
    }

    private boolean readinessRequirementSatisfied(
        ServiceReadinessRequirementType type,
        Service service,
        boolean blocked,
        long deliverableCount
                                                 ) {
        return switch (type) {
            case PROVIDER_ASSIGNED -> service.getProviderId() != null
                || service.getStatus() != ServiceStatus.NOT_ASSIGNED;
            case SCHEDULE_SET -> service.getScheduleStart() != null && service.getScheduleEnd() != null;
            case DELIVERABLES_ADDED -> deliverableCount > 0;
            case DEPENDENCIES_SATISFIED -> !blocked;
            case SERVICE_CONFIRMED -> satisfiesDependency(service);
        };
    }

    private PlanningSnapshotView.Display displayFor(
        Service service,
        boolean blocked,
        List<PlanningSnapshotView.BlockedReason> blockedReasons,
        List<String> confirmationRequirements,
        boolean canConfirm
                                                   ) {
        if (service.getStatus() == ServiceStatus.COMPLETED) {
            return new PlanningSnapshotView.Display(
                "Done",
                "success",
                "This service is complete.",
                null
            );
        }
        if (service.getStatus() == ServiceStatus.IN_PROGRESS) {
            return new PlanningSnapshotView.Display(
                "In progress",
                "info",
                "Work has started for this service.",
                null
            );
        }
        if (blocked) {
            PlanningSnapshotView.BlockedReason firstReason = blockedReasons.get(0);
            return new PlanningSnapshotView.Display(
                "Blocked",
                "danger",
                firstReason.getReason(),
                firstReason.getAction()
            );
        }
        if (service.getStatus() == ServiceStatus.ASSIGNED) {
            if (!canConfirm) {
                return new PlanningSnapshotView.Display(
                    "Provider accepted",
                    "warning",
                    "Add schedule and deliverables before confirmation.",
                    confirmationRequirements.isEmpty()
                        ? "Review this service"
                        : confirmationRequirements.get(0)
                );
            }
            return new PlanningSnapshotView.Display(
                "Provider accepted",
                "info",
                "Schedule and deliverables are set. This service is ready for planner confirmation.",
                "Confirm this service"
            );
        }
        if (!satisfiesDependency(service)) {
            return new PlanningSnapshotView.Display(
                "Awaiting confirmation",
                "warning",
                "This service needs confirmation before dependent work can proceed.",
                "Confirm this service"
            );
        }
        if (service.getStatus() == ServiceStatus.NOT_ASSIGNED) {
            return new PlanningSnapshotView.Display(
                "Needs owner",
                "warning",
                "Assign an owner before this service can move forward.",
                "Assign owner"
            );
        }
        return new PlanningSnapshotView.Display(
            "Ready",
            "success",
            "This service can proceed.",
            null
        );
    }

    private List<PlanningSnapshotView.ServiceEdge> serviceEdges(
        List<ServiceDependency> dependencies,
        Map<UUID, Service> serviceById
                                                               ) {
        return dependencies.stream()
                           .map(dependency -> {
                               Service upstream = serviceById.get(dependency.getUpstreamServiceId());
                               boolean sourceSatisfied = upstream != null && satisfiesDependency(upstream);
                               boolean activeBlocking = dependency.isBlocking() && !sourceSatisfied;
                               return new PlanningSnapshotView.ServiceEdge(
                                   dependency.getId(),
                                   dependency.getUpstreamServiceId(),
                                   dependency.getDownstreamServiceId(),
                                   dependency.getDependencyType(),
                                   dependency.isBlocking(),
                                   activeBlocking,
                                   sourceSatisfied,
                                   dependency.isCritical(),
                                   dependency.getLagDays(),
                                   dependency.getReason()
                               );
                           })
                           .toList();
    }

    private void addDependencyReasonWarnings(
        List<ServiceDependency> dependencies,
        List<PlanningSnapshotView.PlanningWarning> warnings
                                            ) {
        for (ServiceDependency dependency : dependencies) {
            if (dependency.getReason() == null || dependency.getReason().isBlank()) {
                warnings.add(new PlanningSnapshotView.PlanningWarning(
                    PlanningWarningSeverity.WARNING,
                    "A service dependency is missing its planning reason.",
                    dependency.getDownstreamServiceId(),
                    dependency.getId(),
                    "Add a planning reason so the dependency is explainable to the planner."
                ));
            }
        }
    }

    private PlanningSnapshotView.Readiness readiness(
        List<PlanningSnapshotView.ServiceNode> nodes,
        boolean graphValid
                                                    ) {
        int total = nodes.size();
        int ready = (int) nodes.stream().filter(PlanningSnapshotView.ServiceNode::isServiceReady).count();
        int blocked = (int) nodes.stream().filter(PlanningSnapshotView.ServiceNode::isBlocked).count();
        int percentage = total == 0 ? 0 : Math.round((ready * 100f) / total);
        return new PlanningSnapshotView.Readiness(percentage, total, ready, blocked, graphValid);
    }

    private PlanningSnapshotView.LockReadiness lockReadiness(
        Event event,
        PlanningSnapshotView.Readiness readiness,
        List<PlanningSnapshotView.PlanningWarning> warnings,
        List<PlanningSnapshotView.ServiceNode> nodes
                                                            ) {
        if (event.isGraphLocked()) {
            return new PlanningSnapshotView.LockReadiness(
                false,
                "LOCKED",
                List.of("This plan is already locked for coordination."),
                List.of()
            );
        }
        if (event.getStatus() == EventStatus.CANCELLED) {
            return new PlanningSnapshotView.LockReadiness(
                false,
                "NOT_READY",
                List.of("Cancelled events cannot be locked."),
                List.of()
            );
        }

        List<String> reasons = new ArrayList<>();
        if (readiness.getTotalServices() == 0) {
            reasons.add("Add at least one service before locking the plan.");
        }
        if (readiness.getServiceReadyPercentage() < 100) {
            int remaining = readiness.getTotalServices() - readiness.getServiceReadyServices();
            reasons.add(remaining + " service" + plural(remaining) + " still need planner action.");
        }
        if (!readiness.isGraphValid()) {
            reasons.add("The service dependency graph must be valid.");
        }
        if (readiness.getBlockedServices() > 0) {
            reasons.add(readiness.getBlockedServices() + " service" + plural(readiness.getBlockedServices())
                + " are blocked.");
        }

        warnings.stream()
                .filter(warning -> warning.getSeverity() == PlanningWarningSeverity.CRITICAL)
                .map(PlanningSnapshotView.PlanningWarning::getMessage)
                .filter(message -> reasons.stream().noneMatch(message::equals))
                .forEach(reasons::add);

        boolean lockable = reasons.isEmpty();
        String status = lockable ? "READY_TO_LOCK" : "NOT_READY";
        return new PlanningSnapshotView.LockReadiness(
            lockable,
            status,
            List.copyOf(reasons),
            lockable ? List.of() : lockActions(nodes, warnings)
        );
    }

    private List<PlanningSnapshotView.PlanningAction> lockActions(
        List<PlanningSnapshotView.ServiceNode> nodes,
        List<PlanningSnapshotView.PlanningWarning> warnings
                                                                 ) {
        List<PlanningSnapshotView.PlanningAction> actions = new ArrayList<>();
        nodes.stream()
             .filter(node -> !node.isServiceReady())
             .limit(5)
             .forEach(node -> actions.add(new PlanningSnapshotView.PlanningAction(
                 "REVIEW_SERVICE",
                 node.getDisplay().getAction() != null
                     ? node.getDisplay().getAction()
                     : "Review " + node.getLabel(),
                 node.getId(),
                 null,
                 actions.isEmpty()
             )));
        warnings.stream()
                .filter(warning -> warning.getAction() != null && !warning.getAction().isBlank())
                .limit(Math.max(0, 5 - actions.size()))
                .forEach(warning -> actions.add(new PlanningSnapshotView.PlanningAction(
                    warningActionType(warning),
                    warning.getAction(),
                    warning.getServiceId(),
                    warning.getDependencyId(),
                    actions.isEmpty()
                )));
        return List.copyOf(actions);
    }

    private String warningActionType(PlanningSnapshotView.PlanningWarning warning) {
        String action = warning.getAction() == null ? "" : warning.getAction().toLowerCase();
        String message = warning.getMessage() == null ? "" : warning.getMessage().toLowerCase();
        if (action.contains("budget") || message.contains("budget")) {
            return "REVIEW_BUDGET";
        }
        return "RESOLVE_WARNING";
    }

    private String plural(int count) {
        return count == 1 ? "" : "s";
    }

    private PlanningSnapshotView.GraphProjection graphProjection(
        List<PlanningSnapshotView.ServiceNode> nodes,
        List<PlanningSnapshotView.ServiceEdge> edges
                                                                ) {
        List<PlanningSnapshotView.GraphNode> graphNodes = nodes.stream()
                                                               .map(node -> new PlanningSnapshotView.GraphNode(
                                                                   node.getId(),
                                                                   node.getLabel(),
                                                                   node.getStatus(),
                                                                   node.isServiceReady(),
                                                                   node.isBlocked(),
                                                                   node.getPriority(),
                                                                   node.getAssignmentStatus(),
                                                                   node.getConfirmationStatus(),
                                                                   node.getExecutionStatus(),
                                                                   node.isCanConfirm(),
                                                                   node.getConfirmationRequirements(),
                                                                   node.getReadinessRequirements(),
                                                                   serviceBadges(node),
                                                                   node.getDisplay()
                                                               ))
                                                               .toList();
        List<PlanningSnapshotView.GraphEdge> graphEdges = edges.stream()
                                                               .map(edge -> new PlanningSnapshotView.GraphEdge(
                                                                   edge.getId(),
                                                                   edge.getSourceServiceId(),
                                                                   edge.getTargetServiceId(),
                                                                   edge.getDependencyType(),
                                                                   edge.isBlocking(),
                                                                   edge.isActiveBlocking(),
                                                                   edge.isSourceSatisfied(),
                                                                   edge.isCritical()
                                                                       ? edge.getDependencyType() + " · critical"
                                                                       : edge.getDependencyType().name(),
                                                                   edge.getReason(),
                                                                   edge.isCritical()
                                                               ))
                                                               .toList();
        return new PlanningSnapshotView.GraphProjection(graphNodes, graphEdges);
    }

    private List<String> serviceBadges(PlanningSnapshotView.ServiceNode node) {
        return List.of(node.getDisplay().getLabel());
    }

    private boolean hasNoCycle(
        List<Service> services,
        List<ServiceDependency> dependencies
                              ) {
        Map<UUID, List<UUID>> adjacency = adjacency(dependencies);
        Set<UUID> visiting = new HashSet<>();
        Set<UUID> visited = new HashSet<>();
        for (Service service : services) {
            if (hasCycle(service.getId(), adjacency, visiting, visited)) {
                return false;
            }
        }
        return true;
    }

    private boolean hasCycle(
        UUID serviceId,
        Map<UUID, List<UUID>> adjacency,
        Set<UUID> visiting,
        Set<UUID> visited
                            ) {
        if (visited.contains(serviceId)) {
            return false;
        }
        if (!visiting.add(serviceId)) {
            return true;
        }
        for (UUID next : adjacency.getOrDefault(serviceId, List.of())) {
            if (hasCycle(next, adjacency, visiting, visited)) {
                return true;
            }
        }
        visiting.remove(serviceId);
        visited.add(serviceId);
        return false;
    }

    private Map<UUID, Integer> priorityByService(
        List<Service> services,
        List<ServiceDependency> dependencies
                                                ) {
        Map<UUID, List<UUID>> adjacency = adjacency(dependencies);
        Map<UUID, Integer> incomingCounts = new HashMap<>();
        for (Service service : services) {
            incomingCounts.put(service.getId(), 0);
        }
        for (ServiceDependency dependency : dependencies) {
            if (incomingCounts.containsKey(dependency.getDownstreamServiceId())) {
                incomingCounts.compute(dependency.getDownstreamServiceId(), (ignored, count) -> count + 1);
            }
        }

        Queue<UUID> queue = new ArrayDeque<>();
        for (Map.Entry<UUID, Integer> entry : incomingCounts.entrySet()) {
            if (entry.getValue() == 0) {
                queue.add(entry.getKey());
            }
        }

        Map<UUID, Integer> priorities = new HashMap<>();
        int priority = 1;
        while (!queue.isEmpty()) {
            UUID current = queue.remove();
            priorities.put(current, priority++);
            for (UUID next : adjacency.getOrDefault(current, List.of())) {
                if (!incomingCounts.containsKey(next)) {
                    continue;
                }
                int remaining = incomingCounts.compute(next, (ignored, count) -> count - 1);
                if (remaining == 0) {
                    queue.add(next);
                }
            }
        }
        for (Service service : services) {
            priorities.putIfAbsent(service.getId(), priority++);
        }
        return priorities;
    }

    private Map<UUID, List<UUID>> adjacency(List<ServiceDependency> dependencies) {
        Map<UUID, List<UUID>> adjacency = new HashMap<>();
        for (ServiceDependency dependency : dependencies) {
            adjacency.computeIfAbsent(dependency.getUpstreamServiceId(), ignored -> new ArrayList<>())
                     .add(dependency.getDownstreamServiceId());
        }
        return adjacency;
    }
}
