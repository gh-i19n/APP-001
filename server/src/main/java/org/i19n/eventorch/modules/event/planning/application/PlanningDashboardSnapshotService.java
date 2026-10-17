package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ProgressCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.DependencyGraphValidator;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanReadinessEvaluator;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningDashboardSnapshotPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.application.port.CostCategoryPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ReadinessStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Assembles the read model consumed by Coordination dashboards from canonical
 * planning aggregates and collaboration tasks.
 */
@Service
@RequiredArgsConstructor
public class PlanningDashboardSnapshotService {

    private final PlanningDashboardSnapshotPort snapshotPort;
    private final BriefUnderstandingService briefUnderstandingService;
    private final ProgressCalculator progressCalculator;
    private final EventPlanningCatalogRegistry catalogRegistry;
    private final DependencyGraphValidator dependencyGraphValidator;
    private final PlanReadinessEvaluator planReadinessEvaluator;
    private final CommercialGuardrailService commercialGuardrailService;
    private final CostCategoryPort costCategoryPort;
    private final TenantContext tenantContext;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    /** Loads the current dashboard snapshot by its planning record. */
    @Transactional(readOnly = true)
    public PlanningDashboardSnapshotResponse getByPlanId(UUID planId) {
        PlanningDashboardSnapshotPort.SnapshotData data = snapshotPort.findByPlanId(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        return buildSnapshot(data);
    }

    /** Loads the same dashboard snapshot from the owning event route. */
    @Transactional(readOnly = true)
    public PlanningDashboardSnapshotResponse getByEventId(UUID eventId) {
        PlanningDashboardSnapshotPort.SnapshotData data = snapshotPort.findByEventId(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Planning plan not found for event: " + eventId));
        return buildSnapshot(data);
    }

    /**
     * Joins capabilities, tasks, services, risks, and readiness into one
     * response without moving ownership of those records into the UI.
     */
    private PlanningDashboardSnapshotResponse buildSnapshot(
            PlanningDashboardSnapshotPort.SnapshotData data) {
        CorporateEventPlan plan = data.plan();
        UUID planId = plan.getId();
        UUID eventId = plan.getEventId();
        Event event = data.event();
        List<ServiceRequirement> services = data.services();
        List<DeliveryPackage> packages = data.packages();
        List<DependencyEdge> dependencies = data.dependencies();
        List<RiskItem> risks = data.risks().stream()
            .filter(item -> item.getStatus() != org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus.CANDIDATE
                && item.getStatus() != org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus.DISMISSED
                && item.getStatus() != org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus.CLOSED)
            .toList();
        List<PlannerAssumption> assumptions = data.assumptions();
        List<PlanObjective> objectives = data.objectives();
        BriefUnderstandingResponse understanding = briefUnderstandingService.get(planId);

        Map<String, EventCatalogEntry> catalogBySlug = resolveCatalogBySlug(plan);
        Map<UUID, EventTeamMember> teamMembersById = data.teamMembers().stream()
                .collect(Collectors.toMap(EventTeamMember::getId, member -> member, (a, b) -> a));
        Map<UUID, EventTeamMember> teamMembersByUserId = data.teamMembers().stream()
                .filter(member -> member.getUserId() != null)
                .collect(Collectors.toMap(EventTeamMember::getUserId, member -> member, (a, b) -> a));
        // Tasks are keyed by the capability they sit under. The parent context id
        // was a workstream row's UUID; a capability is an enum, so the parent is
        // now the capability name and grouping is a plain string key.
        Map<String, List<Task>> tasksByCapability = data.packageTasks()
                .stream()
                .filter(item -> item.getParentContextKey() != null)
                .collect(Collectors.groupingBy(Task::getParentContextKey));

        DependencyGraphValidator.GraphValidation graphValidation = dependencyGraphValidator.validate(dependencies);
        Integer planProgressPercent = progressCalculator.planProgress(services);
        boolean bigIdeaApproved = isBigIdeaApproved(plan.getBigIdeaJson());
        PlanningDashboardSnapshotResponse.CoordinationHandover coordinationHandover = planReadinessEvaluator.evaluate(
                new PlanReadinessEvaluator.PlanReadinessContext(
                        plan,
                        event,
                        understanding != null,
                        understanding != null
                                && understanding
                                        .status() == org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus.CONFIRMED,
                        understanding != null ? understanding.content() : null,
                        plan.getBigIdeaJson() != null && !plan.getBigIdeaJson().isBlank(),
                        bigIdeaApproved,
                        !packages.isEmpty() || !services.isEmpty(),
                        objectives,
                        services,
                        data.issues(),
                        packages,
                        data.packageDeliverables(),
                        data.packageTasks(),
                        data.approvals(),
                        dependencies,
                        risks,
                        graphValidation.valid(),
                        graphValidation.issues(),
                        planProgressPercent,
                        commercialGuardrailService.isConfirmed(eventId)));
        List<PlanningDashboardSnapshotResponse.DefinitionOfDoneItem> doneItems = planReadinessEvaluator
                .toDefinitionOfDoneItems(coordinationHandover);
        boolean canApprove = planReadinessEvaluator.canApprove(coordinationHandover);

        return new PlanningDashboardSnapshotResponse(
                new PlanningDashboardSnapshotResponse.PlanOverview(
                        plan.getId(),
                        eventId,
                        event != null ? event.getSlug() : null,
                        event != null ? event.getEventCode() : null,
                        data.createdByName(),
                        // Source the display name from the downstream event, like
                        // every other overview field — NOT from plan.eventName,
                        // which brief ingestion overwrites to the latest brief
                        // value on every upload. During a pending brief-drift name
                        // conflict the event deliberately holds the prior value
                        // (RECONCILE raises the conflict instead of overwriting),
                        // so plan.eventName would show the un-adopted new value and
                        // make the Open Questions decision card compare the brief
                        // against itself (both sides identical).
                        event != null ? event.getName() : plan.getEventName(),
                        plan.getCategory(),
                        plan.getPrimarySubtype(),
                        plan.getStatus(),
                        plan.getEventSummary(),
                        event != null ? event.getDescription() : null,
                        objectives.stream().map(PlanObjective::getText).toList(),
                        plan.getAudienceProfile(),
                        deserializeStringList(plan.getAudienceSegmentsJson()),
                        event != null ? event.getVenueName() : null,
                        event != null ? event.getVenueAddress() : null,
                        event != null ? event.getStartDate() : null,
                        event != null ? event.getEndDate() : null,
                        event != null ? event.getTimezone() : null,
                        event != null ? event.getAttendeeCount() : null,
                        event != null ? event.getPlanningBudget() : null,
                        event != null ? event.getCorporateClient() : null,
                        event != null ? event.getLeadPlannerName() : null,
                        event != null ? event.getLeadPlannerId() : null,
                        data.clientContacts().stream()
                                .map(contact -> new PlanningDashboardSnapshotResponse.ClientContactEntry(
                                        contact.getName(),
                                        contact.getEmail(),
                                        contact.getRole()))
                                .toList(),
                        event != null ? event.getPlanningDeadline() : null,
                        event != null ? event.getPlanningCurrency() : null,
                        plan.getCreatedAt(),
                        plan.getUpdatedAt(),
                        plan.getApprovedAt(),
                        planProgressPercent,
                        event != null && event.isConceptLocked(),
                        event != null ? event.getStageStatus(EventStage.COORDINATION) : StageStatus.NOT_STARTED),
                buildReadiness(planProgressPercent, canApprove),
                coordinationHandover,
                new PlanningDashboardSnapshotResponse.DefinitionOfDone(canApprove, doneItems),
                toCapabilityNodes(services, risks, teamMembersByUserId, tasksByCapability),
                new PlanningDashboardSnapshotResponse.PlanningServiceGraph(
                        services.stream().map(service -> toServiceNode(service, catalogBySlug, teamMembersById))
                                .toList()),
                new PlanningDashboardSnapshotResponse.PlanningDependencyGraph(
                        graphValidation.valid(), graphValidation.issues(),
                        dependencies.stream().map(this::toDependencyEdgeItem).toList()),
                new PlanningDashboardSnapshotResponse.PlanningRiskGraph(
                        risks.stream().map(this::toRiskNode).toList()),
                assumptions.stream().map(this::toPlannerAssumptionItem).toList());
    }

    private PlanningDashboardSnapshotResponse.Readiness buildReadiness(
            Integer planProgressPercent,
            boolean canApprove) {
        // Service lifecycle progress drives the dial, but cannot reach 100% until every
        // DoD
        // criterion is satisfied — prevents a misleading "100%" when big idea is
        // unapproved,
        // capabilities lack services, or open items are unresolved.
        int rawProgress = planProgressPercent != null ? planProgressPercent : 0;
        int progress = canApprove ? rawProgress : Math.min(rawProgress, 99);
        return new PlanningDashboardSnapshotResponse.Readiness(
                new PlanningDashboardSnapshotResponse.PhaseReadiness(
                        progress, statusFromScore(progress), List.of()),
                new PlanningDashboardSnapshotResponse.PhaseReadiness(
                        0, ReadinessStatus.NOT_READY, List.of()),
                new PlanningDashboardSnapshotResponse.PhaseReadiness(
                        0, ReadinessStatus.NOT_READY, List.of()));
    }

    /**
     * Builds the Master Plan's capability sections: one per heading that holds
     * any work, each carrying its services and its tasks as independent lists.
     *
     * <p>Sections are driven by {@link EventCapability}'s declaration order
     * rather than by what the services happen to contain, so the plan reads in
     * the same order as the budget page every time. A capability holding
     * neither services nor tasks is omitted; one holding only tasks is kept,
     * because that is Team &amp; Delivery working as designed rather than an
     * empty section.
     */
    private List<PlanningDashboardSnapshotResponse.CapabilityNode> toCapabilityNodes(
            List<ServiceRequirement> planServices,
            List<RiskItem> planRisks,
            Map<UUID, EventTeamMember> teamMembersByUserId,
            Map<String, List<Task>> tasksByCapability) {
        Map<String, CostCategory> categoriesByCode = costCategoryPort
                .findAssignableCostCategories(tenantContext.getOrganizationId()).stream()
                .collect(Collectors.toMap(CostCategory::getCode, category -> category, (a, b) -> a));

        List<PlanningDashboardSnapshotResponse.CapabilityNode> nodes = new java.util.ArrayList<>();
        for (EventCapability capability : EventCapability.values()) {
            List<ServiceRequirement> capServices = planServices.stream()
                    .filter(service -> service.getCapabilityType() == capability)
                    .toList();
            List<Task> capTasks = tasksByCapability.getOrDefault(capability.name(), List.of());
            if (capServices.isEmpty() && capTasks.isEmpty()) continue;

            Set<UUID> capServiceIds = capServices.stream()
                    .map(ServiceRequirement::getId).collect(Collectors.toSet());
            List<String> linkedRiskIds = planRisks.stream()
                    .filter(r -> deserializeStringList(r.getLinkedServiceIdsJson()).stream()
                            .anyMatch(id -> capServiceIds.contains(safeUuid(id))))
                    .map(r -> r.getId().toString())
                    .toList();
            Priority maxRiskImpact = planRisks.stream()
                    .filter(r -> linkedRiskIds.contains(r.getId().toString()))
                    .map(RiskItem::getImpact)
                    .max(java.util.Comparator.comparingInt(Enum::ordinal))
                    .orElse(null);

            // Name and blurb come from the chart of accounts so the Master Plan
            // heading and the Budget heading are literally the same string, and
            // a tenant renaming one renames both.
            CostCategory category = categoriesByCode.get(capability.name());

            nodes.add(new PlanningDashboardSnapshotResponse.CapabilityNode(
                    capability,
                    category != null ? category.getDisplayName() : capability.name(),
                    category != null ? category.getDescription() : null,
                    capServices.stream().map(ServiceRequirement::getServiceCode).toList(),
                    progressCalculator.capabilityProgress(capServices),
                    linkedRiskIds,
                    maxRiskImpact,
                    capTasks.stream()
                            .map(item -> toTaskItem(item, teamMembersByUserId))
                            .toList()));
        }
        return nodes;
    }

    /**
     * Maps the lifecycle-wide Task into the task shape consumed by Master
     * Plan, keeping assignee identity separate from the suggested role.
     */
    private PlanningDashboardSnapshotResponse.CapabilityTaskItem toTaskItem(
            Task item,
            Map<UUID, EventTeamMember> teamMembersByUserId) {
        return new PlanningDashboardSnapshotResponse.CapabilityTaskItem(
                item.getId(),
                item.getTitle(),
                item.getDescription(),
                item.getStatus(),
                item.getPriority(),
                item.getSourceType(),
                item.getSuggestedOwnerRole(),
                toTeamMemberRef(teamMembersByUserId.get(item.getAssignedTo())),
                item.getVersion());
    }

    private UUID safeUuid(String value) {
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private boolean isBigIdeaApproved(String bigIdeaJson) {
        if (bigIdeaJson == null || bigIdeaJson.isBlank())
            return false;
        try {
            JsonNode node = objectMapper.readTree(bigIdeaJson);
            return "APPROVED".equals(node.path("status").asString());
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Index the corporate catalog by slug, tolerating absence so non-corporate or
     * unregistered plans degrade to all-null timing fields.
     */
    private Map<String, EventCatalogEntry> resolveCatalogBySlug(CorporateEventPlan plan) {
        try {
            EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
            String subtype = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
            return EventPlanningCatalog.toEntries(catalog.capabilities(subtype)).stream()
                    .collect(Collectors.toMap(EventCatalogEntry::slug, entry -> entry, (a, b) -> a));
        } catch (RuntimeException ignored) {
            return Map.of();
        }
    }

    private PlanningDashboardSnapshotResponse.ServiceNode toServiceNode(
            ServiceRequirement service,
            Map<String, EventCatalogEntry> catalogBySlug,
            Map<UUID, EventTeamMember> teamMembersById) {
        EventCatalogEntry catalogEntry = service.getServiceCode() == null
                ? null
                : catalogBySlug.get(service.getServiceCode());
        PlanningPlanGeneration.ServiceDependenciesDef serviceDependencies = deserializeObject(
                service.getDependenciesJson(),
                PlanningPlanGeneration.ServiceDependenciesDef.class);
        return new PlanningDashboardSnapshotResponse.ServiceNode(
                service.getId(),
                service.getServiceCode(),
                service.getServiceName(),
                service.getCategory(),
                service.getStatus(),
                service.getLifecycleStatus(),
                service.getPriority(),
                service.getRequiredPhase(),
                service.getTiming(),
                service.getCapabilityType(),
                service.getDescription(),
                dependencyIds(serviceDependencies, service.getDependenciesJson()),
                deserializeObject(service.getSourceJson(), PlanningPlanGeneration.ServiceSourceDef.class),
                deserializeObject(service.getOwnerJson(), PlanningPlanGeneration.ServiceOwnerDef.class),
                deserializeObject(service.getProviderJson(), PlanningPlanGeneration.ServiceProviderDef.class),
                deserializeObject(service.getScopeJson(), PlanningPlanGeneration.ServiceScopeDef.class),
                deserializeList(
                        service.getRequirementsJson(),
                        PlanningPlanGeneration.ServiceRequirementDef.class),
                deserializeList(
                        service.getDeliverablesJson(),
                        PlanningPlanGeneration.ServiceDeliverableDef.class),
                deserializeStringList(service.getAcceptanceCriteriaJson()),
                deserializeObject(service.getTimingDetailsJson(), PlanningPlanGeneration.ServiceTimingDef.class),
                serviceDependencies,
                deserializeList(
                        service.getConstraintsJson(),
                        PlanningPlanGeneration.ServiceConstraintDef.class),
                deserializeStringList(service.getRiskIdsJson()),
                List.of(),
                deserializeStringList(service.getProgrammeItemIdsJson()),
                deserializeStringList(service.getMissingFieldIdsJson()),
                deserializeList(
                        service.getCoordinationRulesJson(),
                        PlanningPlanGeneration.ServiceCoordinationRuleDef.class),
                deserializeObject(service.getReadinessJson(), PlanningPlanGeneration.ServiceReadinessDef.class),
                deserializeObject(service.getLifecycleJson(), PlanningPlanGeneration.ServiceLifecycleDef.class),
                deserializeStringList(service.getValidationWarningsJson()),
                service.getRiskIfMissing(),
                service.getSuggestedOwnerRole(),
                progressCalculator.serviceProgress(service),
                catalogEntry != null ? catalogEntry.durationDays() : null,
                catalogEntry != null ? catalogEntry.finishByOffsetDays() : null,
                toTeamMemberRef(teamMembersById.get(service.getAssignedTeamMemberId())),
                service.getVersion(),
                null);
    }

    private PlanningDashboardSnapshotResponse.TeamMemberRef toTeamMemberRef(EventTeamMember m) {
        if (m == null)
            return null;
        String name = m.getName() != null ? m.getName() : "";
        String initials = name.isBlank() ? "?"
                : java.util.Arrays.stream(name.trim().split("\\s+"))
                        .limit(2)
                        .map(w -> String.valueOf(w.charAt(0)).toUpperCase())
                        .collect(Collectors.joining());
        return new PlanningDashboardSnapshotResponse.TeamMemberRef(
                m.getId(), m.getName(), m.getRole(), initials);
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
                edge.getPhase());
    }

    private PlanningDashboardSnapshotResponse.RiskNode toRiskNode(RiskItem risk) {
        return new PlanningDashboardSnapshotResponse.RiskNode(
                risk.getId(),
                risk.getRiskCode(),
                risk.getRisk(),
                risk.getLikelihood(),
                risk.getImpact(),
                risk.getMitigation(),
                deserializeStringList(risk.getLinkedServiceIdsJson()));
    }

    private PlanningDashboardSnapshotResponse.PlannerAssumptionItem toPlannerAssumptionItem(
            PlannerAssumption assumption) {
        return new PlanningDashboardSnapshotResponse.PlannerAssumptionItem(
                assumption.getId(),
                assumption.getAssumption(),
                assumption.getBasis(),
                assumption.isNeedsReview());
    }

    private List<String> deserializeStringList(String json) {
        if (json == null || json.isBlank())
            return List.of();
        try {
            return objectMapper.readValue(json,
                    objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private <T> T deserializeObject(String json, Class<T> type) {
        if (json == null || json.isBlank())
            return null;
        try {
            return objectMapper.readValue(json, type);
        } catch (Exception ignored) {
            return null;
        }
    }

    private <T> List<T> deserializeList(String json, Class<T> elementType) {
        if (json == null || json.isBlank())
            return List.of();
        try {
            return objectMapper.readValue(
                    json,
                    objectMapper.getTypeFactory().constructCollectionType(List.class, elementType));
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private List<String> dependencyIds(
            PlanningPlanGeneration.ServiceDependenciesDef serviceDependencies,
            String legacyDependenciesJson) {
        if (serviceDependencies == null)
            return deserializeStringList(legacyDependenciesJson);
        return serviceDependencies.dependsOn().stream()
                .map(PlanningPlanGeneration.ServiceDependencyRefDef::serviceId)
                .toList();
    }

    private ReadinessStatus statusFromScore(Integer score) {
        if (score == null || score < 40)
            return ReadinessStatus.NOT_READY;
        if (score < 70)
            return ReadinessStatus.PARTIALLY_READY;
        if (score < 90)
            return ReadinessStatus.READY_WITH_MINOR_GAPS;
        return ReadinessStatus.READY;
    }
}
