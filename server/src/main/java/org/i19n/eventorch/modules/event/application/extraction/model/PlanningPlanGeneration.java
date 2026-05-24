package org.i19n.eventorch.modules.event.application.extraction.model;

import java.util.List;

public record PlanningPlanGeneration(
    String eventSummary,
    List<String> objectives,
    String audienceProfile,
    List<Assumption> planningAssumptions,
    List<WorkstreamDef> workstreams,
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
    ReadinessScoresDef readinessScores
) {

    public static PlanningPlanGeneration empty() {
        return new PlanningPlanGeneration(
            null, List.of(), null, List.of(), List.of(), List.of(), null,
            null, List.of(), List.of(), List.of(), null, null,
            List.of(), List.of(), null
        );
    }

    public record Assumption(String assumption, String basis) {}

    public record WorkstreamDef(
        String name, String description, String ownerRole,
        String priority, List<String> tasks
    ) {}

    public record ServiceDef(
        String serviceName, String category, String status,
        String requiredPhase, String description,
        List<String> dependencies,
        String riskIfMissing, String suggestedOwnerRole
    ) {}

    public record BudgetStructureDef(
        double totalBudget, String currency,
        List<BudgetLineDef> lines
    ) {}

    public record BudgetLineDef(
        String category, double estimatedCost, String notes
    ) {}

    public record ProgrammeStructureDef(
        String format, String duration,
        List<SessionDef> sessions
    ) {}

    public record SessionDef(
        String title, String startTime, String endTime,
        String type, String lead
    ) {}

    public record StakeholderDef(
        String role, String name, String organisation,
        String involvement, boolean isDecisionMaker
    ) {}

    public record DependencyDef(
        String fromNode, String toNode, String type,
        String criticality, String reason
    ) {}

    public record RiskDef(
        String risk, String likelihood, String impact,
        String mitigation
    ) {}

    public record CommunicationPlanDef(
        String internalStrategy, List<String> channels,
        String frequency
    ) {}

    public record SustainabilityDef(
        boolean hasSustainabilityPolicy, List<String> initiatives
    ) {}

    public record ReadinessScoresDef(
        PhaseScoreDef planning,
        PhaseScoreDef coordination,
        PhaseScoreDef execution
    ) {}

    public record PhaseScoreDef(
        int score, String status, List<String> missingCriticalFields
    ) {}
}
