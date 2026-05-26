package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.extraction.catalog.ProgressCalculator;
import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ReadinessStatus;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.domain.planning.Workstream;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.DependencyEdgeRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlannerAssumptionRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.WorkstreamRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PlanningDashboardSnapshotService {

    private static final int PLANNING_APPROVAL_THRESHOLD = 80;

    private final CorporateEventPlanRepository planRepository;
    private final WorkstreamRepository workstreamRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final DependencyEdgeRepository dependencyEdgeRepository;
    private final RiskItemRepository riskItemRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final CorporatePlanGenerationService planGenerationService;
    private final EventRepository eventRepository;
    private final ProgressCalculator progressCalculator;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional(readOnly = true)
    public PlanningDashboardSnapshotResponse getByPlanId(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        return buildSnapshot(plan);
    }

    @Transactional(readOnly = true)
    public PlanningDashboardSnapshotResponse getByEventId(UUID eventId) {
        CorporateEventPlan plan = planRepository.findByEventId(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Planning plan not found for event: " + eventId));
        return buildSnapshot(plan);
    }

    private PlanningDashboardSnapshotResponse buildSnapshot(CorporateEventPlan plan) {
        UUID planId = plan.getId();
        UUID eventId = plan.getEventId();
        Event event = eventId != null ? eventRepository.findById(eventId).orElse(null) : null;
        PlanningPlanGeneration generatedPlan = planGenerationService.getPlan(planId);
        List<Workstream> workstreams = workstreamRepository.findByPlanIdOrderByPriorityAscNameAsc(planId);
        List<ServiceRequirement> services =
            serviceRequirementRepository.findByPlanIdOrderByCategoryAscServiceNameAsc(planId);
        List<DependencyEdge> dependencies = dependencyEdgeRepository.findByPlanIdOrderByFromNodeAsc(planId);
        List<RiskItem> risks = riskItemRepository.findByPlanIdOrderByLikelihoodDescImpactDesc(planId);
        List<MissingField> missingFields = missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId);
        List<PlannerAssumption> assumptions = assumptionRepository.findByPlanIdOrderByCreatedAtAsc(planId);

        GraphValidation graphValidation = validateDependencyGraph(dependencies);
        List<PlanningDashboardSnapshotResponse.DefinitionOfDoneItem> doneItems =
            buildDefinitionOfDone(plan, generatedPlan, services, dependencies, risks, missingFields, graphValidation);
        boolean canApprove = doneItems.stream()
            .filter(item -> !"PLANNER_APPROVED".equals(item.code()))
            .allMatch(PlanningDashboardSnapshotResponse.DefinitionOfDoneItem::complete);

        Integer planProgressPercent = progressCalculator.planProgress(workstreams, services);

        return new PlanningDashboardSnapshotResponse(
            new PlanningDashboardSnapshotResponse.PlanOverview(
                plan.getId(),
                eventId,
                plan.getBriefId(),
                plan.getEventName(),
                plan.getCategory(),
                plan.getPrimarySubtype(),
                plan.getStatus(),
                generatedPlan != null ? generatedPlan.eventSummary() : null,
                generatedPlan != null ? generatedPlan.objectives() : List.of(),
                generatedPlan != null ? generatedPlan.audienceProfile() : null,
                event != null ? event.getVenueName() : null,
                event != null ? event.getVenueAddress() : null,
                event != null ? event.getStartDate() : null,
                event != null ? event.getEndDate() : null,
                event != null ? event.getAttendeeCount() : null,
                event != null ? event.getPlanningBudget() : null,
                plan.getCreatedAt(),
                plan.getUpdatedAt(),
                plan.getApprovedAt(),
                planProgressPercent
            ),
            buildReadiness(plan, generatedPlan),
            new PlanningDashboardSnapshotResponse.DefinitionOfDone(canApprove, doneItems),
            workstreams.stream().map(w -> toWorkstreamNode(w, services, risks)).toList(),
            new PlanningDashboardSnapshotResponse.PlanningServiceGraph(
                services.stream().map(this::toServiceNode).toList()),
            new PlanningDashboardSnapshotResponse.PlanningDependencyGraph(
                graphValidation.valid(), graphValidation.issues(),
                dependencies.stream().map(this::toDependencyEdgeItem).toList()),
            new PlanningDashboardSnapshotResponse.PlanningRiskGraph(
                risks.stream().map(this::toRiskNode).toList()),
            missingFields.stream().map(this::toMissingFieldItem).toList(),
            assumptions.stream().map(this::toPlannerAssumptionItem).toList()
        );
    }

    private PlanningDashboardSnapshotResponse.Readiness buildReadiness(
        CorporateEventPlan plan,
        PlanningPlanGeneration generatedPlan
    ) {
        if (generatedPlan != null && generatedPlan.readinessScores() != null) {
            return new PlanningDashboardSnapshotResponse.Readiness(
                toPhaseReadiness(generatedPlan.readinessScores().planning()),
                toPhaseReadiness(generatedPlan.readinessScores().coordination()),
                toPhaseReadiness(generatedPlan.readinessScores().execution())
            );
        }

        return new PlanningDashboardSnapshotResponse.Readiness(
            new PlanningDashboardSnapshotResponse.PhaseReadiness(
                plan.getPlanningReadinessScore() != null ? plan.getPlanningReadinessScore() : 0,
                statusFromScore(plan.getPlanningReadinessScore()),
                List.of("planNotGenerated")
            ),
            new PlanningDashboardSnapshotResponse.PhaseReadiness(
                plan.getCoordinationReadinessScore() != null ? plan.getCoordinationReadinessScore() : 0,
                statusFromScore(plan.getCoordinationReadinessScore()),
                List.of()
            ),
            new PlanningDashboardSnapshotResponse.PhaseReadiness(
                plan.getExecutionReadinessScore() != null ? plan.getExecutionReadinessScore() : 0,
                statusFromScore(plan.getExecutionReadinessScore()),
                List.of()
            )
        );
    }

    private PlanningDashboardSnapshotResponse.PhaseReadiness toPhaseReadiness(
        PlanningPlanGeneration.PhaseScoreDef score
    ) {
        if (score == null) {
            return new PlanningDashboardSnapshotResponse.PhaseReadiness(0, ReadinessStatus.NOT_READY, List.of());
        }
        return new PlanningDashboardSnapshotResponse.PhaseReadiness(
            score.score(),
            parseReadinessStatus(score.status(), score.score()),
            score.missingCriticalFields()
        );
    }

    private List<PlanningDashboardSnapshotResponse.DefinitionOfDoneItem> buildDefinitionOfDone(
        CorporateEventPlan plan,
        PlanningPlanGeneration generatedPlan,
        List<ServiceRequirement> services,
        List<DependencyEdge> dependencies,
        List<RiskItem> risks,
        List<MissingField> missingFields,
        GraphValidation graphValidation
    ) {
        boolean hasGeneratedPlan = generatedPlan != null;
        boolean criticalFieldsResolved = missingFields.stream()
            .filter(field -> field.getPhase() == PhaseScope.PLANNING)
            .filter(field -> field.getSeverity().ordinal() >= org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity.HIGH.ordinal())
            .noneMatch(field -> field.getStatus() == MissingField.MissingFieldStatus.OPEN);
        boolean dependencyReasonsComplete = dependencies.stream()
            .allMatch(edge -> edge.getReason() != null && !edge.getReason().isBlank());
        boolean severeRisksMitigated = risks.stream()
            .filter(risk -> risk.getImpact() == Priority.HIGH || risk.getImpact() == Priority.CRITICAL)
            .allMatch(risk -> risk.getMitigation() != null && !risk.getMitigation().isBlank());
        int planningScore = plan.getPlanningReadinessScore() != null ? plan.getPlanningReadinessScore() : 0;

        return List.of(
            item("PLAN_GENERATED", "Plan generated", hasGeneratedPlan,
                hasGeneratedPlan ? "Workstreams, services, dependencies, and risks are available."
                    : "Generate the plan before review."),
            item("PLANNING_FIELDS_RESOLVED", "Critical planning fields resolved", criticalFieldsResolved,
                criticalFieldsResolved ? "No open high or critical Planning Phase fields."
                    : "Resolve open high or critical Planning Phase fields."),
            item("SERVICES_DEFINED", "Required services defined", !services.isEmpty(),
                !services.isEmpty() ? services.size() + " planning service requirements defined."
                    : "Add at least one Planning Phase service requirement."),
            item("DEPENDENCY_GRAPH_VALID", "Dependency graph valid", graphValidation.valid(),
                graphValidation.valid() ? "No cycles or malformed planning dependencies detected."
                    : String.join("; ", graphValidation.issues())),
            item("DEPENDENCY_REASONS_COMPLETE", "Dependency reasons complete", dependencyReasonsComplete,
                dependencyReasonsComplete ? "Every planning dependency has a reason."
                    : "Every planning dependency needs a planning reason."),
            item("SEVERE_RISKS_MITIGATED", "Severe risks mitigated", severeRisksMitigated,
                severeRisksMitigated ? "High and critical planning risks have mitigations."
                    : "Add mitigations for high and critical planning risks."),
            item("PLANNING_READINESS_THRESHOLD", "Planning readiness threshold met",
                planningScore >= PLANNING_APPROVAL_THRESHOLD,
                "Planning readiness is " + planningScore + "%. Target is "
                    + PLANNING_APPROVAL_THRESHOLD + "%."),
            item("PLANNER_APPROVED", "Planner approved",
                plan.getStatus() == EventPlanStatus.PLANNING_APPROVED,
                plan.getApprovedAt() != null
                    ? "Approved at " + plan.getApprovedAt() + "."
                    : "Planner approval is still pending.")
        );
    }

    private PlanningDashboardSnapshotResponse.DefinitionOfDoneItem item(
        String code,
        String label,
        boolean complete,
        String detail
    ) {
        return new PlanningDashboardSnapshotResponse.DefinitionOfDoneItem(code, label, complete, detail);
    }

    GraphValidation validateDependencyGraph(List<DependencyEdge> dependencies) {
        List<String> issues = new ArrayList<>();
        Map<String, List<String>> adjacency = new HashMap<>();
        Set<String> nodes = new HashSet<>();

        for (DependencyEdge edge : dependencies) {
            if (edge.getFromNode() == null || edge.getFromNode().isBlank()
                || edge.getToNode() == null || edge.getToNode().isBlank()) {
                issues.add("Dependency edges must include both source and target nodes.");
                continue;
            }
            adjacency.computeIfAbsent(edge.getFromNode(), ignored -> new ArrayList<>()).add(edge.getToNode());
            nodes.add(edge.getFromNode());
            nodes.add(edge.getToNode());
        }

        Set<String> visiting = new HashSet<>();
        Set<String> visited = new HashSet<>();
        ArrayDeque<String> path = new ArrayDeque<>();
        for (String node : nodes) {
            if (detectCycle(node, adjacency, visiting, visited, path)) {
                issues.add("Dependency graph contains a cycle involving " + String.join(" -> ", path) + ".");
                break;
            }
        }

        return new GraphValidation(issues.isEmpty(), List.copyOf(issues));
    }

    boolean detectCycle(
        String node,
        Map<String, List<String>> adjacency,
        Set<String> visiting,
        Set<String> visited,
        ArrayDeque<String> path
    ) {
        if (visited.contains(node)) return false;
        if (visiting.contains(node)) {
            path.addLast(node);
            return true;
        }

        visiting.add(node);
        path.addLast(node);
        for (String next : adjacency.getOrDefault(node, List.of())) {
            if (detectCycle(next, adjacency, visiting, visited, path)) {
                return true;
            }
        }
        visiting.remove(node);
        visited.add(node);
        path.removeLast();
        return false;
    }

    private PlanningDashboardSnapshotResponse.WorkstreamNode toWorkstreamNode(
        Workstream workstream,
        List<ServiceRequirement> planServices,
        List<RiskItem> planRisks
    ) {
        String wsCode = workstream.getWorkstreamCode();
        String wsCodeBare = stripWorkstreamPrefix(wsCode);
        List<ServiceRequirement> wsServices = planServices.stream()
            .filter(s -> workstreamMatches(wsCode, wsCodeBare, s.getWorkstreamId()))
            .toList();
        Set<UUID> wsServiceIds = wsServices.stream()
            .map(ServiceRequirement::getId).collect(Collectors.toSet());
        List<String> linkedRiskIds = planRisks.stream()
            .filter(r -> deserializeStringList(r.getLinkedServiceIdsJson()).stream()
                .anyMatch(id -> wsServiceIds.contains(safeUuid(id))))
            .map(r -> r.getId().toString())
            .toList();
        Priority maxRiskImpact = planRisks.stream()
            .filter(r -> linkedRiskIds.contains(r.getId().toString()))
            .map(RiskItem::getImpact)
            .max(java.util.Comparator.comparingInt(Enum::ordinal))
            .orElse(null);

        List<String> wsServiceCodes = wsServices.stream()
            .map(ServiceRequirement::getServiceCode).toList();

        return new PlanningDashboardSnapshotResponse.WorkstreamNode(
            workstream.getId(),
            workstream.getWorkstreamCode(),
            workstream.getName(),
            workstream.getDescription(),
            workstream.getOwnerRole(),
            workstream.getPriority(),
            wsServiceCodes,
            progressCalculator.workstreamProgress(wsServices),
            linkedRiskIds,
            maxRiskImpact
        );
    }

    private UUID safeUuid(String value) {
        try { return UUID.fromString(value); }
        catch (IllegalArgumentException e) { return null; }
    }

    private static String stripWorkstreamPrefix(String value) {
        if (value == null) return null;
        return value.startsWith("workstream-") ? value.substring("workstream-".length()) : value;
    }

    private static boolean workstreamMatches(String wsCode, String wsCodeBare, String serviceWorkstreamId) {
        if (wsCode == null || serviceWorkstreamId == null) return false;
        if (wsCode.equals(serviceWorkstreamId)) return true;
        String bare = stripWorkstreamPrefix(serviceWorkstreamId);
        return wsCodeBare != null && wsCodeBare.equals(bare);
    }

    private PlanningDashboardSnapshotResponse.ServiceNode toServiceNode(ServiceRequirement service) {
        PlanningPlanGeneration.ServiceDependenciesDef serviceDependencies =
            deserializeObject(
                service.getDependenciesJson(),
                PlanningPlanGeneration.ServiceDependenciesDef.class
            );
        return new PlanningDashboardSnapshotResponse.ServiceNode(
            service.getId(),
            service.getServiceCode(),
            service.getServiceName(),
            service.getCategory(),
            service.getStatus(),
            service.getPriority(),
            service.getRequiredPhase(),
            service.getTiming(),
            service.getWorkstreamId(),
            service.getDescription(),
            dependencyIds(serviceDependencies, service.getDependenciesJson()),
            deserializeObject(service.getSourceJson(), PlanningPlanGeneration.ServiceSourceDef.class),
            deserializeObject(service.getOwnerJson(), PlanningPlanGeneration.ServiceOwnerDef.class),
            deserializeObject(service.getProviderJson(), PlanningPlanGeneration.ServiceProviderDef.class),
            deserializeObject(service.getScopeJson(), PlanningPlanGeneration.ServiceScopeDef.class),
            deserializeList(
                service.getRequirementsJson(),
                PlanningPlanGeneration.ServiceRequirementDef.class
            ),
            deserializeList(
                service.getDeliverablesJson(),
                PlanningPlanGeneration.ServiceDeliverableDef.class
            ),
            deserializeObject(service.getTimingDetailsJson(), PlanningPlanGeneration.ServiceTimingDef.class),
            serviceDependencies,
            deserializeList(
                service.getConstraintsJson(),
                PlanningPlanGeneration.ServiceConstraintDef.class
            ),
            deserializeStringList(service.getRiskIdsJson()),
            deserializeStringList(service.getBudgetLineIdsJson()),
            deserializeStringList(service.getProgrammeItemIdsJson()),
            deserializeStringList(service.getMissingFieldIdsJson()),
            deserializeList(
                service.getCoordinationRulesJson(),
                PlanningPlanGeneration.ServiceCoordinationRuleDef.class
            ),
            deserializeObject(service.getReadinessJson(), PlanningPlanGeneration.ServiceReadinessDef.class),
            deserializeObject(service.getLifecycleJson(), PlanningPlanGeneration.ServiceLifecycleDef.class),
            deserializeStringList(service.getValidationWarningsJson()),
            service.getRiskIfMissing(),
            service.getSuggestedOwnerRole(),
            progressCalculator.serviceProgress(service)
        );
    }

    private PlanningDashboardSnapshotResponse.DependencyEdgeItem toDependencyEdgeItem(DependencyEdge edge) {
        return new PlanningDashboardSnapshotResponse.DependencyEdgeItem(
            edge.getId(),
            edge.getDependencyCode(),
            edge.getFromType(),
            edge.getFromId(),
            edge.getFromNode(),
            edge.getToType(),
            edge.getToId(),
            edge.getToNode(),
            edge.getDependencyType().name(),
            edge.getCriticality(),
            edge.getReason(),
            edge.getPhase()
        );
    }

    private PlanningDashboardSnapshotResponse.RiskNode toRiskNode(RiskItem risk) {
        return new PlanningDashboardSnapshotResponse.RiskNode(
            risk.getId(),
            risk.getRiskCode(),
            risk.getRisk(),
            risk.getLikelihood(),
            risk.getImpact(),
            risk.getMitigation(),
            deserializeStringList(risk.getLinkedServiceIdsJson())
        );
    }

    private PlanningDashboardSnapshotResponse.MissingFieldItem toMissingFieldItem(MissingField field) {
        return new PlanningDashboardSnapshotResponse.MissingFieldItem(
            field.getId(),
            field.getFieldPath(),
            field.getPhase(),
            field.getSeverity(),
            field.getQuestion(),
            deserializeStringList(field.getLinkedServiceIdsJson()),
            field.getStatus(),
            field.getResolvedValue()
        );
    }

    private PlanningDashboardSnapshotResponse.PlannerAssumptionItem toPlannerAssumptionItem(
        PlannerAssumption assumption
    ) {
        return new PlanningDashboardSnapshotResponse.PlannerAssumptionItem(
            assumption.getId(),
            assumption.getAssumption(),
            assumption.getBasis(),
            assumption.isNeedsReview()
        );
    }

    private List<String> deserializeStringList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json,
                objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private <T> T deserializeObject(String json, Class<T> type) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, type);
        } catch (Exception ignored) {
            return null;
        }
    }

    private <T> List<T> deserializeList(String json, Class<T> elementType) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(
                json,
                objectMapper.getTypeFactory().constructCollectionType(List.class, elementType)
            );
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private List<String> dependencyIds(
        PlanningPlanGeneration.ServiceDependenciesDef serviceDependencies,
        String legacyDependenciesJson
    ) {
        if (serviceDependencies == null) return deserializeStringList(legacyDependenciesJson);
        return serviceDependencies.dependsOn().stream()
            .map(PlanningPlanGeneration.ServiceDependencyRefDef::serviceId)
            .toList();
    }

    private ReadinessStatus parseReadinessStatus(String value, int score) {
        if (value != null) {
            try {
                return ReadinessStatus.valueOf(value.trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {
                return statusFromScore(score);
            }
        }
        return statusFromScore(score);
    }

    private ReadinessStatus statusFromScore(Integer score) {
        if (score == null || score < 40) return ReadinessStatus.NOT_READY;
        if (score < 70) return ReadinessStatus.PARTIALLY_READY;
        if (score < 90) return ReadinessStatus.READY_WITH_MINOR_GAPS;
        return ReadinessStatus.READY;
    }

    record GraphValidation(boolean valid, List<String> issues) {}
}
