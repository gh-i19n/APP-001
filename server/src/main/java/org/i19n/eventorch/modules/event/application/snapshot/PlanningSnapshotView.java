package org.i19n.eventorch.modules.event.application.snapshot;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.ServiceReadinessRequirementType;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Getter
@RequiredArgsConstructor
public class PlanningSnapshotView {

    private final EventPlan eventPlan;
    private final List<ServiceNode> services;
    private final List<ServiceEdge> dependencies;
    private final Readiness readiness;
    private final EventTypeExpectations typeExpectations;
    private final BudgetStatus budgetStatus;
    private final List<PlanningWarning> warnings;
    private final LockReadiness lockReadiness;
    private final GraphProjection graph;

    @Getter
    @RequiredArgsConstructor
    public static class EventPlan {
        private final UUID id;
        private final String name;
        private final EventType eventType;
        private final EventStatus status;
        private final Integer attendeeCount;
        private final BigDecimal planningBudget;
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
        private final boolean serviceReady;
        private final boolean blocked;
        private final int priority;
        private final String assignmentStatus;
        private final String confirmationStatus;
        private final String executionStatus;
        private final boolean canConfirm;
        private final List<String> confirmationRequirements;
        private final List<ServiceRequirementStatus> readinessRequirements;
        private final List<BlockedReason> blockedReasons;
        private final Display display;
    }

    @Getter
    @RequiredArgsConstructor
    public static class ServiceEdge {
        private final UUID id;
        private final UUID sourceServiceId;
        private final UUID targetServiceId;
        private final DependencyType dependencyType;
        private final boolean blocking;
        private final boolean activeBlocking;
        private final boolean sourceSatisfied;
        private final boolean critical;
        private final int lagDays;
        private final String reason;
    }

    @Getter
    @RequiredArgsConstructor
    public static class Readiness {
        private final int serviceReadyPercentage;
        private final int totalServices;
        private final int serviceReadyServices;
        private final int blockedServices;
        private final boolean graphValid;
    }

    @Getter
    @RequiredArgsConstructor
    public static class EventTypeExpectations {
        private final EventType eventType;
        private final String label;
        private final String summary;
        private final Integer defaultAttendeeCount;
        private final BigDecimal defaultPlanningBudget;
        private final int requiredServiceCount;
        private final int defaultDependencyCount;
        private final List<String> readinessExpectations;
    }

    @Getter
    @RequiredArgsConstructor
    public static class BudgetStatus {
        private final BigDecimal planningBudget;
        private final BigDecimal totalPlanned;
        private final BigDecimal remainingBudget;
        private final BigDecimal overBudgetAmount;
        private final boolean overBudget;
    }

    @Getter
    @RequiredArgsConstructor
    public static class ServiceRequirementStatus {
        private final ServiceReadinessRequirementType type;
        private final String label;
        private final boolean satisfied;
        private final String message;
        private final String action;
    }

    @Getter
    @RequiredArgsConstructor
    public static class PlanningWarning {
        private final PlanningWarningSeverity severity;
        private final String message;
        private final UUID serviceId;
        private final UUID dependencyId;
        private final String action;
    }

    @Getter
    @RequiredArgsConstructor
    public static class LockReadiness {
        private final boolean lockable;
        private final String status;
        private final List<String> reasons;
        private final List<PlanningAction> requiredActions;
    }

    @Getter
    @RequiredArgsConstructor
    public static class PlanningAction {
        private final String type;
        private final String label;
        private final UUID serviceId;
        private final UUID dependencyId;
        private final boolean primary;
    }

    @Getter
    @RequiredArgsConstructor
    public static class BlockedReason {
        private final UUID dependencyId;
        private final UUID sourceServiceId;
        private final String sourceServiceName;
        private final String reason;
        private final String action;
    }

    @Getter
    @RequiredArgsConstructor
    public static class Display {
        private final String label;
        private final String tone;
        private final String summary;
        private final String action;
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
        private final boolean serviceReady;
        private final boolean blocked;
        private final int priority;
        private final String assignmentStatus;
        private final String confirmationStatus;
        private final String executionStatus;
        private final boolean canConfirm;
        private final List<String> confirmationRequirements;
        private final List<ServiceRequirementStatus> readinessRequirements;
        private final List<String> badges;
        private final Display display;
    }

    @Getter
    @RequiredArgsConstructor
    public static class GraphEdge {
        private final UUID id;
        private final UUID source;
        private final UUID target;
        private final DependencyType type;
        private final boolean blocking;
        private final boolean activeBlocking;
        private final boolean sourceSatisfied;
        private final String label;
        private final String reason;
        private final boolean critical;
    }
}
