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
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.planning.domain.enums.*;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.domain.planning.*;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.planning.SystemRulePlanningIssueService;
import org.i19n.eventorch.modules.event.planning.application.port.CorporatePlanGenerationStore;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.shared.TenantContext;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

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

    private static final String COORDINATION_CATALOG_VERSION = "corporate-event-catalog-v1";

    private final CorporatePlanGenerationStore generationStore;
    private final BriefUnderstandingService briefUnderstandingService;
    private final PlanningServiceNormalizer planningServiceNormalizer;
    private final EventPlanningCatalogRegistry catalogRegistry;
    private final PlanReadinessEvaluator planReadinessEvaluator;
    private final PlanningDashboardSnapshotService planningDashboardSnapshotService;
    private final SystemRulePlanningIssueService systemRulePlanningIssueService;
    private final EventCollaborationService collaborationService;
    private final EventTeamMemberPort teamMemberPort;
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
        boolean hasProposal = plan.getCoordinationProposalJson() != null && !plan.getCoordinationProposalJson().isBlank();
        boolean proposalCurrent = conceptLocked
                && hasProposal
                && plan.getCoordinationProposalFromConceptLockedAt() != null
                && plan.getCoordinationProposalFromConceptLockedAt().equals(event.getConceptLockedAt())
                && COORDINATION_CATALOG_VERSION.equals(plan.getCoordinationProposalCatalogVersion());
        boolean committedCurrent = conceptLocked && isAlreadyGeneratedForCurrentBaseline(plan, event);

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
                message);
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

        persistWorkstreams(planId, generatedPlan.workstreams());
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

        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null
                ? plan.getPrimarySubtype().name()
                : null;
        List<EventCatalogEntry> baseline = EventPlanningCatalog.toEntries(
                catalog.resolvedWorkstreams(subtypeName, normalization));

        // Deterministic generation: plan structure comes from the corporate catalog.
        // AI is used upstream for brief extraction/normalization, never to author the
        // executable Coordination structure directly.
        PlanningPlanGeneration generatedPlan = deterministicPlanGeneration(plan, classification, normalization);
        generatedPlan = enrichObjectivesFromNormalization(generatedPlan, normalization);
        generatedPlan = enrichFromBigIdea(generatedPlan, plan.getBigIdeaJson());
        generatedPlan = planningServiceNormalizer.mergeWithCatalog(generatedPlan, baseline);
        return planningServiceNormalizer.normalize(generatedPlan);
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
        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<EventCatalogEntry> baseline = EventPlanningCatalog.toEntries(
                catalog.resolvedWorkstreams(subtypeName, normalization));
        generatedPlan = planningServiceNormalizer.mergeWithCatalog(generatedPlan, baseline);
        return planningServiceNormalizer.normalize(generatedPlan);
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

    public org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogResponse getAvailableWorkstreamServices(
            UUID planId, String workstreamSlug) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;

        // workstreamSlug is the normalizer code, e.g.
        // "workstream-budget-financial-control".
        // Catalog entries use the raw slug, e.g. "budget-financial-control".
        String catalogSlug = workstreamSlug.startsWith("workstream-")
                ? workstreamSlug.substring("workstream-".length())
                : workstreamSlug;

        // ── Catalog entries for this workstream
        // ─────────────────────────────────────────
        var catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        var catalogEntries = catalog.workstreams(subtypeName).stream()
                .filter(workstream -> catalogSlug.equals(workstream.slug()))
                .flatMap(workstream -> EventPlanningCatalog.toEntries(List.of(workstream)).stream())
                .toList();

        Set<String> catalogSlugs = catalogEntries.stream()
                .map(org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry::slug)
                .collect(java.util.stream.Collectors.toSet());

        // ── All DB service requirements for this workstream
        // ─────────────────────────────
        List<ServiceRequirement> wsDbServices = generationStore.findServicesForCatalog(planId).stream()
                .filter(s -> workstreamSlug.equals(s.getWorkstreamId()) && s.getServiceCode() != null)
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
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;

        String catalogSlug = workstreamSlug.startsWith("workstream-")
                ? workstreamSlug.substring("workstream-".length())
                : workstreamSlug;

        // If a row already exists (e.g. previously deactivated), just flip it back on.
        Optional<ServiceRequirement> existing = findBySlugBothForms(planId, workstreamSlug, serviceSlug);
        if (existing.isPresent()) {
            ServiceRequirement sr = existing.get();
            sr.setActive(true);
            sr.setUpdatedAt(Instant.now());
            return generationStore.saveService(sr);
        }

        WorkstreamDefinition catalogWorkstream = catalogRegistry.forEventType(EventType.CORPORATE_EVENT)
                .workstreams(subtypeName).stream()
                .filter(workstream -> catalogSlug.equals(workstream.slug()))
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
        sr.setWorkstreamId(workstreamSlug);
        sr.setSuggestedOwnerRole(service.defaultOwnerRole());
        sr.setRiskIfMissing(service.riskIfMissing());
        sr.setActive(true);
        sr.setCreatedAt(Instant.now());
        sr.setUpdatedAt(Instant.now());
        return generationStore.saveService(sr);
    }

    @Transactional
    public void removeCatalogService(UUID planId, String workstreamSlug, String serviceSlug) {
        // Set active=false so the service stays visible in the modal as inactive (never
        // delete).
        findBySlugBothForms(planId, workstreamSlug, serviceSlug).ifPresent(sr -> {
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

    public List<Workstream> getWorkstreams(UUID planId) {
        return generationStore.findActiveWorkstreams(planId);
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
        if (moveToWorkstreamId != null) {
            Workstream target = generationStore.findWorkstreamById(moveToWorkstreamId)
                    .orElseThrow(() -> new IllegalArgumentException("Target " +
                            "workstream not found: " + moveToWorkstreamId));
            if (!planId.equals(target.getPlanId())) {
                throw new IllegalArgumentException("Target workstream does not belong to plan: " + planId);
            }
            targetCode = target.getWorkstreamCode();
        }

        List<ServiceRequirement> services = generationStore.findActiveServices(planId).stream()
                .filter(s -> workstream.getWorkstreamCode().equals(s.getWorkstreamId()))
                .toList();

        for (ServiceRequirement service : services) {
            service.setWorkstreamId(targetCode);
        }
        generationStore.saveServices(services);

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
                case "workstreamId" -> setNullableString(sr::setWorkstreamId, entry.getValue());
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
        generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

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
        sr.setWorkstreamId(workstreamId);
        sr.setDescription(description);
        sr.setSuggestedOwnerRole(suggestedOwnerRole);
        sr.setActive(true);
        sr.setCreatedAt(Instant.now());
        sr.setUpdatedAt(Instant.now());
        return generationStore.saveService(sr);
    }

    @Transactional
    public ServiceRequirement duplicateServiceRequirement(UUID planId, UUID serviceId) {
        ServiceRequirement original = generationStore.findServiceById(serviceId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Service not found: " + serviceId));
        if (!planId.equals(original.getPlanId())) {
            throw new IllegalArgumentException("Service does not belong to plan: " + planId);
        }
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
        copy.setWorkstreamId(original.getWorkstreamId());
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

    private static String generateServiceCode(String name, UUID id) {
        String alpha = name.toUpperCase().replaceAll("[^A-Z]", "");
        String prefix = alpha.isEmpty() ? "SRVC"
                : alpha.length() >= 4 ? alpha.substring(0, 4)
                        : (alpha + "XXXX").substring(0, 4);
        String idHex = id.toString().replace("-", "").toUpperCase();
        return prefix + "-" + idHex.substring(0, 4);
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

    private void persistWorkstreams(UUID planId,
            List<PlanningPlanGeneration.WorkstreamDef> defs) {
        generationStore.deleteWorkstreamsByPlanId(planId);
        for (PlanningPlanGeneration.WorkstreamDef def : defs) {
            Workstream w = new Workstream();
            w.setId(UUID.randomUUID());
            w.setPlanId(planId);
            w.setWorkstreamCode(def.id());
            w.setName(def.name());
            w.setDescription(def.description());
            w.setOwnerRole(def.ownerRole());
            w.setPriority(parsePriority(def.priority()));
            w.setCreatedAt(Instant.now());
            w.setUpdatedAt(Instant.now());
            generationStore.saveWorkstream(w);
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

    private void persistServiceRequirements(UUID planId,
            List<PlanningPlanGeneration.ServiceDef> defs) {
        generationStore.deleteServicesByPlanId(planId);
        for (PlanningPlanGeneration.ServiceDef def : defs) {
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
            sr.setSourceJson(serialize(def.source()));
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
            sr.setRiskIdsJson(serialize(def.riskIds()));
            sr.setBudgetLineIdsJson(serialize(def.budgetLineIds()));
            sr.setProgrammeItemIdsJson(serialize(def.programmeItemIds()));
            sr.setMissingFieldIdsJson(serialize(def.missingFieldIds()));
            sr.setCoordinationRulesJson(serialize(def.coordinationRules()));
            sr.setReadinessJson(serialize(def.readiness()));
            sr.setLifecycleJson(serialize(def.lifecycle()));
            sr.setValidationWarningsJson("[]");
            sr.setRiskIfMissing(def.riskIfMissing());
            sr.setSuggestedOwnerRole(def.suggestedOwnerRole());
            sr.setSubtypeSpecific(false);
            sr.setCreatedAt(Instant.now());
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

    private void persistDependencyEdges(UUID planId,
            List<PlanningPlanGeneration.DependencyDef> defs) {
        generationStore.deleteDependencyEdgesByPlanId(planId);
        for (PlanningPlanGeneration.DependencyDef def : defs) {
            DependencyEdge edge = new DependencyEdge();
            edge.setId(UUID.randomUUID());
            edge.setPlanId(planId);
            edge.setDependencyCode(def.id());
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
            edge.setCreatedAt(Instant.now());
            edge.setUpdatedAt(Instant.now());
            generationStore.saveDependencyEdge(edge);
        }
    }

    private void persistRiskItems(UUID planId, List<PlanningPlanGeneration.RiskDef> defs) {
        generationStore.deleteRiskItemsByPlanId(planId);
        for (PlanningPlanGeneration.RiskDef def : defs) {
            RiskItem risk = new RiskItem();
            risk.setId(UUID.randomUUID());
            risk.setPlanId(planId);
            risk.setRiskCode(def.id());
            risk.setRisk(def.risk());
            risk.setLikelihood(parsePriority(def.likelihood()));
            risk.setImpact(parsePriority(def.impact()));
            risk.setMitigation(def.mitigation());
            risk.setLinkedServiceIdsJson(serialize(def.linkedServiceIds()));
            risk.setPhase("PLANNING");
            risk.setCreatedAt(Instant.now());
            risk.setUpdatedAt(Instant.now());
            generationStore.saveRiskItem(risk);
        }
    }

    private PlanningPlanGeneration deterministicPlanGeneration(
            CorporateEventPlan plan,
            CorporateEventClassification classification,
            CorporateEventNormalization normalization) {
        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<WorkstreamDefinition> catalogWorkstreams = catalog.resolvedWorkstreams(subtypeName, normalization);
        List<EventCatalogEntry> baseline = EventPlanningCatalog.toEntries(catalogWorkstreams);
        List<RiskTemplate> riskTemplates = catalog.defaultRisks(subtypeName);

        List<PlanningPlanGeneration.WorkstreamDef> workstreams = catalogWorkstreams.stream()
                .map(w -> new PlanningPlanGeneration.WorkstreamDef(
                        w.slug(), w.displayName(),
                        w.description(),
                        w.defaultOwnerRole(),
                        w.defaultPriority().name(),
                        List.of(), List.of()))
                .toList();

        List<PlanningPlanGeneration.ServiceDef> services = baseline.stream()
                .map(e -> new PlanningPlanGeneration.ServiceDef(
                        e.displayName(), e.category().name(),
                        e.defaultStatus().name(),
                        e.requiredPhase().name(),
                        e.defaultTiming().name(),
                        "Added from corporate event catalog baseline.",
                        e.dependsOnSlugs(), e.riskIfMissing(),
                        e.defaultOwnerRole()))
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
                null, null, List.of(),
                List.of(), risks, null, null,
                List.of("Detailed attendee profile", "Budget breakdown"),
                List.of("Please confirm the expected attendance and budget"),
                buildReadinessScores(normalization), List.of());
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
