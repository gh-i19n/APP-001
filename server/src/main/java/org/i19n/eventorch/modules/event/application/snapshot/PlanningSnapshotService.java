package org.i19n.eventorch.modules.event.application.snapshot;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.application.plan.PlanningBriefFormBuilder;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanReadinessRuleType;
import org.i19n.eventorch.modules.event.application.plan.model.EventTypeDefinition;
import org.i19n.eventorch.modules.event.application.plan.model.PlanReadinessRule;
import org.i19n.eventorch.modules.event.application.snapshot.enums.PlanningWarningSeverity;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.event.PlanApprovedEvent;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;
import org.i19n.eventorch.modules.event.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.LockPlanRequest;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Slf4j
public class PlanningSnapshotService {

    private static final Map<PlanReadinessRuleType, PlanReadinessRule> PLAN_READINESS_RULES = planReadinessRules();

    private final EventRepository eventRepository;
    private final ServiceRepository serviceRepository;
    private final ServiceDependencyRepository dependencyRepository;
    private final TenantContext tenantContext;
    private final EventLifecycleStateMachine eventLifecycleStateMachine;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public PlanningSnapshotView getSnapshot(UUID eventId) {
        return buildSnapshot(eventId);
    }

    @Transactional
    public PlanningSnapshotView lockPlan(UUID eventId, LockPlanRequest request) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
                                     .orElseThrow(() -> new EventNotFoundException(eventId));

        if (Boolean.TRUE.equals(request.approval())) {
            event.setPlannerApprovedAt(java.time.Instant.now());
        }
        if (Boolean.TRUE.equals(request.acknowledgeBudgetOverride())) {
            event.setPlanningBudgetOverrideAcknowledged(true);
        }
        event = eventRepository.save(event);

        PlanningSnapshotView snapshot = buildSnapshot(eventId);
        if (!snapshot.getLockReadiness().isLockable()) {
            String reasonText = snapshot.getLockReadiness().getReasons().stream()
                .map(PlanningSnapshotView.LockReadinessReason::getMessage)
                .collect(Collectors.joining(" "));
            throw new InvalidTransitionException("Plan is not ready to lock. " + reasonText);
        }

        event.transitionStatus(EventStatus.COORDINATION, eventLifecycleStateMachine);
        eventRepository.save(event);

        eventPublisher.publishEvent(new PlanApprovedEvent(
            eventId,
            event.getEventType(),
            event.getPlannerApprovedAt()
        ));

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
        Set<UUID> blockedServiceIds = blockedServiceIds(serviceById, incoming);
        EventTypeDefinition definition = definitionFor(event);
        PlanningSnapshotView.BudgetStatus budgetStatus = budgetStatus(event, services);

