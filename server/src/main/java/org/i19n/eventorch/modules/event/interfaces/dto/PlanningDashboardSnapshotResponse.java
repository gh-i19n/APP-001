package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.domain.enums.DependencyNodeType;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ReadinessStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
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
        String eventSlug,
        String eventCode,
        String createdByName,
        String eventName,
        String category,
        CorporateEventSubtype primarySubtype,
        EventPlanStatus status,
        String eventSummary,
        List<String> objectives,
        String audienceProfile,
        List<String> audienceSegments,
        String venueName,
        String venueAddress,
        LocalDate startDate,
        LocalDate endDate,
        String timezone,
        Integer attendeeCount,
        BigDecimal planningBudget,
        String corporateClient,
        String leadPlannerName,
        UUID leadPlannerId,
        String planningTeamJson,
        String clientContactsJson,
        LocalDate planningDeadline,
        String planningCurrency,
        Instant createdAt,
        Instant updatedAt,
        Instant approvedAt,
        Integer planProgressPercent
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
        String code,
        String name,
        String description,
        String ownerRole,
        Priority priority,
        List<String> serviceIds,
        Integer progressPercent,
        List<String> linkedRiskIds,
        Priority maxRiskImpact
    ) {}

    public record PlanningServiceGraph(
        List<ServiceNode> nodes
    ) {}

    public record ServiceNode(
        UUID id,
        String serviceCode,
        String label,
        String category,
        ServiceRequirementStatus status,
        Priority priority,
        PhaseScope requiredPhase,
        ServiceTiming timing,
        String workstreamId,
        String description,
        List<String> dependencies,
        PlanningPlanGeneration.ServiceSourceDef source,
        PlanningPlanGeneration.ServiceOwnerDef owner,
        PlanningPlanGeneration.ServiceProviderDef provider,
        PlanningPlanGeneration.ServiceScopeDef scope,
        List<PlanningPlanGeneration.ServiceRequirementDef> requirements,
        List<PlanningPlanGeneration.ServiceDeliverableDef> deliverables,
        PlanningPlanGeneration.ServiceTimingDef timingDetails,
        PlanningPlanGeneration.ServiceDependenciesDef serviceDependencies,
        List<PlanningPlanGeneration.ServiceConstraintDef> constraints,
        List<String> riskIds,
        List<String> budgetLineIds,
        List<String> programmeItemIds,
        List<String> missingFieldIds,
        List<PlanningPlanGeneration.ServiceCoordinationRuleDef> coordinationRules,
        PlanningPlanGeneration.ServiceReadinessDef readiness,
        PlanningPlanGeneration.ServiceLifecycleDef lifecycle,
        List<String> validationWarnings,
        String riskIfMissing,
        String suggestedOwnerRole,
        Integer progressPercent,
        Integer durationDays,
        Integer finishByOffsetDays
    ) {}

    public record PlanningDependencyGraph(
        boolean valid,
        List<String> issues,
        List<DependencyEdgeItem> edges
    ) {}

    public record DependencyEdgeItem(
        UUID id,
        String dependencyCode,
        DependencyNodeType fromType,
        String fromId,
        String fromNode,
        DependencyNodeType toType,
        String toId,
        String toNode,
        String dependencyType,
        Priority criticality,
        String reason,
        String phase
    ) {}

    public record PlanningRiskGraph(
        List<RiskNode> nodes
    ) {}

    public record RiskNode(
        UUID id,
        String riskCode,
        String risk,
        Priority likelihood,
        Priority impact,
        String mitigation,
        List<String> linkedServiceIds
    ) {}

    public record MissingFieldItem(
        UUID id,
        String fieldPath,
        PhaseScope phase,
        MissingFieldSeverity severity,
        String question,
        List<String> linkedServiceIds,
        MissingField.MissingFieldStatus status,
        String resolvedValue,
        UUID assignedTo,
        UUID assignedBy,
        Instant assignedAt
    ) {}

    public record PlannerAssumptionItem(
        UUID id,
        String assumption,
        String basis,
        boolean needsReview
    ) {}
}
