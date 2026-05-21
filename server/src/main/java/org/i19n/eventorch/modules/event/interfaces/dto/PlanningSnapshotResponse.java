package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.snapshot.PlanningSnapshotView;
import org.i19n.eventorch.modules.event.application.snapshot.PlanningWarningSeverity;
import org.i19n.eventorch.modules.event.application.plan.ServiceReadinessRequirementType;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record PlanningSnapshotResponse(
    EventPlan eventPlan,
    List<ServiceNode> services,
    List<ServiceEdge> dependencies,
    Readiness readiness,
    EventTypeExpectations typeExpectations,
    BudgetStatus budgetStatus,
    List<PlanningWarning> warnings,
    LockReadiness lockReadiness,
    GraphProjection graph
) {
    public static PlanningSnapshotResponse from(PlanningSnapshotView snapshot) {
        return new PlanningSnapshotResponse(
            new EventPlan(
                snapshot.getEventPlan().getId(),
                snapshot.getEventPlan().getName(),
                snapshot.getEventPlan().getEventType(),
                snapshot.getEventPlan().getStatus(),
                snapshot.getEventPlan().getAttendeeCount(),
                snapshot.getEventPlan().getPlanningBudget()
            ),
            snapshot.getServices().stream().map(ServiceNode::from).toList(),
            snapshot.getDependencies().stream().map(ServiceEdge::from).toList(),
            Readiness.from(snapshot.getReadiness()),
            EventTypeExpectations.from(snapshot.getTypeExpectations()),
            BudgetStatus.from(snapshot.getBudgetStatus()),
            snapshot.getWarnings().stream().map(PlanningWarning::from).toList(),
            LockReadiness.from(snapshot.getLockReadiness()),
            GraphProjection.from(snapshot.getGraph())
        );
    }

    public record EventPlan(
        UUID id,
        String name,
        EventType eventType,
        EventStatus status,
        Integer attendeeCount,
        BigDecimal planningBudget
    ) {}

    public record ServiceNode(
        UUID id,
        String label,
        ServiceTiming timing,
        ServiceStatus status,
        boolean vendorRequired,
        boolean vendorAssigned,
        boolean serviceReady,
        boolean blocked,
        int priority,
        String assignmentStatus,
        String confirmationStatus,
        String executionStatus,
        boolean canConfirm,
        List<String> confirmationRequirements,
        List<ServiceRequirementStatus> readinessRequirements,
        List<BlockedReason> blockedReasons,
        Display display
    ) {
        private static ServiceNode from(PlanningSnapshotView.ServiceNode node) {
            return new ServiceNode(
                node.getId(),
                node.getLabel(),
                node.getTiming(),
                node.getStatus(),
                node.isVendorRequired(),
                node.isVendorAssigned(),
                node.isServiceReady(),
                node.isBlocked(),
                node.getPriority(),
                node.getAssignmentStatus(),
                node.getConfirmationStatus(),
                node.getExecutionStatus(),
                node.isCanConfirm(),
                node.getConfirmationRequirements(),
                node.getReadinessRequirements().stream().map(ServiceRequirementStatus::from).toList(),
                node.getBlockedReasons().stream().map(BlockedReason::from).toList(),
                Display.from(node.getDisplay())
            );
        }
    }

    public record ServiceRequirementStatus(
        ServiceReadinessRequirementType type,
        String label,
        boolean satisfied,
        String message,
        String action
    ) {
        private static ServiceRequirementStatus from(
            PlanningSnapshotView.ServiceRequirementStatus requirement
        ) {
            return new ServiceRequirementStatus(
                requirement.getType(),
                requirement.getLabel(),
                requirement.isSatisfied(),
                requirement.getMessage(),
                requirement.getAction()
            );
        }
    }

    public record ServiceEdge(
        UUID id,
        UUID sourceServiceId,
        UUID targetServiceId,
        DependencyType dependencyType,
        boolean blocking,
        boolean activeBlocking,
        boolean sourceSatisfied,
        boolean critical,
        int lagDays,
        String reason
    ) {
        private static ServiceEdge from(PlanningSnapshotView.ServiceEdge edge) {
            return new ServiceEdge(
                edge.getId(),
                edge.getSourceServiceId(),
                edge.getTargetServiceId(),
                edge.getDependencyType(),
                edge.isBlocking(),
                edge.isActiveBlocking(),
                edge.isSourceSatisfied(),
                edge.isCritical(),
                edge.getLagDays(),
                edge.getReason()
            );
        }
    }

    public record Readiness(
        int serviceReadyPercentage,
        int totalServices,
        int serviceReadyServices,
        int blockedServices,
        boolean graphValid
    ) {
        private static Readiness from(PlanningSnapshotView.Readiness readiness) {
            return new Readiness(
                readiness.getServiceReadyPercentage(),
                readiness.getTotalServices(),
                readiness.getServiceReadyServices(),
                readiness.getBlockedServices(),
                readiness.isGraphValid()
            );
        }
    }

    public record EventTypeExpectations(
        EventType eventType,
        String label,
        String summary,
        Integer defaultAttendeeCount,
        BigDecimal defaultPlanningBudget,
        int requiredServiceCount,
        int defaultDependencyCount,
        List<String> readinessExpectations
    ) {
        private static EventTypeExpectations from(
            PlanningSnapshotView.EventTypeExpectations expectations
        ) {
            return new EventTypeExpectations(
                expectations.getEventType(),
                expectations.getLabel(),
                expectations.getSummary(),
                expectations.getDefaultAttendeeCount(),
                expectations.getDefaultPlanningBudget(),
                expectations.getRequiredServiceCount(),
                expectations.getDefaultDependencyCount(),
                expectations.getReadinessExpectations()
            );
        }
    }

    public record BudgetStatus(
        BigDecimal planningBudget,
        BigDecimal totalPlanned,
        BigDecimal remainingBudget,
        BigDecimal overBudgetAmount,
        boolean overBudget
    ) {
        private static BudgetStatus from(PlanningSnapshotView.BudgetStatus budgetStatus) {
            return new BudgetStatus(
                budgetStatus.getPlanningBudget(),
                budgetStatus.getTotalPlanned(),
                budgetStatus.getRemainingBudget(),
                budgetStatus.getOverBudgetAmount(),
                budgetStatus.isOverBudget()
            );
        }
    }

    public record PlanningWarning(
        PlanningWarningSeverity severity,
        String message,
        UUID serviceId,
        UUID dependencyId,
        String action
    ) {
        private static PlanningWarning from(PlanningSnapshotView.PlanningWarning warning) {
            return new PlanningWarning(
                warning.getSeverity(),
                warning.getMessage(),
                warning.getServiceId(),
                warning.getDependencyId(),
                warning.getAction()
            );
        }
    }

    public record LockReadiness(
        boolean lockable,
        String status,
        List<String> reasons,
        List<PlanningAction> requiredActions
    ) {
        private static LockReadiness from(PlanningSnapshotView.LockReadiness lockReadiness) {
            return new LockReadiness(
                lockReadiness.isLockable(),
                lockReadiness.getStatus(),
                lockReadiness.getReasons(),
                lockReadiness.getRequiredActions().stream().map(PlanningAction::from).toList()
            );
        }
    }

    public record PlanningAction(
        String type,
        String label,
        UUID serviceId,
        UUID dependencyId,
        boolean primary
    ) {
        private static PlanningAction from(PlanningSnapshotView.PlanningAction action) {
            return new PlanningAction(
                action.getType(),
                action.getLabel(),
                action.getServiceId(),
                action.getDependencyId(),
                action.isPrimary()
            );
        }
    }

    public record BlockedReason(
        UUID dependencyId,
        UUID sourceServiceId,
        String sourceServiceName,
        String reason,
        String action
    ) {
        private static BlockedReason from(PlanningSnapshotView.BlockedReason reason) {
            return new BlockedReason(
                reason.getDependencyId(),
                reason.getSourceServiceId(),
                reason.getSourceServiceName(),
                reason.getReason(),
                reason.getAction()
            );
        }
    }

    public record Display(
        String label,
        String tone,
        String summary,
        String action
    ) {
        private static Display from(PlanningSnapshotView.Display display) {
            return new Display(
                display.getLabel(),
                display.getTone(),
                display.getSummary(),
                display.getAction()
            );
        }
    }

    public record GraphProjection(
        List<GraphNode> nodes,
        List<GraphEdge> edges
    ) {
        private static GraphProjection from(PlanningSnapshotView.GraphProjection graph) {
            return new GraphProjection(
                graph.getNodes().stream().map(GraphNode::from).toList(),
                graph.getEdges().stream().map(GraphEdge::from).toList()
            );
        }
    }

    public record GraphNode(
        UUID id,
        String label,
        ServiceStatus status,
        boolean serviceReady,
        boolean blocked,
        int priority,
        String assignmentStatus,
        String confirmationStatus,
        String executionStatus,
        boolean canConfirm,
        List<String> confirmationRequirements,
        List<ServiceRequirementStatus> readinessRequirements,
        List<String> badges,
        Display display
    ) {
        private static GraphNode from(PlanningSnapshotView.GraphNode node) {
            return new GraphNode(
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
                node.getReadinessRequirements().stream().map(ServiceRequirementStatus::from).toList(),
                node.getBadges(),
                Display.from(node.getDisplay())
            );
        }
    }

    public record GraphEdge(
        UUID id,
        UUID source,
        UUID target,
        DependencyType type,
        boolean blocking,
        boolean activeBlocking,
        boolean sourceSatisfied,
        String label,
        String reason,
        boolean critical
    ) {
        private static GraphEdge from(PlanningSnapshotView.GraphEdge edge) {
            return new GraphEdge(
                edge.getId(),
                edge.getSource(),
                edge.getTarget(),
                edge.getType(),
                edge.isBlocking(),
                edge.isActiveBlocking(),
                edge.isSourceSatisfied(),
                edge.getLabel(),
                edge.getReason(),
                edge.isCritical()
            );
        }
    }
}
