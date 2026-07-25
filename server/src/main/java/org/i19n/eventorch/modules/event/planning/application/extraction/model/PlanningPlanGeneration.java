package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import java.util.List;

public record PlanningPlanGeneration(
    String eventSummary,
    List<String> objectives,
    String audienceProfile,
    List<Assumption> planningAssumptions,
    List<WorkstreamDef> workstreams,
    List<ServiceDef> services,
    List<ServiceDef> requiredServices,
    BudgetStructureDef budgetStructure,
    ProgrammeStructureDef programmeStructure,
    List<StakeholderDef> stakeholders,
    List<DependencyDef> dependencies,
    List<RiskDef> risks,
    CommunicationPlanDef communications,
    SustainabilityDef sustainability,
    List<String> missingInformationReport,
    List<String> plannerQuestions,
    ReadinessScoresDef readinessScores,
    List<String> validationWarnings
) {

    public static PlanningPlanGeneration empty() {
        return new PlanningPlanGeneration(
            null, List.of(), null, List.of(), List.of(), List.of(), List.of(),
            null, null, List.of(), List.of(), List.of(), null, null,
            List.of(), List.of(), null, List.of()
        );
    }

    public List<ServiceDef> effectiveServices() {
        return services != null && !services.isEmpty() ? services : requiredServices;
    }

    public record Assumption(String assumption, String basis) {}

    /**
     * A generated delivery lane, carrying the chart-of-accounts heading it reports
     * under so persistence can resolve its control account without re-deriving the
     * mapping from the catalog.
     */
    public record WorkstreamDef(
        String id,
        String name,
        String description,
        String ownerRole,
        String priority,
        String costCategoryCode,
        List<String> serviceIds,
        List<ResponsibilityDef> responsibilities,
        List<String> tasks
    ) {
        public WorkstreamDef {
            serviceIds = serviceIds == null ? List.of() : List.copyOf(serviceIds);
            responsibilities = responsibilities == null ? List.of() : List.copyOf(responsibilities);
            tasks = tasks == null ? List.of() : List.copyOf(tasks);
        }

        /**
         * Keeps older generated payload constructors source-compatible. A lane built
         * this way has no heading, which persistence treats as "not yet placed"
         * rather than guessing one.
         */
        public WorkstreamDef(
            String id,
            String name,
            String description,
            String ownerRole,
            String priority,
            List<String> serviceIds,
            List<String> tasks
        ) {
            this(id, name, description, ownerRole, priority, null, serviceIds, List.of(), tasks);
        }

        public WorkstreamDef(
            String name,
            String description,
            String ownerRole,
            String priority,
            List<String> tasks
        ) {
            this(null, name, description, ownerRole, priority, null, List.of(), List.of(), tasks);
        }
    }

    /**
     * Carries a proposed internal duty separately from external services.
     * Source type records whether it came from explicit Concept scope, a
     * catalog inference, or a planner addition.
     */
    public record ResponsibilityDef(
        String id,
        String title,
        String description,
        String suggestedOwnerRole,
        String priority,
        String sourceType
    ) {}

    public record ServiceDef(
        String id,
        String serviceName,
        String category,
        String status,
        String priority,
        String requiredPhase,
        String timing,
        String description,
        ServiceSourceDef source,
        ServiceOwnerDef owner,
        ServiceProviderDef provider,
        ServiceScopeDef scope,
        List<ServiceRequirementDef> requirements,
        List<ServiceDeliverableDef> deliverables,
        ServiceTimingDef timingDetails,
        ServiceDependenciesDef serviceDependencies,
        List<ServiceConstraintDef> constraints,
        List<String> riskIds,
        List<String> budgetLineIds,
        List<String> programmeItemIds,
        List<String> missingFieldIds,
        List<ServiceCoordinationRuleDef> coordinationRules,
        ServiceReadinessDef readiness,
        ServiceLifecycleDef lifecycle,
        String workstreamId,
        List<String> dependencies,
        String riskIfMissing,
        String suggestedOwnerRole
    ) {
        public ServiceDef(
            String serviceName,
            String category,
            String status,
            String requiredPhase,
            String timing,
            String description,
            List<String> dependencies,
            String riskIfMissing,
            String suggestedOwnerRole
        ) {
            this(
                null, serviceName, category, status, null, requiredPhase, timing,
                description, null, null, null, null, List.of(), List.of(), null,
                null, List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of(), null, null, null, dependencies, riskIfMissing,
                suggestedOwnerRole
            );
        }

        public String displayName() {
            return serviceName;
        }
    }

    public record ServiceSourceDef(
        Boolean derivedFromBrief,
        String sourceSection,
        String sourceText,
        Double confidence,
        Boolean isInferred,
        String inferenceReason,
        Boolean needsHumanReview
    ) {}

    public record ServiceOwnerDef(
        String ownerRole,
        String stakeholderId,
        String ownerName,
        String responsibleTeam
    ) {}

    public record ServiceProviderDef(
        Boolean providerKnown,
        String providerName,
        String providerType,
        String contractStatus,
        String contactName,
        String contactEmail,
        Boolean needsHumanReview
    ) {}

    public record ServiceScopeDef(
        List<String> known,
        List<String> unknown,
        List<String> excluded,
        List<String> openQuestions
    ) {}

    public record ServiceRequirementDef(
        String id,
        String type,
        String description,
        String source,
        String priority,
        Boolean needsHumanReview
    ) {}

    public record ServiceDeliverableDef(
        String id,
        String serviceId,
        String name,
        String description,
        String dueDate,
        String status,
        String phase,
        List<String> dependsOn
    ) {}

    public record ServiceTimingDef(
        String planningStartDate,
        String requiredByDate,
        ServiceExecutionWindowDef executionWindow,
        List<ServiceMilestoneDef> milestones
    ) {}

    public record ServiceExecutionWindowDef(String start, String end) {}

    public record ServiceMilestoneDef(
        String id,
        String name,
        String dueDate,
        String status
    ) {}

    public record ServiceDependenciesDef(
        List<ServiceDependencyRefDef> dependsOn,
        List<ServiceDependencyRefDef> blocks
    ) {}

    public record ServiceDependencyRefDef(
        String serviceId,
        String dependencyType,
        String criticality,
        String reason
    ) {}

    public record ServiceConstraintDef(
        String id,
        String type,
        String description,
        String severity
    ) {}

    public record ServiceCoordinationRuleDef(
        String id,
        String rule,
        String severity,
        String phase
    ) {}

    public record ServiceReadinessDef(
        String planning,
        String coordination,
        String execution,
        List<String> missingFields
    ) {}

    public record ServiceLifecycleDef(
        String currentPhase,
        String currentStatus,
        List<String> allowedNextStatuses
    ) {}

    public record BudgetStructureDef(
        double totalBudget,
        String currency,
        List<BudgetLineDef> lines
    ) {}

    public record BudgetLineDef(
        String id,
        String category,
        double estimatedCost,
        String notes,
        List<String> serviceIds
    ) {
        public BudgetLineDef(String category, double estimatedCost, String notes) {
            this(null, category, estimatedCost, notes, List.of());
        }
    }

    public record ProgrammeStructureDef(
        String format,
        String duration,
        List<SessionDef> sessions
    ) {}

    public record SessionDef(
        String id,
        String title,
        String startTime,
        String endTime,
        String type,
        String lead,
        List<String> requiredServiceIds
    ) {
        public SessionDef(
            String title,
            String startTime,
            String endTime,
            String type,
            String lead
        ) {
            this(null, title, startTime, endTime, type, lead, List.of());
        }
    }

    public record StakeholderDef(
        String id,
        String role,
        String name,
        String organisation,
        String involvement,
        boolean isDecisionMaker,
        List<String> ownsServiceIds
    ) {
        public StakeholderDef(
            String role,
            String name,
            String organisation,
            String involvement,
            boolean isDecisionMaker
        ) {
            this(null, role, name, organisation, involvement, isDecisionMaker, List.of());
        }
    }

    public record DependencyDef(
        String id,
        String fromType,
        String fromId,
        String fromNode,
        String toType,
        String toId,
        String toNode,
        String type,
        String criticality,
        String reason,
        String phase
    ) {
        public DependencyDef(
            String fromNode,
            String toNode,
            String type,
            String criticality,
            String reason
        ) {
            this(null, null, null, fromNode, null, null, toNode, type, criticality, reason, null);
        }
    }

    public record RiskDef(
        String id,
        String risk,
        String likelihood,
        String impact,
        String mitigation,
        List<String> linkedServiceIds
    ) {
        public RiskDef(String risk, String likelihood, String impact, String mitigation) {
            this(null, risk, likelihood, impact, mitigation, List.of());
        }
    }

    public record CommunicationPlanDef(
        String internalStrategy,
        List<String> channels,
        String frequency
    ) {}

    public record SustainabilityDef(
        boolean hasSustainabilityPolicy,
        List<String> initiatives
    ) {}

    public record ReadinessScoresDef(
        PhaseScoreDef planning,
        PhaseScoreDef coordination,
        PhaseScoreDef execution
    ) {}

    public record PhaseScoreDef(
        int score,
        String status,
        List<String> missingCriticalFields
    ) {}
}