        List<PlanningSnapshotView.PlanningWarning> warnings = new ArrayList<>();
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
            serviceNodes(services, blockedServiceIds, priorities);
        List<PlanningSnapshotView.ServiceEdge> edges = serviceEdges(dependencies, serviceById);
        PlanningSnapshotView.Readiness readiness = readiness(nodes, graphValid);
        PlanningSnapshotView.EventTypeExpectations typeExpectations = typeExpectations(definition);
        List<PlanningSnapshotView.PlanningWarning> copiedWarnings = List.copyOf(warnings);
        PlanningSnapshotView.LockReadiness lockReadiness = evaluateLockReadiness(
            event, services, dependencies, graphValid, budgetStatus
        );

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
            PlanningBriefFormBuilder.fromEvent(event, services),
            copiedWarnings,
            lockReadiness,
            graphProjection(nodes, edges)
        );
    }

    private EventTypeDefinition definitionFor(Event event) {
        return new EventTypeDefinition(
            event.getEventType(),
            event.getEventType().name(),
            "Corporate event planning snapshot",
            event.getAttendeeCount(),
            event.getPlanningBudget(),
            List.of(
                "Confirm venue readiness before dependent services begin.",
                "Assign providers or service owners before confirming planner readiness.",
                "Add schedules and deliverables before locking coordination."
            )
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
            0,
            0,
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

    private Set<UUID> blockedServiceIds(
        Map<UUID, Service> serviceById,
        Map<UUID, List<ServiceDependency>> incoming
    ) {
        Set<UUID> blocked = new HashSet<>();
        for (Service service : serviceById.values()) {
            for (ServiceDependency dependency : incoming.getOrDefault(service.getId(), List.of())) {
                Service upstream = serviceById.get(dependency.getUpstreamServiceId());
                if (dependency.isBlocking() && upstream != null && !satisfiesDependency(upstream)) {
                    blocked.add(service.getId());
                    break;
                }
            }
        }
        return blocked;
    }

    private boolean satisfiesDependency(Service service) {
        return service.getStatus() == ServiceStatus.CONFIRMED
            || service.getStatus() == ServiceStatus.IN_PROGRESS
            || service.getStatus() == ServiceStatus.COMPLETED;
    }

    private List<PlanningSnapshotView.ServiceNode> serviceNodes(
        List<Service> services,
        Set<UUID> blockedServiceIds,
        Map<UUID, Integer> priorities
    ) {
        return services.stream()
            .map(service -> {
                boolean blocked = blockedServiceIds.contains(service.getId());
                return new PlanningSnapshotView.ServiceNode(
                    service.getId(),
                    service.getName(),
                    service.getTiming(),
                    service.getStatus(),
                    true,
                    service.getProviderId() != null,
                    !blocked,
                    blocked,
                    priorities.getOrDefault(service.getId(), 0),
                    displayFor(blocked)
                );
            })
            .sorted(Comparator.comparingInt(PlanningSnapshotView.ServiceNode::getPriority))
            .toList();
    }

    private PlanningSnapshotView.Display displayFor(boolean blocked) {
        if (blocked) {
            return new PlanningSnapshotView.Display(
                "Blocked",
                "danger",
                "This service is blocked by an upstream dependency.",
                "Resolve the blocking dependency."
            );
        }
        return new PlanningSnapshotView.Display(
            "Ready in plan",
            "info",
            "This service is ready in the plan.",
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
                    PlanningWarningSeverity.CRITICAL,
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

    private PlanningSnapshotView.LockReadiness evaluateLockReadiness(
        Event event,
        List<Service> services,
        List<ServiceDependency> dependencies,
        boolean graphValid,
        PlanningSnapshotView.BudgetStatus budgetStatus
    ) {
        if (event.isGraphLocked()) {
            return new PlanningSnapshotView.LockReadiness(
                false,
                "LOCKED",
                List.of(new PlanningSnapshotView.LockReadinessReason(
                    null,
                    "This plan is already locked for coordination."
                )),
                List.of()
            );
        }
        if (event.getStatus() == EventStatus.CANCELLED) {
            return new PlanningSnapshotView.LockReadiness(
                false,
                "NOT_READY",
                List.of(new PlanningSnapshotView.LockReadinessReason(
                    null,
                    "Cancelled events cannot be locked."
                )),
                List.of()
            );
        }

        List<PlanningSnapshotView.LockReadinessReason> reasons = new ArrayList<>();
        for (PlanReadinessRuleType type : PlanReadinessRuleType.values()) {
            if (!ruleSatisfied(type, event, services, dependencies, graphValid, budgetStatus)) {
                PlanReadinessRule rule = PLAN_READINESS_RULES.get(type);
                reasons.add(new PlanningSnapshotView.LockReadinessReason(type, rule.getMissingMessage()));
            }
        }

        boolean lockable = reasons.isEmpty();
        String status = lockable ? "READY_TO_LOCK" : "NOT_READY";
        return new PlanningSnapshotView.LockReadiness(
            lockable,
            status,
            List.copyOf(reasons),
            lockable ? List.of() : lockActions(reasons)
        );
    }

    private boolean ruleSatisfied(
        PlanReadinessRuleType type,
        Event event,
        List<Service> services,
        List<ServiceDependency> dependencies,
        boolean graphValid,
        PlanningSnapshotView.BudgetStatus budgetStatus
    ) {
        return switch (type) {
            case EVENT_BRIEF_COMPLETE -> isEventBriefComplete(event);
            case AT_LEAST_ONE_PLANNED_SERVICE -> !services.isEmpty();
            case DEPENDENCY_GRAPH_VALID -> graphValid
                && dependencies.stream().allMatch(d -> d.getReason() != null && !d.getReason().isBlank());
            case BUDGET_WITHIN_PLAN -> budgetStatus.getPlanningBudget() != null
                && (!budgetStatus.isOverBudget() || event.isPlanningBudgetOverrideAcknowledged());
            case PLANNER_APPROVED -> event.getPlannerApprovedAt() != null;
        };
    }

    private boolean isEventBriefComplete(Event event) {
        return event.getEventType() != null
            && event.getStartDate() != null
            && event.getVenueName() != null
            && !event.getVenueName().isBlank()
            && event.getAttendeeCount() != null
            && event.getPlanningBudget() != null;
    }

    private List<PlanningSnapshotView.PlanningAction> lockActions(
        List<PlanningSnapshotView.LockReadinessReason> reasons
    ) {
        List<PlanningSnapshotView.PlanningAction> actions = new ArrayList<>();
        boolean first = true;
        for (PlanningSnapshotView.LockReadinessReason reason : reasons) {
            PlanReadinessRule rule = PLAN_READINESS_RULES.get(reason.getRuleType());
            if (rule == null) {
                continue;
            }
            actions.add(new PlanningSnapshotView.PlanningAction(
                reason.getRuleType().name(),
                rule.getAction(),
                null,
                null,
                first
            ));
            first = false;
        }
        return List.copyOf(actions);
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
                List.of(node.getDisplay().getLabel()),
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

    private static Map<PlanReadinessRuleType, PlanReadinessRule> planReadinessRules() {
        Map<PlanReadinessRuleType, PlanReadinessRule> rules = new EnumMap<>(PlanReadinessRuleType.class);
        rules.put(PlanReadinessRuleType.EVENT_BRIEF_COMPLETE, new PlanReadinessRule(
            PlanReadinessRuleType.EVENT_BRIEF_COMPLETE,
            "Event brief complete",
            "Complete the event brief: type, date, venue, attendees, and planning budget.",
            "Open the event brief"
        ));
        rules.put(PlanReadinessRuleType.AT_LEAST_ONE_PLANNED_SERVICE, new PlanReadinessRule(
            PlanReadinessRuleType.AT_LEAST_ONE_PLANNED_SERVICE,
            "At least one planned service",
            "Add at least one planned service before locking the plan.",
            "Generate or add a service"
        ));
        rules.put(PlanReadinessRuleType.DEPENDENCY_GRAPH_VALID, new PlanReadinessRule(
            PlanReadinessRuleType.DEPENDENCY_GRAPH_VALID,
            "Dependency graph valid",
            "Resolve graph issues: the graph must be acyclic and every dependency must have a planning reason.",
            "Open the graph view"
        ));
        rules.put(PlanReadinessRuleType.BUDGET_WITHIN_PLAN, new PlanReadinessRule(
            PlanReadinessRuleType.BUDGET_WITHIN_PLAN,
            "Budget within plan",
            "Set a planning budget and keep estimated service spend at or under it.",
            "Review the budget"
        ));
        rules.put(PlanReadinessRuleType.PLANNER_APPROVED, new PlanReadinessRule(
            PlanReadinessRuleType.PLANNER_APPROVED,
            "Planner approved",
            "Approve the plan to lock.",
            "Approve and lock"
        ));
        return Map.copyOf(rules);
    }
}
