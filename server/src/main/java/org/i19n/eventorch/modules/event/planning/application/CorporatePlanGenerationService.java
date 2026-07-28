package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.CapabilityPlan;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.TaskDefinition;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CapabilityCatalogListResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CapabilityCatalogResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CapabilityCatalogServiceResponse;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanningServiceNormalizer;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanReadinessEvaluator;
import org.i19n.eventorch.modules.event.planning.application.exception.PlanNotReadyForApprovalException;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ServiceDefinition;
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
 * Coordination capability/service/task plan.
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
    private final WorkItemPort workItemPort;
    private final BudgetEstimateService budgetEstimateService;
    private final BudgetService budgetService;
    private final TenantContext tenantContext;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    /**
     * Generates Coordination services and tasks from the current locked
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
     * operational service, task, dependency, or risk rows.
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
                    "The current event concept must be client-approved and locked before the services and tasks plan can be generated.");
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
        boolean servicesGenerated = !generationStore.findActiveServices(planId).isEmpty();
        boolean budgetChangedSinceGeneration = budgetChangedSince(plan);

        CoordinationProposalStatus.State state;
        String message;
        if (!conceptLocked) {
            state = CoordinationProposalStatus.State.NOT_READY;
            message = "Concept must be approved and locked before Coordination can be proposed.";
        } else if (committedCurrent) {
            state = CoordinationProposalStatus.State.COMMITTED;
            message = "The plan is up to date with the approved Concept and the current budget.";
        } else if (budgetChangedSinceGeneration && servicesGenerated) {
            // The Concept is unchanged, so this is not the generic stale case:
            // the money moved underneath lanes that were derived from it.
            state = CoordinationProposalStatus.State.BUDGET_CHANGED;
            message = plan.getCoordinationBudgetFingerprint() == null
                    // No recorded baseline, so drift is unproven rather than
                    // known. Say that plainly instead of asserting a change.
                    ? "This plan cannot be matched to the current budget. "
                            + "Update them so the services match what the budget now funds."
                    : "The budget has changed since this plan was generated. "
                            + "Update them so the services match what the budget now funds.";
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
                servicesGenerated,
                budgetChangedSinceGeneration,
                message);
    }

    /**
     * Whether the budget has moved since the lanes were generated.
     *
     * <p>Generation reads the budget lines to decide which services exist, so a
     * line added, re-costed, or removed afterwards means the committed plan no
     * longer reflects the money it was built from.
     *
     * <p>Compares a fingerprint of the whole funded line set rather than the
     * newest line's timestamp, because a <em>deleted</em> line takes its
     * timestamp with it: the edit that removes funding — the one that should
     * retire a lane — is precisely the one a timestamp scan cannot see.
     *
     * <p>Answers false before anything is generated: there is nothing to be
     * stale relative to, and the entry prompt handles that case on its own.
     */
    private boolean budgetChangedSince(CorporateEventPlan plan) {
        if (plan.getCoordinationGeneratedAt() == null || plan.getEventId() == null) {
            return false;
        }
        String generatedFrom = plan.getCoordinationBudgetFingerprint();
        // Lanes generated before the fingerprint was recorded. The budget they
        // came from is unknowable, so "unchanged" cannot be established — and
        // claiming it would strand the plan: the up-to-date state disables the
        // regenerate action, leaving no way to record a baseline and no way to
        // reconcile lanes the budget no longer funds. Treating an unknown
        // baseline as drift keeps the action reachable, and the first
        // regeneration settles it for good.
        if (generatedFrom == null || generatedFrom.isBlank()) {
            return true;
        }
        return !generatedFrom.equals(budgetFingerprint(plan));
    }

    /**
     * Fingerprints the approved budget lines that generation reads.
     *
     * Covers every field generation actually consumes to decide which lanes and
     * services exist — the estimate ref and capability that map a line to a
     * catalog service, plus the amount, since money moving between headings
     * changes what the plan should contain. Sorted so row order never registers
     * as a change, and hashed over the whole set so a removed line is detected
     * by its absence rather than by a timestamp that left with it.
     */
    private String budgetFingerprint(CorporateEventPlan plan) {
        String canonical = approvedBudgetLines(plan).stream()
                .map(line -> String.join("|",
                        String.valueOf(line.getSourceEstimateRef()),
                        String.valueOf(line.getLabel()),
                        String.valueOf(line.getCapabilityType()),
                        line.getAllocatedAmount() != null
                                ? line.getAllocatedAmount().stripTrailingZeros().toPlainString()
                                : "0"))
                .sorted()
                .collect(Collectors.joining("\n"));
        return sha256(canonical);
    }

    /** Hex SHA-256, so the fingerprint fits a fixed-width column. */
    private String sha256(String value) {
        try {
            byte[] digest = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(Character.forDigit((b >> 4) & 0xF, 16));
                hex.append(Character.forDigit(b & 0xF, 16));
            }
            return hex.toString();
        } catch (java.security.NoSuchAlgorithmException e) {
            // SHA-256 is mandated by the Java platform; absence is unrecoverable.
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    /**
     * Materializes the reviewed Coordination proposal into durable services, tasks,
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
                    "The current event concept must be client-approved and locked before the services and tasks plan can be generated.");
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

        // Tasks come from the catalog for every capability the plan touches, not
        // from the generated payload: they are unconditional internal work, so
        // there is nothing for the budget-driven proposal to decide about them.
        persistTasks(plan, catalogCapabilitiesFor(plan));
        persistServiceRequirements(planId, generatedPlan.effectiveServices());
        persistDependencyEdges(planId, dependencyDefs);
        persistRiskItems(planId, generatedPlan.risks());
        systemRulePlanningIssueService.syncFromNormalization(plan.getEventId(), normalization);
        syncEventServiceCount(plan.getEventId(), generatedPlan.effectiveServices().size());

        plan.setCoordinationGeneratedFromConceptLockedAt(event.getConceptLockedAt());
        plan.setCoordinationGeneratedAt(Instant.now());
        plan.setCoordinationCatalogVersion(COORDINATION_CATALOG_VERSION);
        // Record the budget these lanes were derived from, so a later edit to it
        // is detectable as drift rather than passing as "same Concept, nothing
        // to do".
        plan.setCoordinationBudgetFingerprint(budgetFingerprint(plan));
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
                && COORDINATION_CATALOG_VERSION.equals(plan.getCoordinationCatalogVersion())
                // The budget is an input to generation, not just the Concept. A
                // plan built from a budget that has since moved is out of date
                // even though its Concept baseline is untouched — treating it as
                // "already generated" is what left the regenerate action dead
                // and the stale lanes on screen.
                && !budgetChangedSince(plan);
    }

    /**
     * Rebuilds the deterministic response shape without touching persistence.
     * The UI/API caller still receives a generation-shaped payload, while the
     * existing planner-reviewed services and tasks remain intact.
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
     * Lists every capability with the catalog services available under it.
     *
     * <p>Replaces the old "catalog lane templates" listing. There is no
     * add-a-capability counterpart any more: the seven headings are a fixed enum
     * and always exist, so this only ever answers "what can I buy under each?"
     * rather than "which lanes should this plan have?".
     */
    public CapabilityCatalogListResponse getCapabilityCatalog(UUID planId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<ServiceRequirement> planServices = generationStore.findServicesForCatalog(planId);

        List<CapabilityCatalogResponse> entries = catalogRegistry
                .forEventType(EventType.CORPORATE_EVENT).capabilities(subtypeName).stream()
                .map(capabilityPlan -> toCapabilityCatalog(capabilityPlan, planServices))
                .toList();
        return new CapabilityCatalogListResponse(entries);
    }

    /** The catalog for one capability, with each service's current plan state. */
    public CapabilityCatalogResponse getAvailableCapabilityServices(
            UUID planId, EventCapability capability) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (capability == null) {
            throw new IllegalArgumentException("Capability is required.");
        }
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        CapabilityPlan capabilityPlan = catalogRegistry.forEventType(EventType.CORPORATE_EVENT)
                .capabilities(subtypeName).stream()
                .filter(candidate -> candidate.capability() == capability)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Capability not found in catalog: " + capability));
        return toCapabilityCatalog(capabilityPlan, generationStore.findServicesForCatalog(planId));
    }

    /**
     * Merges one capability's catalog services with what the plan already holds.
     *
     * <p>Two shapes end up in the same list: catalog services (marked active when
     * the plan carries a matching row) and services the planner added by hand,
     * which the catalog never described. Both are offered so the picker shows the
     * complete picture of what is under the heading, not just the reusable part.
     *
     * <p>Service codes are matched in both forms because plan generation prefixes
     * them with {@code service-} while a catalog-added row stores the raw slug.
     */
    private CapabilityCatalogResponse toCapabilityCatalog(
            CapabilityPlan capabilityPlan, List<ServiceRequirement> planServices) {
        List<EventCatalogEntry> catalogEntries =
                EventPlanningCatalog.toEntries(List.of(capabilityPlan));
        Set<String> catalogSlugs = catalogEntries.stream()
                .map(EventCatalogEntry::slug)
                .collect(java.util.stream.Collectors.toSet());

        List<ServiceRequirement> capabilityServices = planServices.stream()
                .filter(service -> service.getCapabilityType() == capabilityPlan.capability())
                .filter(service -> service.getServiceCode() != null)
                .toList();

        Map<String, Boolean> catalogSlugActiveState = new HashMap<>();
        Set<UUID> matchedDbIds = new HashSet<>();
        for (ServiceRequirement service : capabilityServices) {
            String code = service.getServiceCode();
            String raw = code.startsWith("service-") ? code.substring("service-".length()) : code;
            String matchedSlug = catalogSlugs.contains(code) ? code
                    : catalogSlugs.contains(raw) ? raw
                            : null;
            if (matchedSlug != null) {
                // If several rows match one slug, an active row wins over an inactive one.
                catalogSlugActiveState.merge(matchedSlug, service.isActive(), Boolean::logicalOr);
                matchedDbIds.add(service.getId());
            }
        }

        List<CapabilityCatalogServiceResponse> responseServices = new java.util.ArrayList<>();
        for (EventCatalogEntry entry : catalogEntries) {
            responseServices.add(new CapabilityCatalogServiceResponse(
                    entry.slug(), entry.displayName(), entry.category().name(),
                    entry.defaultPriority().name(), entry.defaultOwnerRole(), entry.riskIfMissing(),
                    catalogSlugActiveState.getOrDefault(entry.slug(), false), false));
        }
        for (ServiceRequirement service : capabilityServices) {
            if (!matchedDbIds.contains(service.getId())) {
                responseServices.add(new CapabilityCatalogServiceResponse(
                        service.getServiceCode(), service.getServiceName(),
                        service.getCategory() != null ? service.getCategory() : "OTHER",
                        service.getPriority() != null ? service.getPriority().name() : "MEDIUM",
                        service.getSuggestedOwnerRole(), service.getRiskIfMissing(),
                        service.isActive(), true));
            }
        }

        return new CapabilityCatalogResponse(
                capabilityPlan.capability(),
                capabilityPlan.capability().name(),
                null,
                responseServices);
    }

    /**
     * Adds a single catalog service under a capability, using catalog defaults so
     * it is immediately meaningful rather than a blank skeleton.
     *
     * <p>Status starts at NEEDS_REVIEW so the planner knows it still needs
     * scoping — the catalog says what the service <em>is</em>, not what this
     * event needs from it.
     */
    @Transactional
    public ServiceRequirement addCatalogService(
            UUID planId, EventCapability capability, String serviceSlug) {
        CorporateEventPlan plan = requireEditablePlan(planId);
        if (capability == null) {
            throw new IllegalArgumentException("An external service must report under a capability.");
        }
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;

        // If a row already exists (e.g. previously deactivated), just flip it back on.
        Optional<ServiceRequirement> existing = findBySlugBothForms(planId, serviceSlug);
        if (existing.isPresent()) {
            ServiceRequirement sr = existing.get();
            sr.setActive(true);
            sr.setUpdatedAt(Instant.now());
            return generationStore.saveService(sr);
        }

        CapabilityPlan capabilityPlan = catalogRegistry.forEventType(EventType.CORPORATE_EVENT)
                .capabilities(subtypeName).stream()
                .filter(candidate -> candidate.capability() == capability)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Capability not found in catalog: " + capability));
        ServiceDefinition service = capabilityPlan.services().stream()
                .filter(candidate -> serviceSlug.equals(candidate.slug()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "Catalog service not found: " + serviceSlug + " under " + capability));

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
        sr.setCapabilityType(capability);
        sr.setSuggestedOwnerRole(service.defaultOwnerRole());
        sr.setRiskIfMissing(service.riskIfMissing());
        sr.setActive(true);
        sr.setCreatedAt(Instant.now());
        sr.setUpdatedAt(Instant.now());
        return generationStore.saveService(sr);
    }

    /**
     * Takes a service out of scope. Deactivates rather than deletes, so the
     * service stays visible as inactive and any proposals or approvals hanging
     * off it survive the decision.
     */
    @Transactional
    public void removeCatalogService(UUID planId, EventCapability capability, String serviceSlug) {
        requireEditablePlan(planId);
        findBySlugBothForms(planId, serviceSlug)
                .filter(sr -> capability == null || sr.getCapabilityType() == capability)
                .ifPresent(sr -> {
                    sr.setActive(false);
                    sr.setUpdatedAt(Instant.now());
                    generationStore.saveService(sr);
                });
    }

    /**
     * Finds a service by catalog slug in either stored form.
     *
     * Generation writes {@code service-venue} while a planner adding the same
     * service from the catalog writes the raw {@code venue}. Both name one
     * service, so both forms must be tried or a duplicate appears beside the
     * planner's copy.
     */
    private Optional<ServiceRequirement> findBySlugBothForms(UUID planId, String serviceSlug) {
        Optional<ServiceRequirement> sr = generationStore
                .findServiceByPlanAndCode(planId, serviceSlug);
        if (sr.isEmpty()) {
            sr = generationStore
                    .findServiceByPlanAndCode(planId, GENERATED_SERVICE_CODE_PREFIX + serviceSlug);
        }
        return sr;
    }

    /**
     * Normalizes a service code back to its bare catalog slug.
     *
     * The same service can be stored under two codes: generation writes
     * "service-venue", while a planner adding it from the catalog modal writes the
     * raw "venue". Both name one service, so regeneration must treat them as the
     * same row or it would create a duplicate alongside the planner's copy. This is
     * It matches the both-forms lookup {@link #findBySlugBothForms} relies on.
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
                // Refiling a service under a different capability moves both the
                // work and the heading its money reports under, which is why it
                // goes through the enum rather than accepting a free-text code.
                case "capabilityType" -> setIfEnum(
                        sr::setCapabilityType, entry.getValue(), EventCapability.class);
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
     * Adds a planner-created service requirement under a capability.
     *
     * <p>Only the planner's minimal decisions (name, capability, priority) are
     * supplied; the rest default — status NEEDS_REVIEW so the planner reviews it,
     * PLANNING phase, PRE_EVENT timing, and a generic category. The planner
     * refines the remaining detail through the edit form afterwards.
     *
     * <p>The capability may be null: a planner can add a service before deciding
     * where it reports, and that unplaced state is surfaced by the readiness
     * check rather than guessed at here.
     */
    @Transactional
    public ServiceRequirement createServiceRequirement(
            UUID planId, String serviceName, EventCapability capabilityType, Priority priority,
            String category, ServiceTiming timing, String description, String suggestedOwnerRole) {
        requireEditablePlan(planId);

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
        sr.setCapabilityType(capabilityType);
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
        copy.setCapabilityType(original.getCapabilityType());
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

    /** The catalog's capability plans for this event's subtype. */
    private List<CapabilityPlan> catalogCapabilitiesFor(CorporateEventPlan plan) {
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        return catalogRegistry.forEventType(EventType.CORPORATE_EVENT).capabilities(subtypeName);
    }

    /**
     * Materializes each capability's internal tasks as unassigned WorkItems.
     *
     * <p>Tasks are read from the catalog rather than from the generated payload,
     * and they are <strong>unconditional</strong>: internal work is not purchased,
     * so unlike a service it does not depend on a budget line existing. That is
     * what lets Team &amp; Delivery hold real work while buying nothing.
     *
     * <p>A task's parent is its capability — an enum heading, so the link is
     * stored as {@code parentContextKey} rather than a row id. It has no
     * {@code serviceId} and never will: a task sits <em>beside</em> the services
     * under its capability, never inside one. Prepping a spokesperson is
     * independent of procuring one.
     *
     * <p>Context ids are derived deterministically from plan + capability + task
     * slug, which is what makes regeneration idempotent — a planner's assignment,
     * status, and due date survive because the same task resolves to the same row.
     */
    private void persistTasks(CorporateEventPlan plan, List<CapabilityPlan> capabilityPlans) {
        UUID organizationId = tenantContext.getOrganizationId();
        List<WorkItem> existingTasks = workItemPort.findByOrganizationIdAndEventIdAndContextType(
                organizationId,
                plan.getEventId(),
                "TASK");
        Map<UUID, WorkItem> existingByContextId = new LinkedHashMap<>();
        for (WorkItem existing : existingTasks) {
            existingByContextId.put(existing.getContextId(), existing);
        }
        Set<UUID> generatedContextIds = new HashSet<>();

        for (CapabilityPlan capabilityPlan : capabilityPlans) {
            EventCapability capability = capabilityPlan.capability();
            for (TaskDefinition task : capabilityPlan.tasks()) {
                UUID contextId = UUID.nameUUIDFromBytes(
                        (plan.getId() + ":" + capability.name() + ":" + task.slug())
                                .getBytes(StandardCharsets.UTF_8));
                generatedContextIds.add(contextId);
                WorkItem existing = existingByContextId.get(contextId);
                collaborationService.synchronizeWorkItem(
                        new EventCollaborationService.WorkItemProjection(
                                organizationId,
                                plan.getEventId(),
                                "TASK",
                                contextId,
                                "CAPABILITY",
                                capability.name(),
                                "TASK",
                                "COORDINATION",
                                task.title(),
                                task.description(),
                                existing != null ? existing.getStatus() : "OPEN",
                                task.priority() != null ? task.priority().name() : "MEDIUM",
                                existing != null ? existing.getAssignedTo() : null,
                                existing != null ? existing.getReportedBy() : tenantContext.getUserId(),
                                existing != null ? existing.getDueDate() : null,
                                existing != null ? existing.getCompletedAt() : null,
                                nonBlank(task.sourceType(), "INFERRED"),
                                task.suggestedOwnerRole()));
            }
        }

        // Tasks the catalog no longer defines are removed, but a planner-added one
        // is never swept away by a regeneration it had nothing to do with.
        for (WorkItem existing : existingTasks) {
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
     * This mirrors {@link #persistTasks}, which has always merged. Services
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
        sr.setCapabilityType(def.capabilityType());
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
        List<CapabilityPlan> scopedCapabilities = budgetScopedCatalog(plan);
        List<EventCatalogEntry> baseline = EventPlanningCatalog.toEntries(scopedCapabilities);
        List<RiskTemplate> riskTemplates = catalog.defaultRisks(subtypeName);

        List<PlanningPlanGeneration.ServiceDef> services = baseline.stream()
                .map(e -> buildServiceFromConceptEvidence(
                        e, normalization, plan, budgetSignals, budgetLines, catalogNativeBudget))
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
                List.of(), services, services,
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
     * <p>Deliberately reads the whole catalog and never a condition-gated
     * variant. Under ADR-019 the event's service set is decided once, at estimate
     * time, from the Understanding. Applying a second keyword-driven filter here
     * would mean two selection mechanisms disagreeing about the same event, which
     * is the defect that ADR exists to remove. Selection lives in the estimate;
     * this step only groups.
     */
    private List<CapabilityPlan> budgetScopedCatalog(CorporateEventPlan plan) {
        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<BudgetLine> budgetLines = approvedBudgetLines(plan);
        return budgetScopedCapabilities(
                catalog.capabilities(subtypeName),
                budgetLines,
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
                catalogRegistry.forEventType(EventType.CORPORATE_EVENT).capabilities(subtypeName)).stream()
                .map(EventCatalogEntry::slug)
                .collect(Collectors.toSet());
        return budgetLines.stream()
                .map(BudgetLine::getSourceEstimateRef)
                .anyMatch(catalogSlugs::contains);
    }

    /**
     * Narrows each capability to the services this event's budget actually funds.
     *
     * <p>This is grouping, not selection. Which services the event needs was
     * decided at estimate time from the Understanding (ADR-019); by the time
     * generation runs, that decision is already recorded as budget lines naming
     * catalog services.
     *
     * <p>A capability is kept when it has a funded service <em>or</em> any tasks.
     * The task half is unconditional and is the reason the old "internal-only
     * lane" special case is gone: internal work is not purchased, so there was
     * never anything for the budget to say about it. Team &amp; Delivery survives
     * on its tasks alone, which is exactly the intended shape rather than an
     * exception carved out for it.
     */
    private List<CapabilityPlan> budgetScopedCapabilities(
            List<CapabilityPlan> capabilityPlans,
            List<BudgetLine> budgetLines,
            boolean catalogNativeBudget) {
        List<CapabilityPlan> reconciled = new ArrayList<>();
        for (CapabilityPlan capabilityPlan : capabilityPlans != null ? capabilityPlans
                : List.<CapabilityPlan>of()) {
            Map<String, ServiceDefinition> fundedBySlug = new LinkedHashMap<>();
            for (ServiceDefinition candidate : capabilityPlan.services()) {
                EventCatalogEntry entry = catalogEntryFor(capabilityPlan, candidate);
                if (!budgetLinesForService(entry, budgetLines, catalogNativeBudget).isEmpty()) {
                    fundedBySlug.put(candidate.slug(), candidate);
                }
            }
            CapabilityPlan narrowed = capabilityPlan.withServices(List.copyOf(fundedBySlug.values()));
            if (!narrowed.isEmpty()) {
                reconciled.add(narrowed);
            }
        }
        return List.copyOf(reconciled);
    }

    /**
     * Converts a catalog service back into the flat entry shape used by generation.
     */
    private EventCatalogEntry catalogEntryFor(
            CapabilityPlan capabilityPlan,
            ServiceDefinition service) {
        return new EventCatalogEntry(
                service.slug(),
                capabilityPlan.capability(),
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
            boolean catalogNativeBudget) {
        List<String> knownScope = new ArrayList<>(conceptEvidenceForService(entry, normalization, plan));
        List<BudgetScopeSignal> matchingBudgetSignals = budgetSignalsForService(entry, budgetSignals);
        matchingBudgetSignals.stream()
                .map(BudgetScopeSignal::evidenceText)
                .forEach(knownScope::add);
        // The real funding rows, so the persisted service points at budget the
        // planner can actually open on the Budget page.
        List<String> fundingBudgetLineIds = budgetLinesForService(
                entry, budgetLines, catalogNativeBudget).stream()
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
                entry.capability(),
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
     * Services are now derived from the imported budget, so
     * running generation beforehand would quietly produce a Master Plan
     * containing only internal responsibility lanes. Failing loudly points the
     * planner at the step they actually missed — importing the approved
     * estimate on the Budget page.
     */
    private void requireImportedBudget(CorporateEventPlan plan) {
        if (approvedBudgetLines(plan).isEmpty()) {
            throw new IllegalStateException(
                    "Import the approved estimate as budget lines before generating the services and tasks plan.");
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
            List<BudgetScopeSignal> budgetSignals) {
        if (budgetSignals == null || budgetSignals.isEmpty()) {
            return List.of();
        }
        return budgetSignals.stream()
                .filter(signal -> (entry.capability() != null && entry.capability() == signal.capability())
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
                + " " + (entry.capability() != null ? entry.capability().name() : ""));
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

        // Tier 1: money filed under this service's capability. Both sides carry the
        // same enum now, so this is exact equality on one vocabulary rather than
        // the lane-id-then-heading pair of lookups it replaces.
        List<BudgetLine> sameCapability = budgetLines.stream()
                .filter(line -> entry.capability() != null
                        && entry.capability() == line.getCapabilityType())
                .limit(3)
                .toList();
        if (!sameCapability.isEmpty()) {
            return sameCapability;
        }

        // Tier 2: money the planner has not filed under any capability yet. Most
        // lines are in this state until an imported estimate is decomposed, so
        // without this the gate would starve and generate almost nothing.
        return budgetLines.stream()
                .filter(line -> line.getCapabilityType() == null)
                .filter(line -> textMatchesService(line.getLabel(), entry))
                .limit(3)
                .toList();
    }

    /**
     * Final write-path reconciliation. Catalog services and UOB/estimate scope
     * are allowed to describe the same operational need, but persistence has one
     * row per service identity and one row per dependency edge.
     */
    private PlanningPlanGeneration reconcileCatalogAndConceptProposal(PlanningPlanGeneration plan) {
        List<PlanningPlanGeneration.ServiceDef> services = uniqueServices(plan.effectiveServices());
        List<PlanningPlanGeneration.DependencyDef> dependencies = uniqueDependencies(plan.dependencies());
        List<PlanningPlanGeneration.RiskDef> risks = uniqueRisks(plan.risks());
        return new PlanningPlanGeneration(
                plan.eventSummary(),
                plan.objectives(),
                plan.audienceProfile(),
                plan.planningAssumptions(),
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

    // Deleted: defaultServices, defaultDependencies,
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
                plan.planningAssumptions(), plan.services(),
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
                plan.planningAssumptions(), plan.services(),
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
