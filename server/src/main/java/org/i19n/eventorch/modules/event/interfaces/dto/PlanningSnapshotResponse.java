package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.snapshot.PlanningSnapshotView;
import org.i19n.eventorch.modules.event.application.snapshot.PlanningWarningSeverity;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.util.List;
import java.util.UUID;

public record PlanningSnapshotResponse(
    EventPlan eventPlan,
    List<ServiceNode> services,
    List<ServiceEdge> dependencies,
    Readiness readiness,
    List<PlanningWarning> warnings,
    GraphProjection graph
) {
    public static PlanningSnapshotResponse from(PlanningSnapshotView snapshot) {
        return new PlanningSnapshotResponse(
            new EventPlan(
                snapshot.getEventPlan().getId(),
                snapshot.getEventPlan().getName(),
                snapshot.getEventPlan().getEventType(),
                snapshot.getEventPlan().getStatus()
            ),
            snapshot.getServices().stream().map(ServiceNode::from).toList(),
            snapshot.getDependencies().stream().map(ServiceEdge::from).toList(),
            Readiness.from(snapshot.getReadiness()),
            snapshot.getWarnings().stream().map(PlanningWarning::from).toList(),
            GraphProjection.from(snapshot.getGraph())
        );
    }

    public record EventPlan(
        UUID id,
        String name,
        EventType eventType,
        EventStatus status
    ) {}

    public record ServiceNode(
        UUID id,
        String label,
        ServiceTiming timing,
        ServiceStatus status,
        boolean vendorRequired,
        boolean vendorAssigned,
        boolean vendorReady,
        boolean blocked,
        int priority
    ) {
        private static ServiceNode from(PlanningSnapshotView.ServiceNode node) {
            return new ServiceNode(
                node.getId(),
                node.getLabel(),
                node.getTiming(),
                node.getStatus(),
                node.isVendorRequired(),
                node.isVendorAssigned(),
                node.isVendorReady(),
                node.isBlocked(),
                node.getPriority()
            );
        }
    }

    public record ServiceEdge(
        UUID id,
        UUID sourceServiceId,
        UUID targetServiceId,
        DependencyType dependencyType,
        boolean blocking,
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
                edge.isCritical(),
                edge.getLagDays(),
                edge.getReason()
            );
        }
    }

    public record Readiness(
        int vendorReadyPercentage,
        int totalServices,
        int vendorReadyServices,
        int blockedServices,
        boolean graphValid
    ) {
        private static Readiness from(PlanningSnapshotView.Readiness readiness) {
            return new Readiness(
                readiness.getVendorReadyPercentage(),
                readiness.getTotalServices(),
                readiness.getVendorReadyServices(),
                readiness.getBlockedServices(),
                readiness.isGraphValid()
            );
        }
    }

    public record PlanningWarning(
        PlanningWarningSeverity severity,
        String message,
        UUID serviceId,
        UUID dependencyId
    ) {
        private static PlanningWarning from(PlanningSnapshotView.PlanningWarning warning) {
            return new PlanningWarning(
                warning.getSeverity(),
                warning.getMessage(),
                warning.getServiceId(),
                warning.getDependencyId()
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
        boolean vendorReady,
        boolean blocked,
        int priority
    ) {
        private static GraphNode from(PlanningSnapshotView.GraphNode node) {
            return new GraphNode(
                node.getId(),
                node.getLabel(),
                node.getStatus(),
                node.isVendorReady(),
                node.isBlocked(),
                node.getPriority()
            );
        }
    }

    public record GraphEdge(
        UUID id,
        UUID source,
        UUID target,
        DependencyType type,
        String reason,
        boolean critical
    ) {
        private static GraphEdge from(PlanningSnapshotView.GraphEdge edge) {
            return new GraphEdge(
                edge.getId(),
                edge.getSource(),
                edge.getTarget(),
                edge.getType(),
                edge.getReason(),
                edge.isCritical()
            );
        }
    }
}
