package org.i19n.eventorch.modules.event.application.snapshot;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.util.List;
import java.util.UUID;

@Getter
@RequiredArgsConstructor
public class PlanningSnapshotView {

    private final EventPlan eventPlan;
    private final List<ServiceNode> services;
    private final List<ServiceEdge> dependencies;
    private final Readiness readiness;
    private final List<PlanningWarning> warnings;
    private final GraphProjection graph;

    @Getter
    @RequiredArgsConstructor
    public static class EventPlan {
        private final UUID id;
        private final String name;
        private final EventType eventType;
        private final EventStatus status;
    }

    @Getter
    @RequiredArgsConstructor
    public static class ServiceNode {
        private final UUID id;
        private final String label;
        private final ServiceTiming timing;
        private final ServiceStatus status;
        private final boolean vendorRequired;
        private final boolean vendorAssigned;
        private final boolean vendorReady;
        private final boolean blocked;
        private final int priority;
    }

    @Getter
    @RequiredArgsConstructor
    public static class ServiceEdge {
        private final UUID id;
        private final UUID sourceServiceId;
        private final UUID targetServiceId;
        private final DependencyType dependencyType;
        private final boolean blocking;
        private final boolean critical;
        private final int lagDays;
        private final String reason;
    }

    @Getter
    @RequiredArgsConstructor
    public static class Readiness {
        private final int vendorReadyPercentage;
        private final int totalServices;
        private final int vendorReadyServices;
        private final int blockedServices;
        private final boolean graphValid;
    }

    @Getter
    @RequiredArgsConstructor
    public static class PlanningWarning {
        private final PlanningWarningSeverity severity;
        private final String message;
        private final UUID serviceId;
        private final UUID dependencyId;
    }

    @Getter
    @RequiredArgsConstructor
    public static class GraphProjection {
        private final List<GraphNode> nodes;
        private final List<GraphEdge> edges;
    }

    @Getter
    @RequiredArgsConstructor
    public static class GraphNode {
        private final UUID id;
        private final String label;
        private final ServiceStatus status;
        private final boolean vendorReady;
        private final boolean blocked;
        private final int priority;
    }

    @Getter
    @RequiredArgsConstructor
    public static class GraphEdge {
        private final UUID id;
        private final UUID source;
        private final UUID target;
        private final DependencyType type;
        private final String reason;
        private final boolean critical;
    }
}
