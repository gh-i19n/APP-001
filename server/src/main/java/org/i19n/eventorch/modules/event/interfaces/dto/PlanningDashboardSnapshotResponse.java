package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ReadinessStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PlanningDashboardSnapshotResponse(
    PlanOverview overview,
    Readiness readiness,
    DefinitionOfDone definitionOfDone,
    List<WorkstreamNode> workstreams,
    PlanningServiceGraph serviceGraph,
    PlanningDependencyGraph dependencyGraph,
    PlanningRiskGraph riskGraph,
    List<MissingFieldItem> missingFields,
    List<PlannerAssumptionItem> assumptions
) {

    public record PlanOverview(
        UUID planId,
        UUID eventId,
        UUID briefId,
        String eventName,
        String category,
        CorporateEventSubtype primarySubtype,
        EventPlanStatus status,
        String eventSummary,
        List<String> objectives,
        String audienceProfile,
        Instant createdAt,
        Instant updatedAt,
        Instant approvedAt
    ) {}

    public record Readiness(
        PhaseReadiness planning,
        PhaseReadiness coordination,
        PhaseReadiness execution
    ) {}

    public record PhaseReadiness(
        int score,
        ReadinessStatus status,
        List<String> missingCriticalFields
    ) {}

    public record DefinitionOfDone(
        boolean canApprove,
        List<DefinitionOfDoneItem> items
    ) {}

    public record DefinitionOfDoneItem(
        String code,
        String label,
        boolean complete,
        String detail
    ) {}

    public record WorkstreamNode(
        UUID id,
        String name,
        String description,
        String ownerRole,
        Priority priority
    ) {}

    public record PlanningServiceGraph(
        List<ServiceNode> nodes
    ) {}

    public record ServiceNode(
        UUID id,
        String label,
        String category,
        ServiceRequirementStatus status,
        PhaseScope requiredPhase,
        String description,
        List<String> dependencies,
        String riskIfMissing,
        String suggestedOwnerRole
    ) {}

    public record PlanningDependencyGraph(
        boolean valid,
        List<String> issues,
        List<DependencyEdgeItem> edges
    ) {}

    public record DependencyEdgeItem(
        UUID id,
        String fromNode,
        String toNode,
        String dependencyType,
        Priority criticality,
        String reason
    ) {}

    public record PlanningRiskGraph(
        List<RiskNode> nodes
    ) {}

    public record RiskNode(
        UUID id,
        String risk,
        Priority likelihood,
        Priority impact,
        String mitigation
    ) {}

    public record MissingFieldItem(
        UUID id,
        String fieldPath,
        PhaseScope phase,
        MissingFieldSeverity severity,
        String question,
        MissingField.MissingFieldStatus status,
        String resolvedValue
    ) {}

    public record PlannerAssumptionItem(
        UUID id,
        String assumption,
        String basis,
        boolean needsReview
    ) {}
}
