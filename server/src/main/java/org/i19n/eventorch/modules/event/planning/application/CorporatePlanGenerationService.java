package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanningServiceNormalizer;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanReadinessEvaluator;
import org.i19n.eventorch.modules.event.planning.application.exception.PlanNotReadyForApprovalException;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ServiceDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.WorkstreamDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.planning.domain.enums.*;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.domain.planning.*;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.planning.SystemRulePlanningIssueService;
import org.i19n.eventorch.modules.event.planning.application.port.CorporatePlanGenerationStore;
import org.i19n.eventorch.modules.event.planning.application.port.CostCategoryPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.shared.TenantContext;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * Application service that turns the locked Concept baseline into the first
 * Coordination workstream/service plan.
 *
 * This class owns the transaction because generation fetches the approved
 * Concept inputs, computes a deterministic catalog plan, persists multiple
 * planning aggregates, and marks which Concept baseline produced them.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CorporatePlanGenerationService {

    private static final String COORDINATION_CATALOG_VERSION = "corporate-event-catalog-v2";

    /**
     * Code prefix that marks a service row as authored by plan generation.
     *
     * Generation writes "service-venue"; the catalog modal writes the bare "venue";
     * a planner creating one by hand gets a random code like "AVSE-3F2A". Only the
     * prefixed form tells us generation created the row, which is what lets
     * regeneration flag its own stale output without touching anyone else's.
     */
    private static final String GENERATED_SERVICE_CODE_PREFIX = "service-";

    /**
     * Code prefix {@link #createDependencyEdge} gives a dependency a planner drew
     * by hand. Generation codes its own derived edges "upstream->downstream", so
     * this prefix is what keeps regeneration from pruning a planner's own graph.
     */
    private static final String PLANNER_DEPENDENCY_CODE_PREFIX = "DEP-";

    private final CorporatePlanGenerationStore generationStore;
    private final CostCategoryPort costCategoryPort;
    private final BriefUnderstandingService briefUnderstandingService;
    private final PlanningServiceNormalizer planningServiceNormalizer;
    private final EventPlanningCatalogRegistry catalogRegistry;
    private final PlanReadinessEvaluator planReadinessEvaluator;
    private final PlanningDashboardSnapshotService planningDashboardSnapshotService;
    private final SystemRulePlanningIssueService systemRulePlanningIssueService;
    private final EventCollaborationService collaborationService;
    private final EventTeamMemberPort teamMemberPort;
    private final WorkItemPort workItemPort;
    private final BudgetEstimateService budgetEstimateService;
    private final BudgetService budgetService;
    private final TenantContext tenantContext;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    /**
     * Generates Coordination workstreams and services from the current locked
     * Concept baseline.
     *
     * The same Concept lock timestamp and catalog version are treated as already
     * generated, so a refresh or repeated button click does not delete planner
     * edits and recreate the plan. A new Concept lock after amendment is allowed
     * to regenerate because it represents a new approved baseline.
     */
    @Transactional
    public PlanningPlanGeneration generatePlan(UUID planId) {
        proposeCoordinationPlan(planId);
        return commitCoordinationPlan(planId);
    }

    /**
     * Builds and stores a Coordination generation proposal without changing the
     * operational workstream, service, dependency, or risk rows.
     *
     * This is the preview/review step in the Concept → Coordination handoff: the
     * proposal is traceable to the locked Concept timestamp and can be committed
     * later by the same use case once the planner accepts it.
     */
    @Transactional
    public PlanningPlanGeneration proposeCoordinationPlan(UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        Event event = generationStore.findEventById(plan.getEventId())
                .orElseThrow(() -> new IllegalArgumentException("Event not found: " + plan.getEventId()));
        if (!event.isConceptLocked()) {
            throw new IllegalStateException(
                    "The current event concept must be client-approved and locked before the workstream and services plan can be generated.");
        }
        requireImportedBudget(plan);
        if (isAlreadyGeneratedForCurrentBaseline(plan, event)) {
            log.info("Skipping Coordination generation for plan {} because Concept baseline {} was already used.",
                    planId, event.getConceptLockedAt());
            return deterministicPreview(plan);
        }

        PlanningPlanGeneration proposal = buildCoordinationProposal(plan);
        plan.setCoordinationProposalFromConceptLockedAt(event.getConceptLockedAt());
        plan.setCoordinationProposedAt(Instant.now());
        plan.setCoordinationProposalCatalogVersion(COORDINATION_CATALOG_VERSION);
        plan.setCoordinationProposalJson(serialize(proposal));
        plan.setUpdatedAt(Instant.now());
        generationStore.savePlan(plan);
        return proposal;
    }

    /**
     * Loads the saved Coordination proposal for planner review without
     * regenerating it or touching operational rows.
     *
     * Returning empty means the proposal is missing or stale for the current
     * locked Concept baseline, so the caller should ask for a fresh proposal
     * before showing review/commit actions.
     */
    public Optional<PlanningPlanGeneration> currentCoordinationProposal(UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        Event event = generationStore.findEventById(plan.getEventId())
                .orElseThrow(() -> new IllegalArgumentException("Event not found: " + plan.getEventId()));
        if (!event.isConceptLocked()) {
            return Optional.empty();
        }
        return currentProposalForBaseline(plan, event);
    }

    /**
     * Summarizes whether the planner can generate, review, or commit a
     * Coordination proposal for the current locked Concept baseline.
     */
    public CoordinationProposalStatus coordinationProposalStatus(UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        Event event = generationStore.findEventById(plan.getEventId())
                .orElseThrow(() -> new IllegalArgumentException("Event not found: " + plan.getEventId()));
        boolean conceptLocked = event.isConceptLocked();
        boolean hasProposal = plan.getCoordinationProposalJson() != null
                && !plan.getCoordinationProposalJson().isBlank();
        boolean proposalCurrent = conceptLocked
                && hasProposal
                && plan.getCoordinationProposalFromConceptLockedAt() != null
                && plan.getCoordinationProposalFromConceptLockedAt().equals(event.getConceptLockedAt())
                && COORDINATION_CATALOG_VERSION.equals(plan.getCoordinationProposalCatalogVersion());
        boolean committedCurrent = conceptLocked && isAlreadyGeneratedForCurrentBaseline(plan, event);
        boolean workstreamsGenerated = !generationStore.findActiveWorkstreams(planId).isEmpty();
        boolean budgetChangedSinceGeneration = budgetChangedSince(plan);

        CoordinationProposalStatus.State state;
        String message;
        if (!conceptLocked) {
            state = CoordinationProposalStatus.State.NOT_READY;
            message = "Concept must be approved and locked before Coordination can be proposed.";
        } else if (committedCurrent) {
            state = CoordinationProposalStatus.State.COMMITTED;
            message = "The current Concept baseline has already been committed to Coordination.";
        } else if (proposalCurrent) {
            state = CoordinationProposalStatus.State.READY;
            message = "A Coordination proposal is ready for planner review.";
        } else if (hasProposal) {
            state = CoordinationProposalStatus.State.STALE;
            message = "The saved Coordination proposal no longer matches the current Concept baseline.";
        } else {
            state = CoordinationProposalStatus.State.NONE;
            message = "No Coordination proposal has been generated for the current Concept baseline.";
        }

        return new CoordinationProposalStatus(
                state,
                conceptLocked,
                hasProposal,
                proposalCurrent,
                committedCurrent,
                event.getConceptLockedAt(),
                plan.getCoordinationProposedAt(),
                plan.getCoordinationGeneratedAt(),
                hasProposal ? plan.getCoordinationProposalCatalogVersion() : plan.getCoordinationCatalogVersion(),
                workstreamsGenerated,
                budgetChangedSinceGeneration,
                message);
    }

    /**
     * Whether the budget has moved since the lanes were generated.
     *
     * <p>Compares the most recent budget-line change against the moment
     * Coordination was committed. Generation reads the budget lines to decide
     * which services exist, so a line added, re-costed, or removed afterwards
     * means the committed plan no longer reflects the money it was built from.
     *
     * <p>Deliberately a timestamp comparison rather than a stored snapshot or
     * hash: it costs one query the page already needs, and it cannot drift out
     * of agreement with the rows themselves the way a cached digest would.
     * Answers false before anything is generated — there is nothing to be stale
     * relative to, and the entry prompt handles that case on its own.
     */
    private boolean budgetChangedSince(CorporateEventPlan plan) {
        Instant generatedAt = plan.getCoordinationGeneratedAt();
        if (generatedAt == null || plan.getEventId() == null) {
            return false;
        }
        return approvedBudgetLines(plan).stream()
                .map(line -> line.getUpdatedAt() != null ? line.getUpdatedAt() : line.getCreatedAt())
                .filter(java.util.Objects::nonNull)
                .anyMatch(changedAt -> changedAt.isAfter(generatedAt));
    }

    /**
     * Materializes the reviewed Coordination proposal into durable workstreams,
     * services, dependency edges, objectives, and risks.
     *
     * If no proposal has been saved yet, the service creates one first so the
     * legacy generate endpoint still behaves as a one-click commit while newer UI
     * flows can call proposal and commit separately.
     */
    @Transactional
    public PlanningPlanGeneration commitCoordinationPlan(UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        Event event = generationStore.findEventById(plan.getEventId())
                .orElseThrow(() -> new IllegalArgumentException("Event not found: " + plan.getEventId()));
        if (!event.isConceptLocked()) {
            throw new IllegalStateException(
                    "The current event concept must be client-approved and locked before the workstream and services plan can be generated.");
        }
        requireImportedBudget(plan);
        if (isAlreadyGeneratedForCurrentBaseline(plan, event)) {
            log.info("Skipping Coordination commit for plan {} because Concept baseline {} was already committed.",
                    planId, event.getConceptLockedAt());
            return deterministicPreview(plan);
        }

        PlanningPlanGeneration generatedPlan = currentProposalForBaseline(plan, event)
                .orElseGet(() -> proposeCoordinationPlan(planId));
        CorporateEventNormalization normalization = briefUnderstandingService
                .currentDraftNormalization(planId)
                .orElse(null);

        persistObjectives(planId, generatedPlan.objectives());
        List<PlanningPlanGeneration.DependencyDef> dependencyDefs = generatedPlan.dependencies().isEmpty()
                ? deriveServiceDependencyEdges(generatedPlan.effectiveServices())
                : generatedPlan.dependencies();

        Map<String, Workstream> persistedWorkstreams = persistWorkstreams(planId, generatedPlan.workstreams());
        persistResponsibilities(plan, generatedPlan.workstreams(), persistedWorkstreams);
        persistServiceRequirements(planId, generatedPlan.effectiveServices());
        persistDependencyEdges(planId, dependencyDefs);
        persistRiskItems(planId, generatedPlan.risks());
        systemRulePlanningIssueService.syncFromNormalization(plan.getEventId(), normalization);
        syncEventServiceCount(plan.getEventId(), generatedPlan.effectiveServices().size());

        plan.setCoordinationGeneratedFromConceptLockedAt(event.getConceptLockedAt());
        plan.setCoordinationGeneratedAt(Instant.now());
        plan.setCoordinationCatalogVersion(COORDINATION_CATALOG_VERSION);
        plan.setEventSummary(generatedPlan.eventSummary());
        if (plan.getAudienceProfile() == null && generatedPlan.audienceProfile() != null) {
            plan.setAudienceProfile(generatedPlan.audienceProfile());
        }
        if (generatedPlan.readinessScores() != null) {
            plan.setPlanningReadinessScore(
                    generatedPlan.readinessScores().planning() != null
                            ? generatedPlan.readinessScores().planning().score()
                            : null);
            plan.setCoordinationReadinessScore(
                    generatedPlan.readinessScores().coordination() != null
                            ? generatedPlan.readinessScores().coordination().score()
                            : null);
            plan.setExecutionReadinessScore(
                    generatedPlan.readinessScores().execution() != null
                            ? generatedPlan.readinessScores().execution().score()
                            : null);
        }
        plan.setStatus(EventPlanStatus.PLANNING_READY);
        plan.setUpdatedAt(Instant.now());
        generationStore.savePlan(plan);

        return generatedPlan;
    }

    /**
     * Recreates the deterministic proposal from the approved Concept baseline.
     * Keeping this in one helper prevents preview and commit from drifting.
     */
    private PlanningPlanGeneration buildCoordinationProposal(CorporateEventPlan plan) {
        CorporateEventNormalization normalization = briefUnderstandingService
                .currentDraftNormalization(plan.getId())
                .orElse(null);
        CorporateEventClassification classification = new CorporateEventClassification(
                plan.getCategory(),
                plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null,
                deserializeList(plan.getSecondarySubtypes(), String.class),
                plan.getClassificationConfidence(),
                plan.getClassificationReason(),
                true, null);

        List<EventCatalogEntry> baseline = budgetScopedBaseline(plan);

        // Deterministic generation: plan structure comes from the corporate catalog.
        // AI is used upstream for brief extraction/normalization, never to author the
        // executable Coordination structure directly.
        PlanningPlanGeneration generatedPlan = deterministicPlanGeneration(plan, classification, normalization);
        generatedPlan = enrichObjectivesFromNormalization(generatedPlan, normalization);
        generatedPlan = enrichFromBigIdea(generatedPlan, plan.getBigIdeaJson());
        generatedPlan = planningServiceNormalizer.mergeWithCatalog(generatedPlan, baseline);
        generatedPlan = planningServiceNormalizer.normalize(generatedPlan);
        return reconcileCatalogAndConceptProposal(generatedPlan);
    }

    /**
     * Reads the saved proposal only when it still matches the current locked
     * Concept baseline and catalog version. Stale proposals must be regenerated
     * instead of committed against a changed Concept.
     */
    private Optional<PlanningPlanGeneration> currentProposalForBaseline(CorporateEventPlan plan, Event event) {
        if (plan.getCoordinationProposalJson() == null
                || plan.getCoordinationProposalFromConceptLockedAt() == null
                || !plan.getCoordinationProposalFromConceptLockedAt().equals(event.getConceptLockedAt())
                || !COORDINATION_CATALOG_VERSION.equals(plan.getCoordinationProposalCatalogVersion())) {
            return Optional.empty();
        }
        return deserializeProposal(plan.getCoordinationProposalJson());
    }

    /**
     * Checks whether persisted Coordination records already came from the same
     * locked Concept baseline and catalog. This is the idempotency guard for the
     * generation use case.
     */
    private boolean isAlreadyGeneratedForCurrentBaseline(CorporateEventPlan plan, Event event) {
        return plan.getCoordinationGeneratedFromConceptLockedAt() != null
                && plan.getCoordinationGeneratedFromConceptLockedAt().equals(event.getConceptLockedAt())
                && COORDINATION_CATALOG_VERSION.equals(plan.getCoordinationCatalogVersion());
    }

    /**
     * Rebuilds the deterministic response shape without touching persistence.
     * The UI/API caller still receives a generation-shaped payload, while the
     * existing planner-reviewed workstreams and services remain intact.
     */
    private PlanningPlanGeneration deterministicPreview(CorporateEventPlan plan) {
        CorporateEventNormalization normalization = briefUnderstandingService
                .currentDraftNormalization(plan.getId())
                .orElse(null);
        CorporateEventClassification classification = new CorporateEventClassification(
                plan.getCategory(),
                plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null,
                deserializeList(plan.getSecondarySubtypes(), String.class),
                plan.getClassificationConfidence(),
                plan.getClassificationReason(),
                true, null);
        PlanningPlanGeneration generatedPlan = deterministicPlanGeneration(plan, classification, normalization);
        generatedPlan = enrichObjectivesFromNormalization(generatedPlan, normalization);
        generatedPlan = enrichFromBigIdea(generatedPlan, plan.getBigIdeaJson());
        List<EventCatalogEntry> baseline = budgetScopedBaseline(plan);
        generatedPlan = planningServiceNormalizer.mergeWithCatalog(generatedPlan, baseline);
        generatedPlan = planningServiceNormalizer.normalize(generatedPlan);
        return reconcileCatalogAndConceptProposal(generatedPlan);
    }

    @Transactional
    public CorporateEventPlan approvePlan(UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        if (plan.getStatus() != EventPlanStatus.PLANNING_READY) {
            throw new IllegalStateException(
                    "Plan must be in PLANNING_READY status to approve. Current: " + plan.getStatus());
        }

        var readiness = planningDashboardSnapshotService.getByPlanId(planId).coordinationHandover();
        if (!planReadinessEvaluator.canApprove(readiness)) {
            throw new PlanNotReadyForApprovalException(planReadinessEvaluator.incompleteLabels(readiness));
        }

        plan.setStatus(EventPlanStatus.PLANNING_APPROVED);
        plan.setApprovedAt(Instant.now());
        plan.setUpdatedAt(Instant.now());
        generationStore.savePlan(plan);

        return plan;
    }

    public CorporateEventPlan getPlanEntity(UUID planId) {
        return generationStore.findPlanById(planId).orElse(null);
    }

    /**
     * Lists corporate catalog workstream templates for Master Plan.
     *
     * A catalog lane may contain internal responsibilities, external services,
     * or both. Keeping all three shapes visible here lets Master Plan own the
     * complete delivery structure without forcing internal work into Services.
     */
    public org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogListResponse getAvailableWorkstreams(
            UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;

        Map<String, Workstream> existingByCode = generationStore.findActiveWorkstreams(planId).stream()
                .filter(workstream -> workstream.getWorkstreamCode() != null)
                .collect(java.util.stream.Collectors.toMap(
                        workstream -> catalogWorkstreamSlug(workstream.getWorkstreamCode()),
                        workstream -> workstream,
                        (first, ignored) -> first));
        List<ServiceRequirement> services = generationStore.findActiveServices(planId);

        List<org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogEntryResponse> entries = catalogRegistry
                .forEventType(EventType.CORPORATE_EVENT).workstreams(subtypeName).stream()
                .map(workstream -> {
                    int responsibilityCount = workstream.responsibilities().size();
                    int externalServiceCount = workstream.services().size();
                    int activeServiceCount = (int) services.stream()
                            .filter(service -> service.getWorkstreamId() != null)
                            .filter(service -> workstream.slug()
                                    .equals(catalogWorkstreamSlug(service.getWorkstreamId())))
                            .count();
                    return new org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogEntryResponse(
                            workstream.slug(),
                            workstream.displayName(),
                            workstream.description(),
                            workstream.defaultOwnerRole(),
                            workstream.defaultPriority().name(),
                            responsibilityCount,
                            externalServiceCount,
                            activeServiceCount,
                            existingByCode.containsKey(workstream.slug()));
                })
                .toList();
        return new org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogListResponse(entries);
    }

    /**
     * Adds a catalog delivery lane and its internal responsibilities to Master
     * Plan without bulk-adding external services.
     *
     * Responsibilities are part of the event team's accountability template,
     * while provider services remain an explicit choice made from Services.
     */
    @Transactional
    public Workstream addCatalogWorkstream(UUID planId, String workstreamSlug) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }
        if (workstreamSlug == null || workstreamSlug.isBlank()) {
            throw new IllegalArgumentException("Workstream slug is required.");
        }

        String catalogSlug = catalogWorkstreamSlug(workstreamSlug);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        WorkstreamDefinition catalogWorkstream = catalogRegistry.forEventType(EventType.CORPORATE_EVENT)
                .workstreams(subtypeName).stream()
                .filter(workstream -> catalogSlug.equals(workstream.slug()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Catalog workstream not found: " + catalogSlug));

        Workstream savedWorkstream;
        Optional<Workstream> existing = generationStore.findWorkstreamsByPlanId(planId).stream()
                .filter(workstream -> workstream.getWorkstreamCode() != null)
                .filter(workstream -> catalogSlug.equals(catalogWorkstreamSlug(workstream.getWorkstreamCode())))
                .findFirst();
        if (existing.isPresent()) {
            savedWorkstream = existing.get();
            if (savedWorkstream.isArchived()) {
                savedWorkstream.setArchived(false);
                savedWorkstream.setUpdatedAt(Instant.now());
                savedWorkstream = generationStore.saveWorkstream(savedWorkstream);
            }
        } else {
            Workstream workstream = new Workstream();
            workstream.setId(UUID.randomUUID());
            workstream.setPlanId(planId);
            workstream.setName(catalogWorkstream.displayName());
            workstream.setWorkstreamCode(catalogWorkstream.slug());
            workstream.setDescription(catalogWorkstream.description());
            workstream.setOwnerRole(catalogWorkstream.defaultOwnerRole());
            workstream.setPriority(catalogWorkstream.defaultPriority());
            workstream.setArchived(false);
            workstream.setCreatedAt(Instant.now());
            workstream.setUpdatedAt(Instant.now());
            savedWorkstream = generationStore.saveWorkstream(workstream);
        }

        synchronizeCatalogResponsibilities(plan, savedWorkstream, catalogWorkstream);
        return savedWorkstream;
    }

    /**
     * Seeds the internal accountability template for one catalog workstream.
     *
     * Stable context IDs make the operation idempotent, so reactivating or
     * repairing a lane refreshes its generated responsibilities without
     * duplicating them or overwriting planner assignment and progress.
     */
    private void synchronizeCatalogResponsibilities(
            CorporateEventPlan plan,
            Workstream workstream,
            WorkstreamDefinition definition) {
        UUID organizationId = tenantContext.getOrganizationId();
        for (var responsibility : definition.responsibilities()) {
            UUID contextId = UUID.nameUUIDFromBytes(
                    (plan.getId() + ":" + definition.slug() + ":" + responsibility.slug())
                            .getBytes(StandardCharsets.UTF_8));
            WorkItem existing = workItemPort
                    .findByOrganizationIdAndContextTypeAndContextId(
                            organizationId,
                            "WORKSTREAM_RESPONSIBILITY",
                            contextId)
                    .orElse(null);
            collaborationService.synchronizeWorkItem(
                    new EventCollaborationService.WorkItemProjection(
                            organizationId,
                            plan.getEventId(),
                            "WORKSTREAM_RESPONSIBILITY",
                            contextId,
                            "WORKSTREAM",
                            workstream.getId(),
                            "RESPONSIBILITY",
                            "COORDINATION",
                            responsibility.title(),
                            responsibility.description(),
                            existing != null ? existing.getStatus() : "OPEN",
                            responsibility.priority().name(),
                            existing != null ? existing.getAssignedTo() : null,
                            existing != null ? existing.getReportedBy() : tenantContext.getUserId(),
                            existing != null ? existing.getDueDate() : null,
                            existing != null ? existing.getCompletedAt() : null,
                            nonBlank(responsibility.sourceType(), "INFERRED"),
                            nonBlank(responsibility.suggestedOwnerRole(), definition.defaultOwnerRole())));
        }
    }

    public org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogResponse getAvailableWorkstreamServices(
            UUID planId, String workstreamSlug) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        Workstream workstream = requireActiveWorkstream(planId, workstreamSlug);
        String canonicalWorkstreamCode = workstream.getWorkstreamCode();
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;

        // workstreamSlug is the normalizer code, e.g.
        // "workstream-budget-financial-control".
        // Catalog entries use the raw slug, e.g. "budget-financial-control".
        String catalogSlug = catalogWorkstreamSlug(canonicalWorkstreamCode);

        // ── Catalog entries for this workstream
        // ─────────────────────────────────────────
        var catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        var catalogEntries = catalog.workstreams(subtypeName).stream()
                .filter(catalogWorkstream -> catalogSlug.equals(catalogWorkstream.slug()))
                .flatMap(catalogWorkstream -> EventPlanningCatalog.toEntries(List.of(catalogWorkstream)).stream())
                .toList();

        Set<String> catalogSlugs = catalogEntries.stream()
                .map(org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry::slug)
                .collect(java.util.stream.Collectors.toSet());

        // ── All DB service requirements for this workstream
        // ─────────────────────────────
        List<ServiceRequirement> wsDbServices = generationStore.findServicesForCatalog(planId).stream()
                .filter(s -> canonicalWorkstreamCode.equals(s.getWorkstreamId()) && s.getServiceCode() != null)
                .toList();

        // Match each DB service to a catalog slug.
        // Plan-generated services store serviceCode with "service-" prefix;
        // catalog-added use raw slug.
        // Track: which catalog slugs are active, and which DB rows were matched to the
        // catalog.
        Map<String, Boolean> catalogSlugActiveState = new HashMap<>();
        Set<java.util.UUID> matchedDbIds = new HashSet<>();
        for (ServiceRequirement s : wsDbServices) {
            String code = s.getServiceCode();
            String raw = code.startsWith("service-") ? code.substring("service-".length()) : code;
            String matchedSlug = catalogSlugs.contains(code) ? code
                    : catalogSlugs.contains(raw) ? raw
                            : null;
            if (matchedSlug != null) {
                // If multiple DB rows match the same catalog slug, active wins over inactive.
                catalogSlugActiveState.merge(matchedSlug, s.isActive(), Boolean::logicalOr);
                matchedDbIds.add(s.getId());
            }
        }

        // ── Build unified response
        // ───────────────────────────────────────────────────────
        var responseServices = new java.util.ArrayList<org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogServiceResponse>();

        // 1. Catalog entries — active state comes from DB row if one exists, else
        // inactive.
        for (var e : catalogEntries) {
            boolean active = catalogSlugActiveState.getOrDefault(e.slug(), false);
            responseServices
                    .add(new org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogServiceResponse(
                            e.slug(), e.displayName(), e.category().name(),
                            e.defaultPriority().name(), e.defaultOwnerRole(), e.riskIfMissing(),
                            active, false));
        }

        // 2. Non-catalog DB services (plan-generated or user-created).
        // Show with their actual active flag so the toggle persists across modal opens.
        for (ServiceRequirement s : wsDbServices) {
            if (!matchedDbIds.contains(s.getId())) {
                responseServices.add(
                        new org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogServiceResponse(
                                s.getServiceCode(), s.getServiceName(),
                                s.getCategory() != null ? s.getCategory() : "OTHER",
                                s.getPriority() != null ? s.getPriority().name() : "MEDIUM",
                                s.getSuggestedOwnerRole(), s.getRiskIfMissing(),
                                s.isActive(), true));
            }
        }

        return new org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogResponse(responseServices);
    }

    /**
     * Adds a single catalog service to a workstream. Uses all catalog defaults so
     * the service is
     * immediately meaningful rather than a blank skeleton. Status starts as
     * NEEDS_REVIEW so the
     * planner knows it needs scoping.
     */
    @Transactional
    public ServiceRequirement addCatalogService(UUID planId, String workstreamSlug, String serviceSlug) {
        CorporateEventPlan plan = requireEditablePlan(planId);
        Workstream workstream = requireActiveWorkstream(planId, workstreamSlug);
        String canonicalWorkstreamCode = workstream.getWorkstreamCode();
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;

        String catalogSlug = catalogWorkstreamSlug(canonicalWorkstreamCode);

        // If a row already exists (e.g. previously deactivated), just flip it back on.
        Optional<ServiceRequirement> existing = findBySlugBothForms(planId, canonicalWorkstreamCode, serviceSlug);
        if (existing.isPresent()) {
            ServiceRequirement sr = existing.get();
            sr.setActive(true);
            sr.setUpdatedAt(Instant.now());
            return generationStore.saveService(sr);
        }

        WorkstreamDefinition catalogWorkstream = catalogRegistry.forEventType(EventType.CORPORATE_EVENT)
                .workstreams(subtypeName).stream()
                .filter(candidateWorkstream -> catalogSlug.equals(candidateWorkstream.slug()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Catalog workstream not found: " + catalogSlug));
        ServiceDefinition service = catalogWorkstream.services().stream()
                .filter(candidate -> serviceSlug.equals(candidate.slug()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Catalog service not found: " + serviceSlug + " in " +
                                "workstream " + catalogSlug));

        ServiceRequirement sr = new ServiceRequirement();
        sr.setId(UUID.randomUUID());
        sr.setPlanId(planId);
        sr.setServiceName(service.displayName());
        sr.setServiceCode(service.slug());
        sr.setCategory(service.category().name());
        sr.setStatus(ServiceRequirementStatus.NEEDS_REVIEW);
        sr.setPriority(service.defaultPriority());
        sr.setRequiredPhase(service.requiredPhase());
        sr.setTiming(service.defaultTiming());
        sr.setWorkstreamId(canonicalWorkstreamCode);
        sr.setSuggestedOwnerRole(service.defaultOwnerRole());
        sr.setRiskIfMissing(service.riskIfMissing());
        sr.setActive(true);
        sr.setCreatedAt(Instant.now());
        sr.setUpdatedAt(Instant.now());
        return generationStore.saveService(sr);
    }

    @Transactional
    public void removeCatalogService(UUID planId, String workstreamSlug, String serviceSlug) {
        requireEditablePlan(planId);
        Workstream workstream = requireActiveWorkstream(planId, workstreamSlug);
        // Set active=false so the service stays visible in the modal as inactive (never
        // delete).
        findBySlugBothForms(planId, workstream.getWorkstreamCode(), serviceSlug).ifPresent(sr -> {
            sr.setActive(false);
            sr.setUpdatedAt(Instant.now());
            generationStore.saveService(sr);
        });
    }

    private Optional<ServiceRequirement> findBySlugBothForms(
            UUID planId, String workstreamSlug, String serviceSlug) {
        Optional<ServiceRequirement> sr = generationStore
                .findServiceByPlanWorkstreamAndCode(planId, workstreamSlug, serviceSlug);
        if (sr.isEmpty()) {
            sr = generationStore
                    .findServiceByPlanWorkstreamAndCode(planId, workstreamSlug, "service-" + serviceSlug);
        }
        return sr;
    }

    /**
     * Normalizes old generated IDs such as "workstream-venue-and-space" back to
     * the catalog slug used by the corporate catalog.
     */
    private String catalogWorkstreamSlug(String workstreamSlug) {
        return workstreamSlug.startsWith("workstream-")
                ? workstreamSlug.substring("workstream-".length())
                : workstreamSlug;
    }

    /**
     * Normalizes a service code back to its bare catalog slug.
     *
     * The same service can be stored under two codes: generation writes
     * "service-venue", while a planner adding it from the catalog modal writes the
     * raw "venue". Both name one service, so regeneration must treat them as the
     * same row or it would create a duplicate alongside the planner's copy. This is
     * the service-side twin of {@link #catalogWorkstreamSlug}, and it matches the
     * both-forms lookup {@link #findBySlugBothForms} already relies on.
     */
    private String catalogServiceSlug(String serviceCode) {
        if (serviceCode == null) {
            return null;
        }
        return serviceCode.startsWith(GENERATED_SERVICE_CODE_PREFIX)
                ? serviceCode.substring(GENERATED_SERVICE_CODE_PREFIX.length())
                : serviceCode;
    }

    /** Rejects planner changes after the Coordination plan has been approved. */
    private CorporateEventPlan requireEditablePlan(UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }
        return plan;
    }

    /**
     * Resolves a service's parent through the Master Plan instead of accepting
     * an arbitrary workstream code from an HTTP request.
     */
    private Workstream requireActiveWorkstream(UUID planId, String workstreamCode) {
        if (workstreamCode == null || workstreamCode.isBlank()) {
            throw new IllegalArgumentException(
                    "An external service must belong to a Master Plan workstream.");
        }
        return generationStore.findActiveWorkstreams(planId).stream()
                .filter(workstream -> workstream.getWorkstreamCode() != null)
                .filter(workstream -> workstream.getWorkstreamCode().equals(workstreamCode))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Active Master Plan workstream not found: " + workstreamCode));
    }

    public List<Workstream> getWorkstreams(UUID planId) {
        return generationStore.findActiveWorkstreams(planId);
    }

    /**
     * Creates a planner-owned accountable delivery lane outside the catalog.
     * Services and internal responsibilities can later be attached through
     * their own workflows without changing what the workstream itself means.
     */
    @Transactional
    public Workstream createWorkstream(
            UUID planId,
            String name,
            String description,
            String ownerRole,
            Priority priority,
            UUID leadTeamMemberId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Workstream name is required.");
        }

        Workstream workstream = new Workstream();
        workstream.setId(UUID.randomUUID());
        workstream.setPlanId(planId);
        workstream.setName(name.strip());
        workstream.setWorkstreamCode(uniqueWorkstreamCode(planId, name));
        workstream.setDescription(description == null || description.isBlank() ? null : description.strip());
        workstream.setOwnerRole(ownerRole == null || ownerRole.isBlank() ? null : ownerRole.strip());
        workstream.setPriority(priority != null ? priority : Priority.MEDIUM);
        workstream.setLeadTeamMemberId(leadTeamMemberId);
        workstream.setArchived(false);
        workstream.setCreatedAt(Instant.now());
        workstream.setUpdatedAt(Instant.now());
        Workstream saved = generationStore.saveWorkstream(workstream);
        if (leadTeamMemberId != null) {
            notifyWorkstreamLeadAssigned(saved, leadTeamMemberId);
        }
        return saved;
    }

    /**
     * Generates a unique human-readable workstream code for planner-created
     * lanes. The DB uniqueness constraint includes archived rows, so all
     * workstreams for the plan are checked.
     */
    private String uniqueWorkstreamCode(UUID planId, String name) {
        String base = normalizeKey(name);
        if (base == null || base.isBlank()) {
            base = "workstream";
        }
        Set<String> existing = new HashSet<>();
        for (Workstream workstream : generationStore.findWorkstreamsByPlanId(planId)) {
            if (workstream.getWorkstreamCode() != null) {
                existing.add(workstream.getWorkstreamCode());
            }
        }
        String candidate = base;
        int suffix = 2;
        while (existing.contains(candidate)) {
            candidate = base + "-" + suffix;
            suffix++;
        }
        return candidate;
    }

    @Transactional
    public void archiveWorkstream(UUID planId, UUID workstreamId, UUID moveToWorkstreamId) {
        Workstream workstream = generationStore.findWorkstreamById(workstreamId)
                .orElseThrow(() -> new IllegalArgumentException("Workstream not " +
                        "found: " + workstreamId));
        if (!planId.equals(workstream.getPlanId())) {
            throw new IllegalArgumentException("Workstream does not belong to plan: " + planId);
        }

        String targetCode = null;
        Workstream targetWorkstream = null;
        if (moveToWorkstreamId != null) {
            Workstream target = generationStore.findWorkstreamById(moveToWorkstreamId)
                    .orElseThrow(() -> new IllegalArgumentException("Target " +
                            "workstream not found: " + moveToWorkstreamId));
            if (!planId.equals(target.getPlanId())) {
                throw new IllegalArgumentException("Target workstream does not belong to plan: " + planId);
            }
            targetCode = target.getWorkstreamCode();
            targetWorkstream = target;
        }

        List<ServiceRequirement> services = generationStore.findActiveServices(planId).stream()
                .filter(s -> workstream.getWorkstreamCode().equals(s.getWorkstreamId()))
                .toList();

        for (ServiceRequirement service : services) {
            service.setWorkstreamId(targetCode);
        }
        generationStore.saveServices(services);

        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        List<WorkItem> responsibilities = workItemPort.findByOrganizationIdAndEventIdAndContextType(
                tenantContext.getOrganizationId(),
                plan.getEventId(),
                "WORKSTREAM_RESPONSIBILITY")
                .stream()
                .filter(item -> workstreamId.equals(item.getParentContextId()))
                .toList();
        for (var responsibility : responsibilities) {
            if (targetWorkstream != null) {
                responsibility.setParentContextId(targetWorkstream.getId());
                workItemPort.saveWorkItem(responsibility);
            } else {
                workItemPort.deleteWorkItem(responsibility);
            }
        }

        workstream.setArchived(true);
        generationStore.saveWorkstream(workstream);
    }

    @Transactional
    public Workstream updateWorkstream(UUID planId, UUID workstreamId, String name, String description,
            String ownerRole, UUID leadTeamMemberId) {
        Workstream workstream = generationStore.findWorkstreamById(workstreamId)
                .orElseThrow(() -> new IllegalArgumentException("Workstream not " +
                        "found: " + workstreamId));
        if (!planId.equals(workstream.getPlanId())) {
            throw new IllegalArgumentException("Workstream does not belong to plan: " + planId);
        }
        if (name != null && !name.isBlank())
            workstream.setName(name.strip());
        if (description != null)
            workstream.setDescription(description.isBlank() ? null : description.strip());
        if (ownerRole != null)
            workstream.setOwnerRole(ownerRole.isBlank() ? null : ownerRole.strip());
        UUID previousLead = workstream.getLeadTeamMemberId();
        workstream.setLeadTeamMemberId(leadTeamMemberId);
        Workstream saved = generationStore.saveWorkstream(workstream);
        if (leadTeamMemberId != null && !leadTeamMemberId.equals(previousLead)) {
            notifyWorkstreamLeadAssigned(saved, leadTeamMemberId);
        }
        return saved;
    }

    /**
     * Workstream-lead assignment is an accountability change: it reaches the
     * activity feed and the new lead's notifications, like service assignment.
     */
    private void notifyWorkstreamLeadAssigned(Workstream workstream, UUID teamMemberId) {
        CorporateEventPlan plan = generationStore.findPlanById(workstream.getPlanId()).orElse(null);
        if (plan == null || plan.getEventId() == null)
            return;
        Event event = generationStore.findEventById(plan.getEventId()).orElse(null);
        if (event == null)
            return;
        EventTeamMember member = teamMemberPort
                .findTeamMemberByIdAndEventId(teamMemberId, event.getId())
                .orElse(null);
        if (member == null)
            return;

        UUID actorId = tenantContext.getUserId();
        collaborationService.trackActivity(
                event.getOrganizationId(),
                event.getId(),
                "WORKSTREAM_LEAD_ASSIGNED",
                "WORKSTREAM",
                workstream.getId(),
                actorId,
                member.getName() + " assigned to lead " + workstream.getName(),
                null);
        collaborationService.notifyUser(
                event,
                member.getUserId(),
                actorId,
                "WORKSTREAM_ASSIGNED",
                "Workstream assigned to you",
                workstream.getName(),
                "WORKSTREAM",
                workstream.getId());
    }

    public List<ServiceRequirement> getServiceRequirements(UUID planId) {
        return generationStore.findActiveServices(planId);
    }

    private void syncEventServiceCount(UUID eventId, int serviceCount) {
        if (eventId == null)
            return;
        Event event = generationStore.findEventById(eventId).orElse(null);
        if (event == null)
            return;
        event.setTotalServices(serviceCount);
        generationStore.saveEvent(event);
    }

    @Transactional
    public ServiceRequirement updateServiceRequirementTiming(UUID serviceRequirementId, ServiceTiming timing) {
        ServiceRequirement requirement = generationStore.findServiceById(serviceRequirementId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Service requirement not found: " + serviceRequirementId));
        requireEditablePlan(requirement.getPlanId());
        requirement.setTiming(timing);
        requirement.setUpdatedAt(Instant.now());
        return generationStore.saveService(requirement);
    }

    @Transactional
    public ServiceRequirement updateServiceRequirementFields(
            UUID serviceRequirementId, Map<String, Object> fields) {
        ServiceRequirement sr = generationStore.findServiceById(serviceRequirementId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Service requirement not found: " + serviceRequirementId));
        requireEditablePlan(sr.getPlanId());

        Object expectedVersion = fields.remove("expectedVersion");
        if (expectedVersion != null
                && sr.getVersion() != Long.parseLong(expectedVersion.toString())) {
            throw new org.springframework.dao.OptimisticLockingFailureException(
                    "This service was just changed by someone else. Refresh to see the latest version, then retry your change.");
        }

        for (var entry : fields.entrySet()) {
            switch (entry.getKey()) {
                case "serviceName" -> setIfString(sr::setServiceName, entry.getValue());
                case "category" -> setIfString(sr::setCategory, entry.getValue());
                case "description" -> setNullableString(sr::setDescription, entry.getValue());
                case "workstreamId" -> {
                    Workstream workstream = requireActiveWorkstream(
                            sr.getPlanId(),
                            entry.getValue() == null ? null : entry.getValue().toString());
                    sr.setWorkstreamId(workstream.getWorkstreamCode());
                }
                case "riskIfMissing" -> setNullableString(sr::setRiskIfMissing, entry.getValue());
                case "suggestedOwnerRole" -> setNullableString(sr::setSuggestedOwnerRole, entry.getValue());
                case "status" -> setIfEnum(sr::setStatus, entry.getValue(), ServiceRequirementStatus.class);
                case "priority" -> setIfEnum(sr::setPriority, entry.getValue(), Priority.class);
                case "requiredPhase" -> setIfEnum(sr::setRequiredPhase, entry.getValue(), PhaseScope.class);
                case "timing" -> setIfEnum(sr::setTiming, entry.getValue(), ServiceTiming.class);
                case "scope" -> sr.setScopeJson(serialize(entry.getValue()));
                case "owner" -> sr.setOwnerJson(serialize(entry.getValue()));
                case "provider" -> sr.setProviderJson(serialize(entry.getValue()));
                case "requirements" -> sr.setRequirementsJson(serialize(entry.getValue()));
                case "deliverables" -> sr.setDeliverablesJson(serialize(entry.getValue()));
                case "acceptanceCriteria" -> sr.setAcceptanceCriteriaJson(serialize(entry.getValue()));
                case "timingDetails" -> sr.setTimingDetailsJson(serialize(entry.getValue()));
                case "serviceDependencies" -> sr.setDependenciesJson(serialize(entry.getValue()));
                case "programmeItemIds" -> sr.setProgrammeItemIdsJson(serialize(entry.getValue()));
                case "constraints" -> sr.setConstraintsJson(serialize(entry.getValue()));
                case "assignedTeamMemberId" -> sr.setAssignedTeamMemberId(
                        entry.getValue() == null ? null : UUID.fromString(entry.getValue().toString()));
                default -> log.warn("Unknown service requirement field: {}", entry.getKey());
            }
        }

        sr.setUpdatedAt(Instant.now());
        return generationStore.saveService(sr);
    }

    /**
     * Adds a planner-created service requirement to a workstream. Only the
     * planner's minimal
     * decisions (name, workstream, priority) are supplied; the rest default —
     * status NEEDS_REVIEW so
     * the planner reviews it, PLANNING phase, PRE_EVENT timing, and a generic
     * category. The planner
     * refines the remaining detail through the edit form afterwards.
     */
    @Transactional
    public ServiceRequirement createServiceRequirement(
            UUID planId, String serviceName, String workstreamId, Priority priority,
            String category, ServiceTiming timing, String description, String suggestedOwnerRole) {
        requireEditablePlan(planId);
        Workstream workstream = requireActiveWorkstream(planId, workstreamId);

        ServiceRequirement sr = new ServiceRequirement();
        sr.setId(UUID.randomUUID());
        sr.setPlanId(planId);
        sr.setServiceName(serviceName);
        sr.setServiceCode(generateServiceCode(serviceName, sr.getId()));
        sr.setCategory(category != null && !category.isBlank() ? category : "OTHER");
        sr.setStatus(ServiceRequirementStatus.NEEDS_REVIEW);
        sr.setPriority(priority != null ? priority : Priority.MEDIUM);
        sr.setRequiredPhase(PhaseScope.PLANNING);
        sr.setTiming(timing != null ? timing : ServiceTiming.PRE_EVENT);
        sr.setWorkstreamId(workstream.getWorkstreamCode());
        sr.setDescription(description);
        sr.setSuggestedOwnerRole(suggestedOwnerRole);
        sr.setActive(true);
        sr.setCreatedAt(Instant.now());
        sr.setUpdatedAt(Instant.now());
        return generationStore.saveService(sr);
    }

    @Transactional
    public ServiceRequirement duplicateServiceRequirement(UUID planId, UUID serviceId) {
        requireEditablePlan(planId);
        ServiceRequirement original = generationStore.findServiceById(serviceId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Service not found: " + serviceId));
        if (!planId.equals(original.getPlanId())) {
            throw new IllegalArgumentException("Service does not belong to plan: " + planId);
        }
        Workstream workstream = requireActiveWorkstream(planId, original.getWorkstreamId());
        ServiceRequirement copy = new ServiceRequirement();
        copy.setId(UUID.randomUUID());
        copy.setPlanId(planId);
        copy.setServiceName("Copy of " + original.getServiceName());
        copy.setServiceCode(generateServiceCode(copy.getServiceName(), copy.getId()));
        copy.setCategory(original.getCategory());
        copy.setStatus(ServiceRequirementStatus.NEEDS_REVIEW);
        copy.setPriority(original.getPriority());
        copy.setRequiredPhase(original.getRequiredPhase());
        copy.setTiming(original.getTiming());
        copy.setWorkstreamId(workstream.getWorkstreamCode());
        copy.setDescription(original.getDescription());
        copy.setOwnerJson(original.getOwnerJson());
        copy.setProviderJson(original.getProviderJson());
        copy.setScopeJson(original.getScopeJson());
        copy.setRequirementsJson(original.getRequirementsJson());
        copy.setDeliverablesJson(original.getDeliverablesJson());
        copy.setAcceptanceCriteriaJson(original.getAcceptanceCriteriaJson());
        copy.setConstraintsJson(original.getConstraintsJson());
        copy.setTimingDetailsJson(original.getTimingDetailsJson());
        copy.setRiskIfMissing(original.getRiskIfMissing());
        copy.setSuggestedOwnerRole(original.getSuggestedOwnerRole());
        copy.setSubtypeSpecific(original.isSubtypeSpecific());
        copy.setActive(true);
        copy.setCreatedAt(Instant.now());
        copy.setUpdatedAt(Instant.now());
        return generationStore.saveService(copy);
    }

    @Transactional
    public void deleteServiceRequirement(UUID planId, UUID serviceId) {
        requireEditablePlan(planId);
        ServiceRequirement sr = generationStore.findServiceById(serviceId)
                .orElseThrow(() -> new IllegalArgumentException("Service " +
                        "not found: " + serviceId));
        if (!planId.equals(sr.getPlanId())) {
            throw new IllegalArgumentException("Service does not belong to plan: " + planId);
        }
        sr.setActive(false);
        sr.setUpdatedAt(Instant.now());
        generationStore.saveService(sr);
    }

    /** Delegates to the canonical generator on the entity — see {@link ServiceRequirement#generateServiceCode}. */
    private static String generateServiceCode(String name, UUID id) {
        return ServiceRequirement.generateServiceCode(name, id);
    }

    private <T extends Enum<T>> void setIfEnum(java.util.function.Consumer<T> setter, Object value, Class<T> enumType) {
        if (value instanceof String s) {
            try {
                T enumValue = Enum.valueOf(enumType, s.trim().toUpperCase());
                setter.accept(enumValue);
            } catch (IllegalArgumentException e) {
                log.warn("Invalid enum value {} for {}", s, enumType.getSimpleName());
            }
        }
    }

    private void setIfString(java.util.function.Consumer<String> setter, Object value) {
        if (value instanceof String s) {
            setter.accept(s);
        }
    }

    private void setNullableString(java.util.function.Consumer<String> setter, Object value) {
        if (value == null) {
            setter.accept(null);
        } else if (value instanceof String s) {
            setter.accept(s.isBlank() ? null : s);
        }
    }

    public List<DependencyEdge> getDependencyEdges(UUID planId) {
        return generationStore.findDependencyEdges(planId);
    }

    @Transactional
    public DependencyEdge createDependencyEdge(
            UUID planId,
            UUID upstreamServiceId,
            UUID downstreamServiceId,
            DependencyType dependencyType,
            boolean blocking,
            boolean critical,
            String reason) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }

        ServiceRequirement upstream = findServiceRequirementInPlan(planId, upstreamServiceId);
        ServiceRequirement downstream = findServiceRequirementInPlan(planId, downstreamServiceId);
        if (upstream.getId().equals(downstream.getId())) {
            throw new IllegalArgumentException("A service cannot depend on itself.");
        }

        List<DependencyEdge> existing = generationStore.findDependencyEdges(planId);
        boolean duplicate = existing.stream().anyMatch(edge -> upstream.getId().toString().equals(edge.getFromId())
                && downstream.getId().toString().equals(edge.getToId()));
        if (duplicate) {
            throw new IllegalArgumentException("This planning dependency already exists.");
        }
        assertNoDependencyCycle(existing, upstream.getId().toString(), downstream.getId().toString());

        DependencyEdge edge = new DependencyEdge();
        edge.setId(UUID.randomUUID());
        edge.setPlanId(planId);
        edge.setDependencyCode("DEP-" + String.format("%03d", existing.size() + 1));
        edge.setFromNode(upstream.getServiceName());
        edge.setFromType(DependencyNodeType.SERVICE);
        edge.setFromId(upstream.getId().toString());
        edge.setToNode(downstream.getServiceName());
        edge.setToType(DependencyNodeType.SERVICE);
        edge.setToId(downstream.getId().toString());
        edge.setDependencyType(dependencyType != null ? dependencyType : DependencyType.FS);
        edge.setCriticality(critical ? Priority.CRITICAL : blocking ? Priority.HIGH : Priority.MEDIUM);
        edge.setReason(reason != null && !reason.isBlank()
                ? reason.trim()
                : downstream.getServiceName() + " depends on " + upstream.getServiceName() + ".");
        edge.setPhase("PLANNING");
        edge.setCreatedAt(Instant.now());
        edge.setUpdatedAt(Instant.now());
        return generationStore.saveDependencyEdge(edge);
    }

    @Transactional
    public void deleteDependencyEdge(UUID planId, UUID dependencyId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }
        DependencyEdge edge = generationStore.findDependencyEdgeById(dependencyId)
                .filter(dependency -> dependency.getPlanId().equals(planId))
                .orElseThrow(() -> new IllegalArgumentException("Dependency " +
                        "edge not found: " + dependencyId));
        generationStore.deleteDependencyEdge(edge);
    }

    public List<RiskItem> getRiskItems(UUID planId) {
        return generationStore.findRiskItems(planId);
    }

    private ServiceRequirement findServiceRequirementInPlan(UUID planId, UUID serviceRequirementId) {
        return generationStore.findServiceById(serviceRequirementId)
                .filter(service -> service.getPlanId().equals(planId))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Service requirement not found in plan: " + serviceRequirementId));
    }

    private void assertNoDependencyCycle(
            List<DependencyEdge> existing,
            String upstreamServiceId,
            String downstreamServiceId) {
        Map<String, List<String>> adjacency = new HashMap<>();
        for (DependencyEdge edge : existing) {
            if (edge.getFromId() == null || edge.getToId() == null)
                continue;
            adjacency.computeIfAbsent(edge.getFromId(), ignored -> new ArrayList<>()).add(edge.getToId());
        }

        Set<String> visited = new HashSet<>();
        ArrayDeque<String> stack = new ArrayDeque<>();
        stack.push(downstreamServiceId);
        while (!stack.isEmpty()) {
            String current = stack.pop();
            if (current.equals(upstreamServiceId)) {
                throw new IllegalArgumentException("Adding this dependency would create a cycle.");
            }
            if (!visited.add(current))
                continue;
            for (String next : adjacency.getOrDefault(current, List.of())) {
                stack.push(next);
            }
        }
    }

    /**
     * Resolves the chart-of-accounts heading a generated lane reports under.
     *
     * Looked up once per commit and cached in a map, because every lane in the plan
     * asks for one and the chart is a small, slow-changing reference set. A code the
     * chart does not contain resolves to null rather than throwing: an unplaced lane
     * is a state the planner can see and fix, whereas a failed generation is not.
     */
    private UUID resolveCostCategoryId(String costCategoryCode, Map<String, UUID> cache) {
        if (costCategoryCode == null || costCategoryCode.isBlank()) {
            return null;
        }
        return cache.computeIfAbsent(costCategoryCode, code -> costCategoryPort
                .findCostCategoryByCode(tenantContext.getOrganizationId(), code)
                .map(CostCategory::getId)
                .orElseGet(() -> {
                    log.warn("Catalog lane references cost category '{}', which the chart of accounts "
                            + "does not contain; the lane will be generated without a control account.", code);
                    return null;
                }));
    }

    private Map<String, Workstream> persistWorkstreams(UUID planId,
            List<PlanningPlanGeneration.WorkstreamDef> defs) {
        Map<String, UUID> costCategoryIds = new HashMap<>();
        Map<String, Workstream> existingByCode = new LinkedHashMap<>();
        for (Workstream existing : generationStore.findWorkstreamsByPlanId(planId)) {
            if (existing.getWorkstreamCode() != null) {
                existingByCode.putIfAbsent(
                        catalogWorkstreamSlug(existing.getWorkstreamCode()),
                        existing);
            }
        }
        Map<String, Workstream> persistedByCode = new LinkedHashMap<>();
        for (PlanningPlanGeneration.WorkstreamDef def : defs) {
            Workstream w = existingByCode.getOrDefault(
                    catalogWorkstreamSlug(def.id()),
                    new Workstream());
            if (w.getId() == null) {
                w.setId(UUID.randomUUID());
                w.setCreatedAt(Instant.now());
            }
            w.setPlanId(planId);
            w.setWorkstreamCode(def.id());
            w.setName(def.name());
            w.setDescription(def.description());
            w.setOwnerRole(def.ownerRole());
            w.setPriority(parsePriority(def.priority()));
            w.setArchived(false);
            // Only fill the control account when the lane has none. A planner who has
            // deliberately moved a lane to a different heading outranks the catalog
            // default, exactly as their other edits do on regeneration.
            if (w.getCostCategoryId() == null) {
                w.setCostCategoryId(resolveCostCategoryId(def.costCategoryCode(), costCategoryIds));
            }
            w.setUpdatedAt(Instant.now());
            Workstream saved = generationStore.saveWorkstream(w);
            persistedByCode.put(def.id(), saved);
        }
        return Map.copyOf(persistedByCode);
    }

    /**
     * Materializes generated internal accountabilities as unassigned WorkItems.
     *
     * These records deliberately have no provider or service lifecycle. Their
     * parent is the durable workstream row, and they only appear in My Work
     * after a planner assigns them to a person.
     */
    private void persistResponsibilities(
            CorporateEventPlan plan,
            List<PlanningPlanGeneration.WorkstreamDef> definitions,
            Map<String, Workstream> persistedWorkstreams) {
        UUID organizationId = tenantContext.getOrganizationId();
        List<WorkItem> existingResponsibilities = workItemPort.findByOrganizationIdAndEventIdAndContextType(
                organizationId,
                plan.getEventId(),
                "WORKSTREAM_RESPONSIBILITY");
        Map<UUID, WorkItem> existingByContextId = new LinkedHashMap<>();
        for (WorkItem existing : existingResponsibilities) {
            existingByContextId.put(existing.getContextId(), existing);
        }
        Set<UUID> generatedContextIds = new HashSet<>();

        for (PlanningPlanGeneration.WorkstreamDef workstream : definitions) {
            Workstream persistedWorkstream = persistedWorkstreams.get(workstream.id());
            if (persistedWorkstream == null) {
                continue;
            }
            for (PlanningPlanGeneration.ResponsibilityDef responsibility : workstream.responsibilities()) {
                UUID contextId = UUID.nameUUIDFromBytes(
                        (plan.getId() + ":"
                                + catalogWorkstreamSlug(workstream.id()) + ":"
                                + responsibility.id())
                                .getBytes(StandardCharsets.UTF_8));
                generatedContextIds.add(contextId);
                WorkItem existing = existingByContextId.get(contextId);
                collaborationService.synchronizeWorkItem(
                        new EventCollaborationService.WorkItemProjection(
                                organizationId,
                                plan.getEventId(),
                                "WORKSTREAM_RESPONSIBILITY",
                                contextId,
                                "WORKSTREAM",
                                persistedWorkstream.getId(),
                                "RESPONSIBILITY",
                                "COORDINATION",
                                responsibility.title(),
                                responsibility.description(),
                                existing != null ? existing.getStatus() : "OPEN",
                                nonBlank(responsibility.priority(), "MEDIUM"),
                                existing != null ? existing.getAssignedTo() : null,
                                existing != null ? existing.getReportedBy() : tenantContext.getUserId(),
                                existing != null ? existing.getDueDate() : null,
                                existing != null ? existing.getCompletedAt() : null,
                                nonBlank(responsibility.sourceType(), "INFERRED"),
                                nonBlank(responsibility.suggestedOwnerRole(), workstream.ownerRole())));
            }
        }

        for (WorkItem existing : existingResponsibilities) {
            if (!"PLANNER_ADDED".equals(existing.getSourceType())
                    && !generatedContextIds.contains(existing.getContextId())) {
                workItemPort.deleteWorkItem(existing);
            }
        }
    }

    private void persistObjectives(UUID planId, List<String> objectiveTexts) {
        generationStore.deleteObjectivesByPlanId(planId);
        if (objectiveTexts == null || objectiveTexts.isEmpty())
            return;
        for (int i = 0; i < objectiveTexts.size(); i++) {
            PlanObjective obj = new PlanObjective();
            obj.setId(UUID.randomUUID());
            obj.setPlanId(planId);
            obj.setSortOrder(i);
            obj.setText(objectiveTexts.get(i));
            obj.setMetric(null);
            obj.setPriority(3);
            obj.setCreatedAt(Instant.now());
            obj.setUpdatedAt(Instant.now());
            generationStore.saveObjective(obj);
        }
    }

    /**
     * Reconciles the generated services against what the plan already holds.
     *
     * Regeneration happens when a reopened Concept is amended and re-approved. By
     * then the planner has usually been working for weeks: services carry assigned
     * owners, accepted vendor quotes, financial records and budget links. So this
     * merges rather than rebuilds — it matches on the natural key
     * {@code (planId, serviceCode)} and keeps the existing row's primary key, which
     * is what actually preserves every foreign key pointing at that service
     * (proposals, financial records, deliverables, approvals, tasks).
     *
     * This mirrors {@link #persistWorkstreams}, which has always merged. Services
     * previously did a hard delete-and-recreate with fresh random ids, so any new
     * Concept baseline silently destroyed all of the above.
     *
     * The ownership split is deliberate. On a row that already exists, generation
     * refreshes only the provenance it alone owns — why the service exists, and the
     * risk/readiness signals attached to it. Everything a planner can edit through
     * {@link #updateServiceRequirementFields} is left exactly as the planner left
     * it, because their edit is more current than a catalog default.
     */
    private void persistServiceRequirements(UUID planId,
            List<PlanningPlanGeneration.ServiceDef> defs) {
        Map<String, ServiceRequirement> existingByCode = new LinkedHashMap<>();
        for (ServiceRequirement existing : generationStore.findServicesForCatalog(planId)) {
            if (existing.getServiceCode() != null) {
                existingByCode.putIfAbsent(catalogServiceSlug(existing.getServiceCode()), existing);
            }
        }
        Set<String> regeneratedCodes = new HashSet<>();

        for (PlanningPlanGeneration.ServiceDef def : defs) {
            String slug = catalogServiceSlug(def.id());
            regeneratedCodes.add(slug);
            ServiceRequirement sr = existingByCode.get(slug);
            if (sr == null) {
                sr = newGeneratedService(planId, def);
            } else {
                refreshGeneratedProvenance(sr, def);
            }
            sr.setUpdatedAt(Instant.now());
            generationStore.saveService(sr);
        }

        flagServicesTheBaselineNoLongerJustifies(existingByCode, regeneratedCodes);
    }

    /**
     * Builds a service row that generation is creating for the first time.
     *
     * Only this path writes the full generated payload. Once the row exists the
     * planner owns most of these fields, so regeneration stops overwriting them.
     */
    private ServiceRequirement newGeneratedService(UUID planId,
            PlanningPlanGeneration.ServiceDef def) {
        ServiceRequirement sr = new ServiceRequirement();
        sr.setId(UUID.randomUUID());
        sr.setPlanId(planId);
        sr.setServiceName(def.serviceName());
        sr.setServiceCode(def.id());
        sr.setCategory(def.category() != null ? def.category() : "OTHER");
        sr.setStatus(parseServiceStatus(def.status()));
        sr.setPriority(parsePriority(def.priority()));
        sr.setRequiredPhase(parsePhaseScope(def.requiredPhase()));
        sr.setTiming(parseServiceTiming(def.timing()));
        sr.setWorkstreamId(def.workstreamId());
        sr.setDescription(def.description());
        sr.setOwnerJson(serialize(def.owner()));
        sr.setProviderJson(serialize(def.provider()));
        sr.setScopeJson(serialize(def.scope()));
        sr.setRequirementsJson(serialize(def.requirements()));
        sr.setDeliverablesJson(serialize(def.deliverables()));
        sr.setTimingDetailsJson(serialize(def.timingDetails()));
        sr.setDependenciesJson(def.serviceDependencies() != null
                ? serialize(def.serviceDependencies())
                : serialize(def.dependencies()));
        sr.setConstraintsJson(serialize(def.constraints()));
        sr.setProgrammeItemIdsJson(serialize(def.programmeItemIds()));
        sr.setValidationWarningsJson("[]");
        sr.setRiskIfMissing(def.riskIfMissing());
        sr.setSuggestedOwnerRole(def.suggestedOwnerRole());
        sr.setSubtypeSpecific(false);
        // Promote the primary funding line to the real foreign key so the
        // service and its budget are linked without the planner having to
        // wire them together by hand afterwards.
        sr.setBudgetLineId(firstBudgetLineId(def.budgetLineIds()));
        sr.setCreatedAt(Instant.now());
        refreshGeneratedProvenance(sr, def);
        return sr;
    }

    /**
     * Re-applies the fields generation owns outright on an existing service.
     *
     * These are precisely the fields {@link #updateServiceRequirementFields} cannot
     * patch — the planner has no way to author them, so refreshing them cannot
     * overwrite anyone's work. They answer "why does this service exist under the
     * current Concept baseline", which is exactly what a regeneration should update.
     *
     * The budget link is filled in only when the service has none. An existing link
     * is a planner decision (or an earlier generation's) and outranks a fresh guess.
     */
    private void refreshGeneratedProvenance(ServiceRequirement sr,
            PlanningPlanGeneration.ServiceDef def) {
        sr.setSourceJson(serialize(def.source()));
        sr.setRiskIdsJson(serialize(def.riskIds()));
        sr.setBudgetLineIdsJson(serialize(def.budgetLineIds()));
        sr.setMissingFieldIdsJson(serialize(def.missingFieldIds()));
        sr.setCoordinationRulesJson(serialize(def.coordinationRules()));
        sr.setReadinessJson(serialize(def.readiness()));
        sr.setLifecycleJson(serialize(def.lifecycle()));
        if (sr.getBudgetLineId() == null) {
            sr.setBudgetLineId(firstBudgetLineId(def.budgetLineIds()));
        }
    }

    /**
     * Marks generated services that the refreshed Concept baseline no longer covers.
     *
     * They are flagged, never deleted. A service that fell out of scope may still be
     * one the planner wants, and if it has already attracted a vendor quote or an
     * approval then deleting it would destroy commercial history. NEEDS_REVIEW puts
     * the decision in front of the planner instead of making it for them.
     *
     * Only rows generation itself created are considered — those carry the
     * {@code service-} code prefix. Catalog-added and planner-created services are
     * left alone, because generation never claimed them. Anything already committed
     * to a vendor or an approval is also left alone: downgrading the status of a
     * service with a signed quote would misrepresent it.
     */
    private void flagServicesTheBaselineNoLongerJustifies(
            Map<String, ServiceRequirement> existingByCode,
            Set<String> regeneratedCodes) {
        for (Map.Entry<String, ServiceRequirement> entry : existingByCode.entrySet()) {
            ServiceRequirement sr = entry.getValue();
            if (regeneratedCodes.contains(entry.getKey())
                    || sr.getServiceCode() == null
                    || !sr.getServiceCode().startsWith(GENERATED_SERVICE_CODE_PREFIX)
                    || sr.getAcceptedProposalId() != null
                    || sr.getApprovalRequestId() != null
                    || sr.getStatus() == ServiceRequirementStatus.NEEDS_REVIEW) {
                continue;
            }
            sr.setStatus(ServiceRequirementStatus.NEEDS_REVIEW);
            sr.setUpdatedAt(Instant.now());
            generationStore.saveService(sr);
        }
    }

    /**
     * Lift each service's resolved {@code serviceDependencies.dependsOn} (already
     * canonical
     * service ids after normalization) into top-level service→service dependency
     * edges, so the
     * dependency graph is populated deterministically from the catalog's
     * {@code dependsOnSlugs}.
     * Edge direction: predecessor (the depended-on service) → successor (the
     * dependent service).
     */
    private List<PlanningPlanGeneration.DependencyDef> deriveServiceDependencyEdges(
            List<PlanningPlanGeneration.ServiceDef> services) {
        Map<String, String> codeToName = new HashMap<>();
        for (PlanningPlanGeneration.ServiceDef s : services) {
            if (s.id() != null)
                codeToName.put(s.id(), s.serviceName());
        }
        List<PlanningPlanGeneration.DependencyDef> edges = new ArrayList<>();
        for (PlanningPlanGeneration.ServiceDef s : services) {
            if (s.id() == null || s.serviceDependencies() == null)
                continue;
            List<PlanningPlanGeneration.ServiceDependencyRefDef> dependsOn = s.serviceDependencies().dependsOn();
            if (dependsOn == null)
                continue;
            for (PlanningPlanGeneration.ServiceDependencyRefDef ref : dependsOn) {
                if (ref.serviceId() == null)
                    continue;
                edges.add(new PlanningPlanGeneration.DependencyDef(
                        ref.serviceId() + "->" + s.id(),
                        "SERVICE", ref.serviceId(),
                        codeToName.getOrDefault(ref.serviceId(), ref.serviceId()),
                        "SERVICE", s.id(), s.serviceName(),
                        ref.dependencyType() != null ? ref.dependencyType() : "FS",
                        ref.criticality() != null ? ref.criticality() : "MEDIUM",
                        ref.reason() != null ? ref.reason() : "Catalog dependency",
                        "PLANNING"));
            }
        }
        return List.copyOf(edges);
    }

    /**
     * Reconciles the derived dependency graph without discarding planner edges.
     *
     * Planners draw their own dependencies through {@link #createDependencyEdge},
     * which codes them "DEP-001". Generation derives its own from the catalog and
     * codes them "upstream->downstream". The old rebuild deleted both and recreated
     * only the derived half, so every dependency a planner had drawn disappeared
     * whenever the Concept baseline moved.
     *
     * Generated edges are matched on their code and refreshed in place. Ones the
     * catalog no longer derives are removed, because a stale edge actively asserts
     * a dependency that no longer exists — unlike a service, nothing references an
     * edge by id, so removing it loses no history. Planner edges are never touched.
     */
    private void persistDependencyEdges(UUID planId,
            List<PlanningPlanGeneration.DependencyDef> defs) {
        Map<String, DependencyEdge> existingByCode = new LinkedHashMap<>();
        for (DependencyEdge existing : generationStore.findDependencyEdges(planId)) {
            if (existing.getDependencyCode() != null) {
                existingByCode.putIfAbsent(existing.getDependencyCode(), existing);
            }
        }
        Set<String> derivedCodes = new HashSet<>();

        for (PlanningPlanGeneration.DependencyDef def : defs) {
            derivedCodes.add(def.id());
            DependencyEdge edge = existingByCode.get(def.id());
            if (edge == null) {
                edge = new DependencyEdge();
                edge.setId(UUID.randomUUID());
                edge.setPlanId(planId);
                edge.setDependencyCode(def.id());
                edge.setCreatedAt(Instant.now());
            }
            edge.setFromNode(def.fromNode());
            edge.setFromType(parseDependencyNodeType(def.fromType()));
            edge.setFromId(def.fromId());
            edge.setToNode(def.toNode());
            edge.setToType(parseDependencyNodeType(def.toType()));
            edge.setToId(def.toId());
            edge.setDependencyType(parseDependencyType(def.type()));
            edge.setCriticality(parsePriority(def.criticality()));
            edge.setReason(def.reason());
            edge.setPhase(def.phase() != null ? def.phase() : "PLANNING");
            edge.setUpdatedAt(Instant.now());
            generationStore.saveDependencyEdge(edge);
        }

        for (DependencyEdge existing : existingByCode.values()) {
            if (!derivedCodes.contains(existing.getDependencyCode())
                    && !isPlannerAuthoredDependency(existing)) {
                generationStore.deleteDependencyEdge(existing);
            }
        }
    }

    /**
     * True when a planner drew this dependency by hand rather than generation
     * deriving it. Planner edges are coded "DEP-001"; derived edges carry the
     * "upstream->downstream" service-code pair.
     */
    private boolean isPlannerAuthoredDependency(DependencyEdge edge) {
        return edge.getDependencyCode() != null
                && edge.getDependencyCode().startsWith(PLANNER_DEPENDENCY_CODE_PREFIX);
    }

    /**
     * Reconciles catalog-derived risks without discarding planner-raised ones.
     *
     * A planner turns an unanswered brief question into a risk through
     * OpenItemRiskConversionService, which leaves {@code riskCode} null and records
     * an OpenItemServiceConversion row pointing at the new risk's id. The old
     * rebuild deleted every risk for the plan, so those planner-raised risks
     * vanished and their conversion records were left pointing at nothing.
     *
     * Derived risks are matched on their code and refreshed in place; ones the
     * catalog no longer produces are removed. A risk with no code was never
     * generation's to manage and is left alone.
     */
    private void persistRiskItems(UUID planId, List<PlanningPlanGeneration.RiskDef> defs) {
        Map<String, RiskItem> existingByCode = new LinkedHashMap<>();
        List<RiskItem> plannerRaised = new ArrayList<>();
        for (RiskItem existing : generationStore.findRiskItems(planId)) {
            if (existing.getRiskCode() == null || existing.getRiskCode().isBlank()) {
                plannerRaised.add(existing);
            } else {
                existingByCode.putIfAbsent(existing.getRiskCode(), existing);
            }
        }
        Set<String> derivedCodes = new HashSet<>();

        for (PlanningPlanGeneration.RiskDef def : defs) {
            derivedCodes.add(def.id());
            RiskItem risk = existingByCode.get(def.id());
            if (risk == null) {
                risk = new RiskItem();
                risk.setId(UUID.randomUUID());
                risk.setPlanId(planId);
                risk.setRiskCode(def.id());
                risk.setCreatedAt(Instant.now());
            }
            risk.setRisk(def.risk());
            risk.setLikelihood(parsePriority(def.likelihood()));
            risk.setImpact(parsePriority(def.impact()));
            risk.setMitigation(def.mitigation());
            risk.setLinkedServiceIdsJson(serialize(def.linkedServiceIds()));
            risk.setPhase("PLANNING");
            risk.setUpdatedAt(Instant.now());
            generationStore.saveRiskItem(risk);
        }

        for (RiskItem existing : existingByCode.values()) {
            if (!derivedCodes.contains(existing.getRiskCode())) {
                generationStore.deleteRiskItem(existing);
            }
        }
        log.debug("Preserved {} planner-raised risk(s) across regeneration of plan {}",
                plannerRaised.size(), planId);
    }

    private PlanningPlanGeneration deterministicPlanGeneration(
            CorporateEventPlan plan,
            CorporateEventClassification classification,
            CorporateEventNormalization normalization) {
        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<BudgetScopeSignal> budgetSignals = approvedBudgetScopeSignals(plan);
        List<BudgetLine> budgetLines = approvedBudgetLines(plan);
        boolean catalogNativeBudget = budgetNamesCatalogServices(budgetLines, subtypeName);
        List<WorkstreamDefinition> catalogWorkstreams = budgetScopedCatalog(plan);
        List<EventCatalogEntry> baseline = EventPlanningCatalog.toEntries(catalogWorkstreams);
        List<RiskTemplate> riskTemplates = catalog.defaultRisks(subtypeName);

        List<PlanningPlanGeneration.WorkstreamDef> workstreams = catalogWorkstreams.stream()
                .map(workstream -> buildGeneratedWorkstream(workstream, normalization, plan))
                .toList();

        List<PlanningPlanGeneration.ServiceDef> services = baseline.stream()
                .map(e -> buildServiceFromConceptEvidence(
                        e, normalization, plan, budgetSignals, budgetLines,
                        controlAccountsFor(plan, subtypeName), catalogNativeBudget))
                .toList();

        List<PlanningPlanGeneration.RiskDef> risks = riskTemplates.stream()
                .map(r -> new PlanningPlanGeneration.RiskDef(
                        r.slug(), r.risk(), r.defaultLikelihood().name(),
                        r.defaultImpact().name(), r.defaultMitigation(),
                        r.linkedServiceSlugs()))
                .toList();

        List<String> objectives = buildFallbackObjectives(normalization, plan);

        return new PlanningPlanGeneration(
                plan.getEventName() != null
                        ? "Planning Phase plan for " + plan.getEventName()
                        : "Corporate Event Planning Phase Plan",
                objectives,
                "Corporate audience — details to be confirmed",
                List.of(), workstreams, services, services,
                budgetStructureFromSignals(budgetSignals), null, List.of(),
                List.of(), risks, null, null,
                List.of("Detailed attendee profile", "Budget breakdown"),
                List.of("Please confirm the expected attendance and budget"),
                buildReadinessScores(normalization), List.of());
    }

    /**
     * Resolves the catalog for this plan and narrows it to what the shared
     * budget funds.
     *
     * Both the generation step and the later catalog-merge step must see the
     * same narrowed catalog. Merging against the unfiltered catalog would
     * quietly reinstate services the budget gate had already excluded.
     *
     * <p>Deliberately reads {@code workstreams(...)} — the whole catalog — and
     * never {@code resolvedWorkstreams(...)}. Under ADR-019 the event's service
     * set is decided once, at estimate time, from the Understanding. Applying a
     * second keyword-driven filter here would mean two selection mechanisms
     * disagreeing about the same event, which is the defect this ADR exists to
     * remove. Selection lives in the estimate; this step only groups.
     */
    private List<WorkstreamDefinition> budgetScopedCatalog(CorporateEventPlan plan) {
        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<BudgetLine> budgetLines = approvedBudgetLines(plan);
        return budgetScopedWorkstreams(
                catalog.workstreams(subtypeName),
                budgetLines,
                controlAccountsFor(plan, subtypeName),
                budgetNamesCatalogServices(budgetLines, subtypeName));
    }

    /** Flattens the budget-scoped catalog into the entry shape merging expects. */
    private List<EventCatalogEntry> budgetScopedBaseline(CorporateEventPlan plan) {
        return EventPlanningCatalog.toEntries(budgetScopedCatalog(plan));
    }

    /**
     * Whether this plan's budget came from a catalog-native estimate.
     *
     * <p>Since ADR-019 an estimate line names the catalog service it prices, and
     * the import stamps that slug onto the budget line. When even one line
     * carries a slug this event type recognises, the budget speaks the catalog's
     * vocabulary and generation can group by exact identity. Estimates produced
     * before that change carry only free text, so their plans still need the
     * inference tiers in {@link #budgetLinesForService} — which is why this is a
     * detected mode rather than a hard cutover that would strand every plan
     * generated to date.
     */
    private boolean budgetNamesCatalogServices(List<BudgetLine> budgetLines, String subtypeName) {
        if (budgetLines == null || budgetLines.isEmpty()) {
            return false;
        }
        Set<String> catalogSlugs = EventPlanningCatalog.toEntries(
                catalogRegistry.forEventType(EventType.CORPORATE_EVENT).workstreams(subtypeName)).stream()
                .map(EventCatalogEntry::slug)
                .collect(Collectors.toSet());
        return budgetLines.stream()
                .map(BudgetLine::getSourceEstimateRef)
                .anyMatch(catalogSlugs::contains);
    }

    /**
     * Groups the catalog into the lanes and services this event's budget
     * actually funds.
     *
     * <p>This is grouping, not selection. Which services the event needs was
     * decided at estimate time from the Understanding (ADR-019); by the time
     * generation runs, that decision is already recorded as budget lines naming
     * catalog services. A lane appears when at least one of its services was
     * funded, because a lane is a grouping and an empty grouping is noise.
     *
     * <p>The exception is a lane the catalog gives no external services at all —
     * Commercial & Supplier Management, Stakeholder Governance, Crew & Staffing,
     * and Closeout & Reconciliation. These are pure internal accountability, not
     * groupings of purchased capability, and every event genuinely needs
     * procurement, governance, crew, and closeout. They persist unconditionally,
     * so the floor sits on internal work — where it is correct — rather than on
     * services, where it produced generic plans.
     */
    private List<WorkstreamDefinition> budgetScopedWorkstreams(
            List<WorkstreamDefinition> catalogWorkstreams,
            List<BudgetLine> budgetLines,
            ControlAccounts controlAccounts,
            boolean catalogNativeBudget) {
        List<WorkstreamDefinition> reconciled = new ArrayList<>();
        for (WorkstreamDefinition lane : catalogWorkstreams != null ? catalogWorkstreams
                : List.<WorkstreamDefinition>of()) {
            // Internal-only lane: the catalog defines responsibilities but no
            // external services, so there is nothing for the budget to fund.
            if (lane.services().isEmpty()) {
                if (!lane.responsibilities().isEmpty()) {
                    reconciled.add(lane);
                }
                continue;
            }

            Map<String, ServiceDefinition> fundedBySlug = new LinkedHashMap<>();
            for (ServiceDefinition candidate : lane.services()) {
                EventCatalogEntry entry = catalogEntryFor(lane, candidate);
                if (!budgetLinesForService(entry, budgetLines, controlAccounts, catalogNativeBudget).isEmpty()) {
                    fundedBySlug.put(candidate.slug(), candidate);
                }
            }
            if (!fundedBySlug.isEmpty()) {
                reconciled.add(lane.withServices(List.copyOf(fundedBySlug.values())));
            }
        }
        return List.copyOf(reconciled);
    }

    /**
     * Converts a catalog service back into the flat entry shape used by generation.
     */
    private EventCatalogEntry catalogEntryFor(
            WorkstreamDefinition workstream,
            ServiceDefinition service) {
        return new EventCatalogEntry(
                service.slug(),
                workstream.slug(),
                service.displayName(),
                service.category(),
                service.defaultPriority(),
                service.defaultTiming(),
                service.defaultStatus(),
                service.requiredPhase(),
                service.defaultOwnerRole(),
                service.riskIfMissing(),
                service.dependsOnSlugs(),
                service.durationDays(),
                service.finishByOffsetDays());
    }

    /**
     * Builds a workstream and its internal responsibilities from catalog
     * identity, then attaches concise approved UOB evidence to the lane.
     */
    private PlanningPlanGeneration.WorkstreamDef buildGeneratedWorkstream(
            WorkstreamDefinition workstream,
            CorporateEventNormalization normalization,
            CorporateEventPlan plan) {
        List<String> evidence = conceptEvidenceForWorkstream(workstream, normalization, plan);
        String description = workstream.description();
        if (!evidence.isEmpty()) {
            description = description + " Concept scope: "
                    + String.join(" ", evidence.stream().limit(3).toList());
        }
        return new PlanningPlanGeneration.WorkstreamDef(
                workstream.slug(),
                workstream.displayName(),
                description,
                workstream.defaultOwnerRole(),
                workstream.defaultPriority().name(),
                workstream.costCategoryCode(),
                List.of(),
                workstream.responsibilities().stream()
                        .map(responsibility -> new PlanningPlanGeneration.ResponsibilityDef(
                                responsibility.slug(),
                                responsibility.title(),
                                responsibility.description(),
                                responsibility.suggestedOwnerRole(),
                                responsibility.priority().name(),
                                responsibility.sourceType()))
                        .toList(),
                List.of());
    }

    /**
     * Reuses service evidence for operational lanes and reads governance or
     * commercial sections directly for internal-only workstreams.
     */
    private List<String> conceptEvidenceForWorkstream(
            WorkstreamDefinition workstream,
            CorporateEventNormalization normalization,
            CorporateEventPlan plan) {
        if (!workstream.services().isEmpty()) {
            return conceptEvidenceForService(
                    catalogEntryFor(workstream, workstream.services().get(0)),
                    normalization,
                    plan);
        }

        List<String> evidence = new ArrayList<>();
        if (normalization == null) {
            return evidence;
        }
        if ("stakeholder-governance".equals(workstream.slug())) {
            addStakeholderEvidence(evidence, normalization);
        } else if ("commercial-supplier-management".equals(workstream.slug())
                && normalization.budget() != null) {
            addIfPresent(evidence, "Budget", formatBudget(normalization.budget()));
            addIfPresent(evidence, "Budget categories", joinValues(normalization.budget().categories()));
            addIfPresent(evidence, "Budget notes", normalization.budget().notes());
        }
        if (normalization.scope() != null) {
            addIfPresent(evidence, "Concept inclusions", joinValues(normalization.scope().inclusions()));
            addIfPresent(evidence, "Deliverables", joinValues(normalization.scope().deliverables()));
        }
        addObjectiveEvidence(evidence, normalization);
        return evidence.stream().distinct().limit(8).toList();
    }

    /**
     * Builds one generated service from the catalog identity plus the approved
     * UOB evidence that explains why this service belongs in Coordination.
     *
     * The catalog still owns the canonical service taxonomy, dependency seeds,
     * owner role, and priority. The UOB supplies planner-readable context:
     * scope, source text, requirements, and missing questions.
     */
    private PlanningPlanGeneration.ServiceDef buildServiceFromConceptEvidence(
            EventCatalogEntry entry,
            CorporateEventNormalization normalization,
            CorporateEventPlan plan,
            List<BudgetScopeSignal> budgetSignals,
            List<BudgetLine> budgetLines,
            ControlAccounts controlAccounts,
            boolean catalogNativeBudget) {
        List<String> knownScope = new ArrayList<>(conceptEvidenceForService(entry, normalization, plan));
        List<BudgetScopeSignal> matchingBudgetSignals = budgetSignalsForService(entry, budgetSignals, controlAccounts);
        matchingBudgetSignals.stream()
                .map(BudgetScopeSignal::evidenceText)
                .forEach(knownScope::add);
        // The real funding rows, so the persisted service points at budget the
        // planner can actually open on the Budget page.
        List<String> fundingBudgetLineIds = budgetLinesForService(
                entry, budgetLines, controlAccounts, catalogNativeBudget).stream()
                .map(line -> line.getId().toString())
                .toList();
        List<String> openQuestions = questionsForService(entry, normalization);
        String sourceSection = sourceSectionForService(entry);
        String sourceText = knownScope.isEmpty()
                ? "Catalog baseline for " + entry.displayName()
                : String.join("; ", knownScope);
        String description = serviceDescription(entry, knownScope, normalization, plan);
        List<PlanningPlanGeneration.ServiceRequirementDef> requirements = knownScope.stream()
                .map(item -> new PlanningPlanGeneration.ServiceRequirementDef(
                        null,
                        "CONCEPT_EVIDENCE",
                        item,
                        sourceSection,
                        entry.defaultPriority().name(),
                        false))
                .toList();

        return new PlanningPlanGeneration.ServiceDef(
                entry.slug(),
                entry.displayName(),
                entry.category().name(),
                entry.defaultStatus().name(),
                entry.defaultPriority().name(),
                entry.requiredPhase().name(),
                entry.defaultTiming().name(),
                description,
                new PlanningPlanGeneration.ServiceSourceDef(
                        normalization != null,
                        sourceSection,
                        sourceText,
                        null,
                        knownScope.isEmpty(),
                        knownScope.isEmpty()
                                ? "Service is part of the corporate event baseline and needs planner scoping."
                                : "Service was generated from approved Concept/UOB evidence.",
                        !openQuestions.isEmpty()),
                new PlanningPlanGeneration.ServiceOwnerDef(
                        entry.defaultOwnerRole(),
                        null,
                        null,
                        entry.defaultOwnerRole()),
                new PlanningPlanGeneration.ServiceProviderDef(
                        false, null, "UNKNOWN", "NEEDS_REVIEW", null, null, true),
                new PlanningPlanGeneration.ServiceScopeDef(
                        knownScope,
                        List.of(),
                        conceptExclusions(normalization),
                        openQuestions),
                requirements,
                List.of(),
                null,
                null,
                List.of(),
                List.of(),
                fundingBudgetLineIds,
                List.of(),
                openQuestions.stream()
                        .map(question -> question.length() > 80
                                ? question.substring(0, 80)
                                : question)
                        .toList(),
                List.of(),
                new PlanningPlanGeneration.ServiceReadinessDef(
                        "PARTIALLY_READY",
                        "NOT_READY",
                        "NOT_READY",
                        openQuestions),
                new PlanningPlanGeneration.ServiceLifecycleDef(
                        "COORDINATION",
                        "IDENTIFIED",
                        List.of("Review UOB evidence", "Assign owner", "Confirm provider")),
                entry.workstreamSlug(),
                entry.dependsOnSlugs(),
                entry.riskIfMissing(),
                entry.defaultOwnerRole());
    }

    /**
     * Converts the approved Concept/UOB into concise evidence bullets for the
     * generated service. Each category reads from the section planners expect,
     * with shared objective/audience context added where helpful.
     */
    private List<String> conceptEvidenceForService(
            EventCatalogEntry entry,
            CorporateEventNormalization normalization,
            CorporateEventPlan plan) {
        List<String> evidence = new ArrayList<>();
        if (normalization == null) {
            if (plan.getEventName() != null) {
                evidence.add("Event: " + plan.getEventName());
            }
            return evidence;
        }

        String category = entry.category().name();
        if (category.contains("VENUE") && normalization.venueAndSpaces() != null) {
            var venue = normalization.venueAndSpaces();
            addIfPresent(evidence, "Venue", venue.venueName());
            addIfPresent(evidence, "City", venue.city());
            addIfPresent(evidence, "Required spaces", joinValues(venue.requiredSpaces()));
            addIfPresent(evidence, "Capacity", venue.capacity());
            addIfPresent(evidence, "Accessibility", venue.accessibilityNotes());
        } else if (category.contains("CATERING") && normalization.catering() != null) {
            var catering = normalization.catering();
            addIfPresent(evidence, "Catering style", catering.style());
            addIfPresent(evidence, "Meals", joinValues(catering.meals()));
            addIfPresent(evidence, "Beverage service", catering.beverageService());
            addIfTrue(evidence, "Requires dietary options", catering.hasDietaryOptions());
        } else if (category.contains("REGISTRATION") && normalization.registration() != null) {
            var registration = normalization.registration();
            addIfPresent(evidence, "Registration platform", registration.platform());
            addIfPresent(evidence, "Expected registrations", registration.expectedRegistrations());
            addIfPresent(evidence, "Registration opens", registration.openingDate());
            addIfPresent(evidence, "Registration closes", registration.closingDate());
        } else if ((category.contains("AV") || category.contains("TECHNOLOGY"))
                && normalization.avProductionAndTechnology() != null) {
            var av = normalization.avProductionAndTechnology();
            addIfPresent(evidence, "Technical notes", av.technicalNotes());
            addIfTrue(evidence, "Requires stage", av.requiresStage());
            addIfTrue(evidence, "Requires streaming", av.requiresStreaming());
            addIfTrue(evidence, "Requires recording", av.requiresRecording());
            addIfTrue(evidence, "Requires interpretation", av.requiresInterpretation());
        } else if (category.contains("BRANDING") && normalization.brandingAndSignage() != null) {
            var branding = normalization.brandingAndSignage();
            addIfPresent(evidence, "Branding assets", joinValues(branding.brandingAssets()));
            addIfTrue(evidence, "Requires event branding", branding.requiresEventBranding());
            addIfTrue(evidence, "Requires wayfinding", branding.requiresWayfinding());
            addIfTrue(evidence, "Requires sponsor branding", branding.requiresSponsorBranding());
        } else if (category.contains("COMMUNICATIONS") && normalization.communications() != null) {
            var comms = normalization.communications();
            addIfPresent(evidence, "Internal comms", comms.internalStrategy());
            addIfPresent(evidence, "External comms", comms.externalStrategy());
            addIfPresent(evidence, "Channels", joinValues(comms.channels()));
            addIfPresent(evidence, "Frequency", comms.frequency());
        } else if (category.contains("LEGAL") && normalization.complianceAndGovernance() != null) {
            var compliance = normalization.complianceAndGovernance();
            addIfPresent(evidence, "Governance notes", compliance.governanceNotes());
            addIfTrue(evidence, "Requires insurance", compliance.requiresInsurance());
            addIfTrue(evidence, "Requires risk assessment", compliance.requiresRiskAssessment());
            addIfTrue(evidence, "Requires data protection", compliance.requiresDataProtection());
        } else if (category.contains("PROGRAMME") && normalization.programme() != null) {
            var programme = normalization.programme();
            addIfPresent(evidence, "Format", programme.format());
            addIfPresent(evidence, "Agenda", programme.agendaSummary());
            addIfPresent(evidence, "Sessions", joinValues(programme.sessions()));
            addIfPresent(evidence, "Speakers", joinValues(programme.speakers()));
        } else if (category.contains("GOVERNANCE")) {
            addStakeholderEvidence(evidence, normalization);
        } else if (category.contains("FINANCE") && normalization.budget() != null) {
            var budget = normalization.budget();
            addIfPresent(evidence, "Budget", formatBudget(budget));
            addIfPresent(evidence, "Budget categories", joinValues(budget.categories()));
            addIfPresent(evidence, "Budget notes", budget.notes());
        } else if (category.contains("ACCOMMODATION") && normalization.accommodation() != null) {
            var accommodation = normalization.accommodation();
            addIfPresent(evidence, "Preferred hotel", accommodation.preferredHotel());
            addIfPresent(evidence, "Rooms required",
                    accommodation.roomsRequired() > 0 ? accommodation.roomsRequired() : null);
            addIfPresent(evidence, "Check-in", accommodation.checkInDate());
            addIfPresent(evidence, "Check-out", accommodation.checkOutDate());
        } else if (category.contains("TRANSPORT") && normalization.transportAndLogistics() != null) {
            var transport = normalization.transportAndLogistics();
            addIfPresent(evidence, "Logistics notes", transport.logisticsNotes());
            addIfTrue(evidence, "Requires airport transfers", transport.requiresAirportTransfers());
            addIfTrue(evidence, "Requires shuttle service", transport.requiresShuttleService());
            addIfTrue(evidence, "Requires parking", transport.requiresParking());
        }

        if (normalization.scope() != null) {
            addIfPresent(evidence, "Concept inclusions", joinValues(normalization.scope().inclusions()));
            addIfPresent(evidence, "Deliverables", joinValues(normalization.scope().deliverables()));
        }
        addObjectiveEvidence(evidence, normalization);
        addAudienceEvidence(evidence, normalization);
        return evidence.stream().distinct().limit(8).toList();
    }

    /**
     * Reads the approved Concept estimate as dynamic Coordination evidence.
     * Estimate labels are not fixed taxonomy; every line is carried with a
     * generated id, capability hint, amount, scope reference, and rationale so
     * the catalog reconciler can match whatever the budget engine produced.
     */
    /**
     * Picks the budget line that funds a generated service.
     *
     * Services can reference several funding lines, but the entity carries a
     * single foreign key, so the first match is treated as the primary source
     * of funds. Older saved proposals stored placeholder ids rather than real
     * rows, so anything that is not a UUID is ignored instead of failing the
     * whole generation run.
     */
    private UUID firstBudgetLineId(List<String> budgetLineIds) {
        if (budgetLineIds == null) {
            return null;
        }
        for (String candidate : budgetLineIds) {
            if (candidate == null || candidate.isBlank()) {
                continue;
            }
            try {
                return UUID.fromString(candidate.trim());
            } catch (IllegalArgumentException ignored) {
                // Not a persisted budget line reference; keep looking.
            }
        }
        return null;
    }

    /**
     * Refuses to generate Coordination until the shared budget exists.
     *
     * Workstreams and services are now derived from the imported budget, so
     * running generation beforehand would quietly produce a Master Plan
     * containing only internal responsibility lanes. Failing loudly points the
     * planner at the step they actually missed — importing the approved
     * estimate on the Budget page.
     */
    private void requireImportedBudget(CorporateEventPlan plan) {
        if (approvedBudgetLines(plan).isEmpty()) {
            throw new IllegalStateException(
                    "Import the approved estimate as budget lines before generating the workstream and services plan.");
        }
    }

    /**
     * Reads the planner's actual imported budget lines for this event.
     *
     * These are the real, persisted BudgetLine rows created by "Import as
     * budget lines" on the Budget page — the shared operational budget. This
     * is deliberately NOT the approved estimate document: the estimate is the
     * Concept-stage cost projection, and it only becomes spendable budget once
     * a planner imports it. The two diverge as soon as a planner edits, adds,
     * or removes a line after import, and Coordination must reflect what the
     * event actually has budget for.
     */
    private List<BudgetLine> approvedBudgetLines(CorporateEventPlan plan) {
        if (plan == null || plan.getEventId() == null) {
            return List.of();
        }
        return budgetService.getBudget(plan.getEventId()).lines();
    }

    private List<BudgetScopeSignal> approvedBudgetScopeSignals(CorporateEventPlan plan) {
        if (plan == null || plan.getEventId() == null) {
            return List.of();
        }
        Optional<BudgetEstimateDocument> document = budgetEstimateService.approvedDocument(plan.getEventId());
        if (document.isEmpty() || document.get().draft() == null) {
            return List.of();
        }
        List<BudgetScopeSignal> signals = new ArrayList<>();
        int index = 1;
        for (BudgetEstimateDraft.EstimateLine line : document.get().draft().lines()) {
            if (line == null || line.label() == null || line.label().isBlank()) {
                continue;
            }
            signals.add(new BudgetScopeSignal(
                    "estimate-line-" + index,
                    line.label().trim(),
                    line.scopeReference(),
                    line.capabilityType(),
                    line.estimatedAmount(),
                    line.rationale(),
                    line.confidence()));
            index++;
        }
        return List.copyOf(signals);
    }

    /**
     * Converts the approved estimate into the generation payload's budget
     * structure so the Coordination proposal can keep a traceable budget scope
     * spine without hardcoding any budget-line names.
     */
    private PlanningPlanGeneration.BudgetStructureDef budgetStructureFromSignals(
            List<BudgetScopeSignal> budgetSignals) {
        if (budgetSignals == null || budgetSignals.isEmpty()) {
            return null;
        }
        BigDecimal total = BigDecimal.ZERO;
        List<PlanningPlanGeneration.BudgetLineDef> lines = new ArrayList<>();
        for (BudgetScopeSignal signal : budgetSignals) {
            BigDecimal amount = signal.amount() != null ? signal.amount() : BigDecimal.ZERO;
            total = total.add(amount);
            lines.add(new PlanningPlanGeneration.BudgetLineDef(
                    signal.id(),
                    signal.label(),
                    amount.doubleValue(),
                    signal.notes(),
                    List.of()));
        }
        return new PlanningPlanGeneration.BudgetStructureDef(
                total.doubleValue(),
                null,
                List.copyOf(lines));
    }

    /**
     * Finds approved estimate lines that belong with a catalog service.
     *
     * Matched on the heading the service's lane reports under, with text overlap
     * for event-specific labels that do not classify cleanly. This is evidence
     * attached to a generated service, not a funding decision — the gate that
     * decides whether the service exists at all is
     * {@link #budgetLinesForService}, which works from persisted budget rows.
     */
    private List<BudgetScopeSignal> budgetSignalsForService(
            EventCatalogEntry entry,
            List<BudgetScopeSignal> budgetSignals,
            ControlAccounts controlAccounts) {
        if (budgetSignals == null || budgetSignals.isEmpty()) {
            return List.of();
        }
        String laneHeading = controlAccounts.headingFor(entry.workstreamSlug());
        return budgetSignals.stream()
                .filter(signal -> headingMatchesLane(signal.capability(), laneHeading)
                        || textSignalsMatchService(signal, entry))
                .limit(3)
                .toList();
    }

    /**
     * Provides a soft fallback match for unusual estimate lines by comparing
     * meaningful tokens from the estimate against the catalog service identity.
     */
    private boolean textSignalsMatchService(BudgetScopeSignal signal, EventCatalogEntry entry) {
        return textMatchesService(signal.searchText(), entry);
    }

    /**
     * Shared token-overlap test between arbitrary budget wording and a catalog
     * service.
     *
     * Budget labels are written by the planner or generated from the brief, so
     * they never match catalog identifiers exactly. Keeping this in one place
     * means an imported budget line and an estimate signal are matched by the
     * same rule rather than two heuristics that can drift apart.
     */
    private boolean textMatchesService(String text, EventCatalogEntry entry) {
        Set<String> textTokens = tokens(text);
        if (textTokens.isEmpty()) {
            return false;
        }
        Set<String> serviceTokens = tokens(entry.displayName() + " " + entry.category().name()
                + " " + entry.workstreamSlug());
        textTokens.retainAll(serviceTokens);
        return !textTokens.isEmpty();
    }

    /**
     * Finds the imported budget lines that fund a catalog service.
     *
     * This is the gate that decides whether a service is generated at all.
     *
     * <p>On a catalog-native budget the answer is exact and there is nothing to
     * infer: the estimate, the service, and the budget line all share one slug
     * (ADR-019), so a service is generated when — and only when — a line names
     * it. A service the estimate did not select simply has no line and is not on
     * the plan, which is what makes generation a grouping of the estimate's
     * decision rather than a second, competing selection.
     *
     * <p>The tiers below run only for estimates produced before the catalog
     * became the vocabulary, whose lines carry free text. They are inference,
     * and inference is what produced the reported defect: two lanes report under
     * one chart-of-accounts heading, so a heading match bound a "Catering" line
     * to hotel accommodation and ground transport as readily as to catering.
     * They are kept so plans generated to date still work, and they are not
     * reachable from a budget that speaks the catalog.
     */
    private List<BudgetLine> budgetLinesForService(
            EventCatalogEntry entry,
            List<BudgetLine> budgetLines,
            ControlAccounts controlAccounts,
            boolean catalogNativeBudget) {
        if (budgetLines == null || budgetLines.isEmpty()) {
            return List.of();
        }

        List<BudgetLine> byCatalogIdentity = budgetLines.stream()
                .filter(line -> entry.slug() != null
                        && entry.slug().equals(line.getSourceEstimateRef()))
                .toList();
        if (catalogNativeBudget) {
            return byCatalogIdentity;
        }
        if (!byCatalogIdentity.isEmpty()) {
            return byCatalogIdentity;
        }

        UUID laneId = controlAccounts.idFor(entry.workstreamSlug());
        String laneHeading = controlAccounts.headingFor(entry.workstreamSlug());

        // Tier 1: money already baselined against this service's control account.
        // This is the precise answer and it cannot leak across lanes, so when it
        // exists nothing else is consulted.
        List<BudgetLine> placed = budgetLines.stream()
                .filter(line -> laneId != null && laneId.equals(line.getWorkstreamId()))
                .limit(3)
                .toList();
        if (!placed.isEmpty()) {
            return placed;
        }

        // Tier 2: money not yet placed on any lane. Most lines are in this state
        // until the planner decomposes an imported estimate, so without this the
        // gate would starve and generate almost nothing.
        return budgetLines.stream()
                .filter(line -> line.getWorkstreamId() == null)
                .filter(line -> headingMatchesLane(line.getCapabilityType(), laneHeading)
                        || textMatchesService(line.getLabel(), entry))
                .limit(3)
                .toList();
    }

    /**
     * Whether an unplaced line reports under the same heading as a service's lane.
     *
     * This replaces the old capability-to-service-category switch, which was
     * many-to-many and therefore ambiguous: EVENT_TECHNOLOGY was claimed by two
     * capabilities, MEDIA_PHOTO_VIDEO by two, SECURITY_AND_ACCESS_CONTROL by two.
     * A line could fund a service whose own lane reported under a different
     * heading, which is how the Budget page and the Master Plan came to disagree.
     *
     * Comparing the line's heading with the lane's heading is exact equality on a
     * single vocabulary. It is also slightly narrower than the old switch, never
     * broader — it removes the cross-claimed matches rather than adding any.
     */
    private boolean headingMatchesLane(EventCapability lineCapability, String laneHeading) {
        if (lineCapability == null || laneHeading == null) {
            return false;
        }
        return laneHeading.equals(CostCategoryDefaults.forLegacyCapability(lineCapability));
    }

    /**
     * Where each catalog lane sits, resolved once per generation.
     *
     * Holds the chart-of-accounts heading every lane reports under, and the
     * persisted workstream id where one already exists. The funding gate needs
     * both: the id to recognise money baselined against a specific control
     * account, the heading to place money that has not been decomposed yet.
     */
    private record ControlAccounts(Map<String, String> headingBySlug, Map<String, UUID> idBySlug) {

        String headingFor(String workstreamSlug) {
            return workstreamSlug == null ? null : headingBySlug.get(workstreamSlug);
        }

        UUID idFor(String workstreamSlug) {
            return workstreamSlug == null ? null : idBySlug.get(workstreamSlug);
        }
    }

    /**
     * Builds the lane placement facts for one plan.
     *
     * Lane slugs are matched through {@link #catalogWorkstreamSlug} because the
     * same lane is stored under two code forms, and a mismatch here would silently
     * make every placed budget line invisible to the gate.
     */
    private ControlAccounts controlAccountsFor(CorporateEventPlan plan, String subtypeName) {
        Map<String, String> headingBySlug = new LinkedHashMap<>();
        for (WorkstreamDefinition lane : catalogRegistry.forEventType(EventType.CORPORATE_EVENT)
                .workstreams(subtypeName)) {
            headingBySlug.put(lane.slug(), lane.costCategoryCode());
        }
        Map<String, UUID> idBySlug = new LinkedHashMap<>();
        if (plan.getId() != null) {
            for (Workstream persisted : generationStore.findWorkstreamsByPlanId(plan.getId())) {
                if (persisted.getWorkstreamCode() != null) {
                    idBySlug.putIfAbsent(catalogWorkstreamSlug(persisted.getWorkstreamCode()), persisted.getId());
                }
            }
        }
        return new ControlAccounts(Map.copyOf(headingBySlug), Map.copyOf(idBySlug));
    }

    /**
     * Final write-path reconciliation. Catalog services and UOB/estimate scope
     * are allowed to describe the same operational need, but persistence has one
     * row per service identity and one row per dependency edge.
     */
    private PlanningPlanGeneration reconcileCatalogAndConceptProposal(PlanningPlanGeneration plan) {
        List<PlanningPlanGeneration.ServiceDef> services = uniqueServices(plan.effectiveServices());
        List<PlanningPlanGeneration.WorkstreamDef> workstreams = uniqueWorkstreams(plan.workstreams(), services);
        List<PlanningPlanGeneration.DependencyDef> dependencies = uniqueDependencies(plan.dependencies());
        List<PlanningPlanGeneration.RiskDef> risks = uniqueRisks(plan.risks());
        return new PlanningPlanGeneration(
                plan.eventSummary(),
                plan.objectives(),
                plan.audienceProfile(),
                plan.planningAssumptions(),
                workstreams,
                services,
                services,
                plan.budgetStructure(),
                plan.programmeStructure(),
                plan.stakeholders(),
                dependencies,
                risks,
                plan.communications(),
                plan.sustainability(),
                plan.missingInformationReport(),
                plan.plannerQuestions(),
                plan.readinessScores(),
                plan.validationWarnings());
    }

    /**
     * Keeps the first service for each stable identity. The normalizer may add
     * suffixes when two upstream sources produce equivalent labels; persistence
     * should still treat the catalog identity as canonical.
     */
    private List<PlanningPlanGeneration.ServiceDef> uniqueServices(
            List<PlanningPlanGeneration.ServiceDef> services) {
        Map<String, PlanningPlanGeneration.ServiceDef> byIdentity = new LinkedHashMap<>();
        for (PlanningPlanGeneration.ServiceDef service : services != null ? services
                : List.<PlanningPlanGeneration.ServiceDef>of()) {
            if (service == null) {
                continue;
            }
            String key = stableServiceKey(service);
            byIdentity.putIfAbsent(key, service);
        }
        return List.copyOf(byIdentity.values());
    }

    /**
     * Rebuilds workstream service references against the reconciled service
     * list, preventing stale duplicate ids from surviving into the UI.
     */
    private List<PlanningPlanGeneration.WorkstreamDef> uniqueWorkstreams(
            List<PlanningPlanGeneration.WorkstreamDef> workstreams,
            List<PlanningPlanGeneration.ServiceDef> services) {
        Map<String, PlanningPlanGeneration.WorkstreamDef> byIdentity = new LinkedHashMap<>();
        for (PlanningPlanGeneration.WorkstreamDef workstream : workstreams != null ? workstreams
                : List.<PlanningPlanGeneration.WorkstreamDef>of()) {
            if (workstream == null) {
                continue;
            }
            byIdentity.putIfAbsent(nonBlank(workstream.id(), normalizeKey(workstream.name())),
                    new PlanningPlanGeneration.WorkstreamDef(
                            workstream.id(),
                            workstream.name(),
                            workstream.description(),
                            workstream.ownerRole(),
                            workstream.priority(),
                            workstream.costCategoryCode(),
                            List.of(),
                            workstream.responsibilities(),
                            workstream.tasks()));
        }
        Map<String, List<String>> serviceIdsByWorkstream = new LinkedHashMap<>();
        for (PlanningPlanGeneration.ServiceDef service : services) {
            if (service.workstreamId() == null || service.workstreamId().isBlank()) {
                continue;
            }
            serviceIdsByWorkstream.computeIfAbsent(service.workstreamId(), ignored -> new ArrayList<>())
                    .add(service.id());
        }
        List<PlanningPlanGeneration.WorkstreamDef> reconciled = new ArrayList<>();
        for (PlanningPlanGeneration.WorkstreamDef workstream : byIdentity.values()) {
            if (serviceIdsByWorkstream.getOrDefault(workstream.id(), List.of()).isEmpty()
                    && workstream.responsibilities().isEmpty()) {
                continue;
            }
            reconciled.add(new PlanningPlanGeneration.WorkstreamDef(
                    workstream.id(),
                    workstream.name(),
                    workstream.description(),
                    workstream.ownerRole(),
                    workstream.priority(),
                    workstream.costCategoryCode(),
                    serviceIdsByWorkstream.getOrDefault(workstream.id(), List.of()),
                    workstream.responsibilities(),
                    workstream.tasks()));
        }
        return List.copyOf(reconciled);
    }

    /**
     * Deduplicates dependency rows by the same semantic key the database cares
     * about: one directed edge between the same two displayed nodes per plan.
     */
    private List<PlanningPlanGeneration.DependencyDef> uniqueDependencies(
            List<PlanningPlanGeneration.DependencyDef> dependencies) {
        Map<String, PlanningPlanGeneration.DependencyDef> byEdge = new LinkedHashMap<>();
        for (PlanningPlanGeneration.DependencyDef dependency : dependencies != null ? dependencies
                : List.<PlanningPlanGeneration.DependencyDef>of()) {
            if (dependency == null) {
                continue;
            }
            String from = nonBlank(dependency.fromNode(), dependency.fromId());
            String to = nonBlank(dependency.toNode(), dependency.toId());
            if (from == null || to == null) {
                continue;
            }
            byEdge.putIfAbsent(normalizeKey(from) + "->" + normalizeKey(to), dependency);
        }
        return List.copyOf(byEdge.values());
    }

    /** Keeps generated risk rows unique by stable id or normalized risk text. */
    private List<PlanningPlanGeneration.RiskDef> uniqueRisks(List<PlanningPlanGeneration.RiskDef> risks) {
        Map<String, PlanningPlanGeneration.RiskDef> byRisk = new LinkedHashMap<>();
        for (PlanningPlanGeneration.RiskDef risk : risks != null ? risks : List.<PlanningPlanGeneration.RiskDef>of()) {
            if (risk == null) {
                continue;
            }
            byRisk.putIfAbsent(nonBlank(risk.id(), normalizeKey(risk.risk())), risk);
        }
        return List.copyOf(byRisk.values());
    }

    /** Chooses the most stable service identity available for reconciliation. */
    private String stableServiceKey(PlanningPlanGeneration.ServiceDef service) {
        return nonBlank(service.id(), normalizeKey(service.serviceName() + ":" + service.category()));
    }

    /** Lowercase tokenization used only for loose text matching. */
    /**
     * Words that carry no domain meaning and must never be the reason a budget
     * line is considered to fund a service.
     *
     * Catalog identifiers are full of connective words ("catering-and-
     * hospitality", "venue-and-space"), so without this list a line labelled
     * "Venue and facilities" would match catering purely on the word "and".
     */
    private static final Set<String> MATCH_STOPWORDS = Set.of(
            "and", "the", "for", "with", "from", "into", "onto", "per", "via",
            "any", "all", "our", "its", "not", "event", "events",
            "management", "services", "service", "support", "general", "other",
            "misc", "cost", "costs", "budget", "line", "lines", "total", "fees",
            "fee", "package", "packages", "provider", "providers");

    private Set<String> tokens(String value) {
        if (value == null || value.isBlank()) {
            return Set.of();
        }
        Set<String> result = new HashSet<>();
        for (String token : value.toLowerCase(Locale.ROOT).split("[^a-z0-9]+")) {
            if (token.length() > 2 && !MATCH_STOPWORDS.contains(token)) {
                result.add(token);
            }
        }
        return result;
    }

    /** Normalizes arbitrary generated labels into comparison keys. */
    private String normalizeKey(String value) {
        return value == null ? null : value.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-");
    }

    /** Returns the first non-blank candidate, or null when none are usable. */
    private String nonBlank(String first, String second) {
        if (first != null && !first.isBlank()) {
            return first;
        }
        return second != null && !second.isBlank() ? second : null;
    }

    /** Small value object for approved estimate lines used as scope evidence. */
    private record BudgetScopeSignal(
            String id,
            String label,
            String scopeReference,
            EventCapability capability,
            BigDecimal amount,
            String rationale,
            String confidence) {

        /** Planner-readable evidence attached to matched services. */
        String evidenceText() {
            StringBuilder builder = new StringBuilder("Budget estimate: ").append(label);
            if (amount != null) {
                builder.append(" (").append(amount).append(")");
            }
            if (scopeReference != null && !scopeReference.isBlank()) {
                builder.append("; Scope: ").append(scopeReference);
            }
            if (rationale != null && !rationale.isBlank()) {
                builder.append("; Rationale: ").append(rationale);
            }
            return builder.toString();
        }

        /** Notes carried into the generated proposal budget structure. */
        String notes() {
            List<String> parts = new ArrayList<>();
            if (scopeReference != null && !scopeReference.isBlank()) {
                parts.add("Scope: " + scopeReference);
            }
            if (rationale != null && !rationale.isBlank()) {
                parts.add("Rationale: " + rationale);
            }
            if (confidence != null && !confidence.isBlank()) {
                parts.add("Confidence: " + confidence);
            }
            return String.join("; ", parts);
        }

        /** Searchable text for fuzzy matching against catalog service labels. */
        String searchText() {
            return String.join(" ",
                    label != null ? label : "",
                    scopeReference != null ? scopeReference : "",
                    rationale != null ? rationale : "",
                    capability != null ? BudgetCategoryDefaults.categoryFor(capability) : "");
        }
    }

    /**
     * Adds primary event goals so every generated service remains tied to why the
     * event exists.
     */
    private void addObjectiveEvidence(List<String> evidence, CorporateEventNormalization normalization) {
        if (normalization.objectives() == null)
            return;
        addIfPresent(evidence, "Primary objective", normalization.objectives().primaryObjective());
        addIfPresent(evidence, "Success criteria", normalization.objectives().successCriteria());
        addIfPresent(evidence, "KPIs", joinValues(normalization.objectives().kpis()));
    }

    /**
     * Adds audience scale/profile because many Coordination decisions depend on who
     * is attending.
     */
    private void addAudienceEvidence(List<String> evidence, CorporateEventNormalization normalization) {
        if (normalization.audience() == null)
            return;
        var audience = normalization.audience();
        addIfPresent(evidence, "Audience", audience.audienceProfile());
        addIfPresent(evidence, "Attendance", audience.planningAttendance());
        addIfPresent(evidence, "Audience segments", joinValues(audience.audienceSegments()));
    }

    /** Adds stakeholder context for governance/service-owner work. */
    private void addStakeholderEvidence(List<String> evidence, CorporateEventNormalization normalization) {
        if (normalization.stakeholders() == null)
            return;
        normalization.stakeholders().stream()
                .filter(stakeholder -> stakeholder != null)
                .limit(4)
                .forEach(stakeholder -> addIfPresent(evidence,
                        "Stakeholder",
                        joinValues(nullableValues(
                                stakeholder.role(),
                                stakeholder.name(),
                                stakeholder.organisation()))));
    }

    /**
     * Keeps open UOB questions attached to relevant generated services for planner
     * review.
     */
    private List<String> questionsForService(
            EventCatalogEntry entry,
            CorporateEventNormalization normalization) {
        if (normalization == null || normalization.clarificationQuestions() == null)
            return List.of();
        String section = sourceSectionForService(entry);
        return normalization.clarificationQuestions().stream()
                .filter(question -> question != null && question.question() != null)
                .filter(question -> question.fieldPath() == null
                        || question.fieldPath().toLowerCase().contains(section.toLowerCase())
                        || section.equals("scope")
                        || section.equals("objectives"))
                .map(CorporateEventNormalization.ClarificationQuestionItem::question)
                .distinct()
                .limit(4)
                .toList();
    }

    /** Maps catalog categories back to UOB section names the planner recognizes. */
    private String sourceSectionForService(EventCatalogEntry entry) {
        String category = entry.category().name();
        if (category.contains("VENUE"))
            return "venueAndSpaces";
        if (category.contains("CATERING"))
            return "catering";
        if (category.contains("REGISTRATION"))
            return "registration";
        if (category.contains("AV") || category.contains("TECHNOLOGY"))
            return "avProductionAndTechnology";
        if (category.contains("BRANDING"))
            return "brandingAndSignage";
        if (category.contains("COMMUNICATIONS"))
            return "communications";
        if (category.contains("LEGAL"))
            return "complianceAndGovernance";
        if (category.contains("PROGRAMME"))
            return "programme";
        if (category.contains("GOVERNANCE"))
            return "stakeholders";
        if (category.contains("FINANCE"))
            return "budget";
        if (category.contains("ACCOMMODATION"))
            return "accommodation";
        if (category.contains("TRANSPORT"))
            return "transportAndLogistics";
        return "scope";
    }

    /**
     * Produces readable service-summary copy from the strongest Concept evidence.
     */
    private String serviceDescription(
            EventCatalogEntry entry,
            List<String> evidence,
            CorporateEventNormalization normalization,
            CorporateEventPlan plan) {
        String eventName = eventNameFrom(normalization, plan);
        if (evidence.isEmpty()) {
            return entry.displayName() + " is required for " + eventName
                    + "; planner scoping is still needed.";
        }
        String objective = normalization != null && normalization.objectives() != null
                ? normalization.objectives().primaryObjective()
                : null;
        String summary = entry.displayName() + " for " + eventName + ": "
                + String.join("; ", evidence.stream().limit(3).toList());
        if (objective != null && !objective.isBlank() && !summary.contains(objective)) {
            summary += "; Primary objective: " + objective;
        }
        return summary + ".";
    }

    /**
     * Carries approved Concept exclusions into service scope so planners see
     * boundaries.
     */
    private List<String> conceptExclusions(CorporateEventNormalization normalization) {
        if (normalization == null || normalization.scope() == null || normalization.scope().exclusions() == null)
            return List.of();
        return normalization.scope().exclusions().stream()
                .filter(value -> value != null && !value.isBlank())
                .toList();
    }

    /** Chooses the best event name available from the UOB or plan aggregate. */
    private String eventNameFrom(CorporateEventNormalization normalization, CorporateEventPlan plan) {
        if (normalization != null
                && normalization.eventIdentity() != null
                && normalization.eventIdentity().eventName() != null
                && !normalization.eventIdentity().eventName().isBlank()) {
            return normalization.eventIdentity().eventName();
        }
        return plan.getEventName() != null ? plan.getEventName() : "this event";
    }

    /** Adds a label/value evidence item when the value is known. */
    private void addIfPresent(List<String> evidence, String label, Object value) {
        if (value == null)
            return;
        String text = value.toString();
        if (!text.isBlank()) {
            evidence.add(label + ": " + text);
        }
    }

    /** Adds a label-only evidence item for true boolean requirements. */
    private void addIfTrue(List<String> evidence, String label, boolean value) {
        if (value) {
            evidence.add(label);
        }
    }

    /** Joins non-empty UOB values for compact service evidence. */
    private String joinValues(List<String> values) {
        if (values == null)
            return null;
        String joined = values.stream()
                .filter(value -> value != null && !value.isBlank())
                .reduce((left, right) -> left + ", " + right)
                .orElse(null);
        return joined != null && !joined.isBlank() ? joined : null;
    }

    /** Builds a list that may receive nullable source values before filtering. */
    private List<String> nullableValues(String... values) {
        List<String> result = new ArrayList<>();
        for (String value : values) {
            result.add(value);
        }
        return result;
    }

    /** Formats the UOB budget into a short evidence string. */
    private String formatBudget(CorporateEventNormalization.Budget budget) {
        if (budget == null || budget.total() == null)
            return null;
        return (budget.currency() != null ? budget.currency() + " " : "") + budget.total();
    }

    // Deleted: defaultWorkstreams, defaultServices, defaultDependencies,
    // defaultRisks.
    // Replaced by catalog-driven deterministicPlanGeneration.

    PlanningPlanGeneration.ReadinessScoresDef buildReadinessScores(
            CorporateEventNormalization normalization) {
        // A freshly generated plan has no scoped services yet, so readiness starts at
        // 0.
        // Live readiness is derived from service lifecycle progress at read time
        // (PlanningDashboardSnapshotService), not from this generation-time snapshot.
        java.util.List<String> planningMissing = new java.util.ArrayList<>();
        if (normalization != null) {
            if (normalization.eventIdentity() == null
                    || normalization.eventIdentity().eventName() == null) {
                planningMissing.add("eventName");
            }
            if (normalization.eventIdentity() == null
                    || normalization.eventIdentity().dates() == null
                    || normalization.eventIdentity().dates().isEmpty()) {
                planningMissing.add("eventDate");
            }
            if (normalization.audience() == null
                    || normalization.audience().onsitePlanningCount() == null) {
                planningMissing.add("onsitePlanningCount");
            }
            if (normalization.objectives() == null
                    || normalization.objectives().primaryObjective() == null) {
                planningMissing.add("primaryObjective");
            }
        }

        return new PlanningPlanGeneration.ReadinessScoresDef(
                new PlanningPlanGeneration.PhaseScoreDef(0, "NOT_READY", planningMissing),
                new PlanningPlanGeneration.PhaseScoreDef(0, "NOT_READY",
                        List.of("supplierContractStatus", "supplierContacts", "procurementApprovals")),
                new PlanningPlanGeneration.PhaseScoreDef(0, "NOT_READY",
                        List.of("runOfShow", "securityPlan", "emergencyPlan", "loadInSchedule")));
    }

    private List<String> buildFallbackObjectives(
            CorporateEventNormalization normalization,
            CorporateEventPlan plan) {
        if (normalization != null && normalization.objectives() != null) {
            List<String> result = new ArrayList<>();
            if (normalization.objectives().primaryObjective() != null) {
                result.add(normalization.objectives().primaryObjective());
            }
            if (normalization.objectives().secondaryObjectives() != null) {
                result.addAll(normalization.objectives().secondaryObjectives());
            }
            if (!result.isEmpty())
                return List.copyOf(result);
        }
        return List.of(
                plan.getEventName() != null
                        ? "Deliver a successful " + plan.getEventName()
                        : "Deliver a successful corporate event");
    }

    private PlanningPlanGeneration enrichFromBigIdea(
            PlanningPlanGeneration plan,
            String bigIdeaJson) {
        BigIdea bigIdea = parseBigIdea(bigIdeaJson);
        if (bigIdea == null || !"APPROVED".equals(bigIdea.status()))
            return plan;

        List<String> objectives = new ArrayList<>(
                plan.objectives() != null ? plan.objectives() : List.of());
        if (bigIdea.businessObjective() != null
                && !bigIdea.businessObjective().isBlank()
                && objectives.stream().noneMatch(
                        obj -> obj != null && obj.contains(bigIdea.businessObjective()))) {
            objectives.add(bigIdea.businessObjective());
        }

        String eventSummary = plan.eventSummary();
        if (eventSummary == null || eventSummary.isBlank()) {
            StringBuilder summary = new StringBuilder();
            if (bigIdea.bigIdea() != null && !bigIdea.bigIdea().isBlank()) {
                summary.append(bigIdea.bigIdea());
            }
            if (bigIdea.theme() != null && !bigIdea.theme().isBlank()) {
                if (!summary.isEmpty())
                    summary.append(" — ");
                summary.append("Theme: ").append(bigIdea.theme());
            }
            if (!summary.isEmpty())
                eventSummary = summary.toString();
        }

        String audienceProfile = plan.audienceProfile();
        if ((audienceProfile == null || audienceProfile.isBlank())
                && bigIdea.primaryAudience() != null
                && !bigIdea.primaryAudience().isBlank()) {
            audienceProfile = bigIdea.primaryAudience();
        }

        return new PlanningPlanGeneration(
                eventSummary, List.copyOf(objectives), audienceProfile,
                plan.planningAssumptions(), plan.workstreams(), plan.services(),
                plan.requiredServices(), plan.budgetStructure(), plan.programmeStructure(),
                plan.stakeholders(), plan.dependencies(), plan.risks(),
                plan.communications(), plan.sustainability(),
                plan.missingInformationReport(), plan.plannerQuestions(),
                plan.readinessScores(), plan.validationWarnings());
    }

    private BigIdea parseBigIdea(String bigIdeaJson) {
        if (bigIdeaJson == null || bigIdeaJson.isBlank())
            return null;
        try {
            return objectMapper.readValue(bigIdeaJson, BigIdea.class);
        } catch (Exception e) {
            log.debug("Could not parse Big Idea JSON: {}", e.getMessage());
            return null;
        }
    }

    private PlanningPlanGeneration enrichObjectivesFromNormalization(
            PlanningPlanGeneration plan,
            CorporateEventNormalization normalization) {
        if (normalization == null || normalization.objectives() == null)
            return plan;
        if (normalization.objectives().primaryObjective() == null
                && (normalization.objectives().secondaryObjectives() == null
                        || normalization.objectives().secondaryObjectives().isEmpty())) {
            return plan;
        }

        List<String> current = plan.objectives();
        boolean hasSpecificObjectives = current != null && !current.isEmpty()
                && current.stream().anyMatch(obj -> !isGenericObjective(obj));
        if (hasSpecificObjectives)
            return plan;

        List<String> merged = new ArrayList<>();
        if (normalization.objectives().primaryObjective() != null) {
            merged.add(normalization.objectives().primaryObjective());
        }
        if (normalization.objectives().secondaryObjectives() != null) {
            merged.addAll(normalization.objectives().secondaryObjectives());
        }

        log.info("Enriched plan with {} objectives from normalization", merged.size());
        return new PlanningPlanGeneration(
                plan.eventSummary(), List.copyOf(merged), plan.audienceProfile(),
                plan.planningAssumptions(), plan.workstreams(), plan.services(),
                plan.requiredServices(), plan.budgetStructure(), plan.programmeStructure(),
                plan.stakeholders(), plan.dependencies(), plan.risks(),
                plan.communications(), plan.sustainability(),
                plan.missingInformationReport(), plan.plannerQuestions(),
                plan.readinessScores(), plan.validationWarnings());
    }

    private boolean isGenericObjective(String objective) {
        if (objective == null || objective.isBlank())
            return true;
        String lower = objective.trim().toLowerCase();
        return lower.contains("deliver a successful")
                || lower.contains("successful corporate event")
                || lower.contains("successful event")
                || lower.equals("corporate event planning phase plan")
                || lower.startsWith("plan and execute")
                || lower.startsWith("ensure a successful");
    }

    private Priority parsePriority(String value) {
        if (value == null)
            return Priority.MEDIUM;
        try {
            return Priority.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return Priority.MEDIUM;
        }
    }

    private ServiceRequirementStatus parseServiceStatus(String value) {
        if (value == null)
            return ServiceRequirementStatus.REQUIRED;
        try {
            return ServiceRequirementStatus.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return ServiceRequirementStatus.REQUIRED;
        }
    }

    private PhaseScope parsePhaseScope(String value) {
        if (value == null)
            return PhaseScope.PLANNING;
        try {
            return PhaseScope.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return PhaseScope.PLANNING;
        }
    }

    private ServiceTiming parseServiceTiming(String value) {
        if (value == null)
            return ServiceTiming.PRE_EVENT;
        try {
            return ServiceTiming.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return ServiceTiming.PRE_EVENT;
        }
    }

    private DependencyType parseDependencyType(String value) {
        if (value == null)
            return DependencyType.FS;
        try {
            return DependencyType.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return DependencyType.FS;
        }
    }

    private DependencyNodeType parseDependencyNodeType(String value) {
        if (value == null)
            return DependencyNodeType.SERVICE;
        try {
            return DependencyNodeType.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return DependencyNodeType.SERVICE;
        }
    }

    private String serialize(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }

    /**
     * Rehydrates a saved Coordination proposal from JSON. A malformed proposal is
     * treated as absent so the caller can regenerate from the current locked
     * Concept baseline instead of committing corrupt data.
     */
    private Optional<PlanningPlanGeneration> deserializeProposal(String json) {
        try {
            return Optional.of(objectMapper.readValue(json, PlanningPlanGeneration.class));
        } catch (Exception e) {
            log.warn("Stored Coordination proposal could not be read; it will be regenerated.", e);
            return Optional.empty();
        }
    }

    private <T> List<T> deserializeList(String json, Class<T> elementClass) {
        try {
            return objectMapper.readValue(json,
                    objectMapper.getTypeFactory().constructCollectionType(List.class, elementClass));
        } catch (Exception e) {
            return List.of();
        }
    }

    @Transactional
    public void updateServiceLifecycle(UUID planId, UUID serviceId, String lifecycleStatus) {
        generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        ServiceRequirement service = generationStore.findServiceById(serviceId)
                .orElseThrow(() -> new IllegalArgumentException("Service not found: " + serviceId));
        if (!service.getPlanId().equals(planId)) {
            throw new IllegalArgumentException("Service does not belong to plan");
        }
        try {
            service.setLifecycleStatus(ServiceRequirementLifecycle.valueOf(lifecycleStatus));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid lifecycle status: " + lifecycleStatus);
        }
        generationStore.saveService(service);
    }
}
