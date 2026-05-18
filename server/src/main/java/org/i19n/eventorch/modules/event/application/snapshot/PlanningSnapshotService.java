package org.i19n.eventorch.modules.event.application.snapshot;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.i19n.eventorch.shared.config.TenantContext;
import org.springframework.transaction.annotation.Transactional;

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
    private final TenantContext tenantContext;

    @Transactional(readOnly = true)
    public PlanningSnapshotView getSnapshot(UUID eventId) {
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

        if (services.isEmpty()) {
            warnings.add(new PlanningSnapshotView.PlanningWarning(
                PlanningWarningSeverity.CRITICAL,
                "No services have been added to this event plan.",
                null,
                null,
                "Generate or add at least one service before validating the plan."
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

        List<PlanningSnapshotView.ServiceNode> nodes = serviceNodes(services, blockedReasons, priorities);
        List<PlanningSnapshotView.ServiceEdge> edges = serviceEdges(dependencies);
        PlanningSnapshotView.Readiness readiness = readiness(nodes, graphValid);

        log.info(
            "planning_snapshot_generated eventId={} services={} dependencies={} serviceReady={} graphValid={}",
            eventId,
            nodes.size(),
            edges.size(),
            readiness.getServiceReadyPercentage(),
            readiness.isGraphValid()
        );

        return new PlanningSnapshotView(
            new PlanningSnapshotView.EventPlan(
                event.getId(),
                event.getName(),
                event.getEventType(),
                event.getStatus()
            ),
            nodes,
            edges,
            readiness,
            List.copyOf(warnings),
            graphProjection(nodes, edges)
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
        Map<UUID, Integer> priorities
    ) {
        return services.stream()
            .map(service -> {
                List<PlanningSnapshotView.BlockedReason> reasons =
                    List.copyOf(blockedReasons.getOrDefault(service.getId(), List.of()));
                boolean blocked = !reasons.isEmpty();
                return new PlanningSnapshotView.ServiceNode(
                    service.getId(),
                    service.getName(),
                    service.getTiming(),
                    service.getStatus(),
                    true,
                    service.getProviderId() != null,
                    isServiceReady(service, blocked),
                    blocked,
                    priorities.getOrDefault(service.getId(), 0),
                    assignmentStatus(service),
                    confirmationStatus(service),
                    executionStatus(service),
                    reasons,
                    displayFor(service, blocked, reasons)
                );
            })
            .sorted(Comparator.comparingInt(PlanningSnapshotView.ServiceNode::getPriority))
            .toList();
    }

    private boolean isServiceReady(Service service, boolean blocked) {
        return !blocked && service.getStatus() != ServiceStatus.NOT_ASSIGNED;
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

    private PlanningSnapshotView.Display displayFor(
        Service service,
        boolean blocked,
        List<PlanningSnapshotView.BlockedReason> blockedReasons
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

    private List<PlanningSnapshotView.ServiceEdge> serviceEdges(List<ServiceDependency> dependencies) {
        return dependencies.stream()
            .map(dependency -> new PlanningSnapshotView.ServiceEdge(
                dependency.getId(),
                dependency.getUpstreamServiceId(),
                dependency.getDownstreamServiceId(),
                dependency.getDependencyType(),
                dependency.isBlocking(),
                dependency.isCritical(),
                dependency.getLagDays(),
                dependency.getReason()
            ))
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
