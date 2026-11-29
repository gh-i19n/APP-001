package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyNodeType;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ReadinessStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record PlanningDashboardSnapshotResponse(
    PlanOverview overview,
    Readiness readiness,
    CoordinationHandover coordinationHandover,
    DefinitionOfDone definitionOfDone,
    List<CapabilityNode> capabilities,
    PlanningServiceGraph serviceGraph,
    PlanningDependencyGraph dependencyGraph,
    PlanningRiskGraph riskGraph,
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
        String description,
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
        List<ClientContactEntry> clientContacts,
        LocalDate planningDeadline,
        String planningCurrency,
        Instant createdAt,
        Instant updatedAt,
        Instant approvedAt,
        Integer planProgressPercent,
        boolean conceptLocked,
        StageStatus coordinationStageStatus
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

    public record CoordinationHandover(
        ReadinessOutcome outcome,
        int coveragePercent,
        int blockerCount,
        int warningCount,
        boolean canApprove,
        List<ReadinessGroup> groups
    ) {}

    public record ReadinessGroup(
        String code,
        String label,
        List<ReadinessCheck> checks
    ) {}

    public record ReadinessCheck(
        String code,
        String group,
        String label,
        String detail,
        ReadinessSeverity severity,
        boolean complete,
        List<ReadinessReference> references,
        String route
    ) {}

    public record ReadinessReference(
        String type,
        UUID id,
        String label
    ) {}

    public enum ReadinessSeverity {
        BLOCKER,
        WARNING
    }

    public enum ReadinessOutcome {
        NOT_READY,
        READY_WITH_GAPS,
        READY_FOR_COORDINATION
    }

    public record DefinitionOfDoneItem(
        String code,
        String label,
        boolean complete,
        String detail
    ) {}

    public record ClientContactEntry(String name, String email, String role) {}

    public record TeamMemberRef(
        UUID id,
        String name,
        String role,
        String initials
    ) {}

    /**
     * One capability section of the Master Plan: the heading, and the two
     * independent kinds of work filed under it.
     *
     * <p>{@code serviceIds} and {@code tasks} are separate lists, never nested,
     * because a service and a task are siblings — one is bought from a provider
     * and carries a budget line, the other is done by the event team and carries
     * no money. The UI renders them side by side for the same reason.
     *
     * <p>A capability with tasks and no services is a normal state, not an empty
     * section: Team &amp; Delivery is exactly that. This node has no id, code, or
     * lead, because a capability is a fixed enum heading rather than a row a
     * planner creates and owns — that was the workstream, and it is gone.
     */
    public record CapabilityNode(
        EventCapability capability,
        String name,
        String description,
        List<String> serviceIds,
        Integer progressPercent,
        List<String> linkedRiskIds,
        Priority maxRiskImpact,
        List<CapabilityTaskItem> tasks
    ) {}

    /**
     * Internal work the event team owns, before or after assignment.
     *
     * <p>It intentionally contains no provider, contract, or service status.
     * Deliberately distinct from {@link TaskItem} below, which is a vendor-side
     * checklist item hanging off a single service — these two are different
     * things that both reasonably answer to the word "task".
     */
    public record CapabilityTaskItem(
        UUID id,
        String title,
        String description,
        String status,
        String priority,
        String sourceType,
        String suggestedOwnerRole,
        TeamMemberRef assignedMember,
        long version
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
        ServiceRequirementLifecycle lifecycleStatus,
        Priority priority,
        PhaseScope requiredPhase,
        ServiceTiming timing,
        EventCapability capabilityType,
        String description,
        List<String> dependencies,
        PlanningPlanGeneration.ServiceSourceDef source,
        PlanningPlanGeneration.ServiceOwnerDef owner,
        PlanningPlanGeneration.ServiceProviderDef provider,
        PlanningPlanGeneration.ServiceScopeDef scope,
        List<PlanningPlanGeneration.ServiceRequirementDef> requirements,
        List<PlanningPlanGeneration.ServiceDeliverableDef> deliverables,
        List<String> acceptanceCriteria,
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
        Integer finishByOffsetDays,
        TeamMemberRef assignedMember,
        long version,
        /**
         * The budget line funding this service — the real link
         * ({@code ServiceRequirement.budgetLineId}), not to be confused with
         * {@code budgetLineIds} above, which carries the catalog-authored line
         * codes a generated plan suggested.
         *
         * Without this the service workspace could set a funding link but never
         * read one back, so a linked service still rendered as "Not linked"
         * while the Budget page — which queries the same foreign key — showed
         * it correctly.
         */
        UUID budgetLineId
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

    public record PlannerAssumptionItem(
        UUID id,
        String assumption,
        String basis,
        boolean needsReview
    ) {}

    public record DeliverableItem(
        UUID id,
        UUID serviceRequirementId,
        String description,
        String status,
        LocalDate dueDate,
        String assignedTo,
        String acceptanceCriteria,
        int sortOrder,
        Instant createdAt,
        Instant updatedAt
    ) {}

    public record TaskItem(
        UUID id,
        UUID serviceRequirementId,
        String title,
        String description,
        String status,
        String priority,
        UUID assignedTo,
        LocalDate dueDate,
        int sortOrder,
        Instant createdAt,
        Instant updatedAt
    ) {}
}
