package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.planning.application.extraction.BudgetEstimateAnalyzer;
import org.i19n.eventorch.modules.event.planning.application.extraction.ContingencyCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.ScopeCoverageEvaluator;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.enums.UncataloguedResolution;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetEstimatePort;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetEstimateVersionPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetEstimateStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimateVersion;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

/**
 * Orchestrates the Concept-stage budget estimate: fetch the confirmed UOB and
 * the given budget, ask the AI engine for a bottom-up estimate, run the
 * canonical {@link BudgetEstimateAnalyzer} to compare it against the given
 * budget, and persist a draft the planner can edit and approve. Approval
 * snapshots an immutable version; the given budget is never mutated.
 *
 * <p>Mirrors {@code BigIdeaGenerationService}: AI drafts → planner accepts →
 * snapshot.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BudgetEstimateService {

    private final CorporateEventAIPort aiPort;
    private final BudgetEstimateAnalyzer analyzer;
    private final ContingencyCalculator contingencyCalculator;
    private final ScopeCoverageEvaluator scopeCoverageEvaluator;
    private final org.i19n.eventorch.modules.event.planning.application.extraction.CostCategoryClassifier
        costCategoryClassifier;
    private final BudgetEstimatePort estimatePort;
    private final BudgetEstimateVersionPort versionPort;
    private final BriefUnderstandingService briefUnderstandingService;
    private final BudgetService budgetService;
    private final CorporateEventPlanRepository planRepository;
    private final ConceptBaselineService conceptBaselineService;
    private final EventPlanningCatalogRegistry catalogRegistry;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public record BudgetEstimateView(
        UUID id,
        UUID planId,
        UUID eventId,
        BudgetEstimateStatus status,
        int latestVersionNumber,
        boolean hasApprovedVersion,
        BudgetEstimateDraft draft,
        BudgetEstimateAnalysis analysis,
        BigDecimal contingencyRate,
        /**
         * Sections of the brief the estimate appears not to have acted on.
         * Derived on every read rather than stored, so it answers the estimate
         * as it stands now — advisory, never a gate.
         */
        List<ScopeCoverageEvaluator.CoverageGap> coverageGaps,
        boolean sourceChanged,
        Instant updatedAt
    ) {}

    @Transactional(readOnly = true)
    public Optional<BudgetEstimateView> getEstimate(UUID eventId) {
        UUID planId = resolvePlanId(eventId);
        Optional<BudgetEstimate> found = estimatePort.findByPlanId(planId);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        EventBudget givenBudget = budgetService.getBudget(eventId).budget();
        Instant currentUobUpdatedAt = briefUnderstandingService
            .currentDraftUpdatedAt(planId).orElse(null);
        return found.map(estimate -> toView(estimate, givenBudget, currentUobUpdatedAt));
    }

    /**
     * Returns the approved estimate document for an event, or empty when no
     * estimate has been approved yet. Used by the Concept Approval package,
     * which must only ever show a planner-accepted figure.
     */
    @Transactional(readOnly = true)
    public Optional<BudgetEstimateDocument> approvedDocument(UUID eventId) {
        Optional<CorporateEventPlan> plan = planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId);
        if (plan.isEmpty()) {
            return Optional.empty();
        }
        return estimatePort.findByPlanId(plan.get().getId())
            .filter(estimate -> estimate.getStatus() == BudgetEstimateStatus.APPROVED
                && estimate.getLatestApprovedVersionId() != null)
            .flatMap(estimate -> versionPort.findById(estimate.getLatestApprovedVersionId()))
            .map(version -> deserialize(version.getSnapshotJson()));
    }

    /** Whether the event has a planner-approved budget estimate — the gate for sending a concept for client approval. */
    @Transactional(readOnly = true)
    public boolean hasApprovedEstimate(UUID eventId) {
        return planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)
            .map(plan -> hasApprovedEstimateForPlan(plan.getId()))
            .orElse(false);
    }

    /** Plan-scoped variant, used when the caller already resolved the plan (e.g. readiness evaluation). */
    @Transactional(readOnly = true)
    public boolean hasApprovedEstimateForPlan(UUID planId) {
        return estimatePort.findByPlanId(planId)
            .map(estimate -> estimate.getStatus() == BudgetEstimateStatus.APPROVED
                && estimate.getLatestApprovedVersionId() != null)
            .orElse(false);
    }

    @Transactional
    public BudgetEstimateView generateEstimate(UUID eventId, UUID generatedBy, BigDecimal contingencyRate) {
        conceptBaselineService.requireEditableEvent(eventId);
        CorporateEventPlan plan = requirePlan(eventId);
        UUID planId = plan.getId();

        // Ground the estimate on the current UOB draft. We deliberately do not
        // require the brief to be *confirmed* — the estimate is advisory and the
        // planner reviews it before accepting — but the brief must at least
        // exist, since scope, location, and attendance come from it.
        CorporateEventNormalization norm = briefUnderstandingService
            .currentDraftNormalization(planId)
            .orElseThrow(() -> new IllegalStateException(
                "Generate the Understanding of the Brief before estimating the budget."));

        EventBudget givenBudget = budgetService.getBudget(eventId).budget();
        Instant sourceUobUpdatedAt = briefUnderstandingService
            .currentDraftUpdatedAt(planId).orElse(null);

        CorporateEventAIPort.BudgetEstimatePrompt prompt = buildPrompt(plan, norm, givenBudget);
        BudgetEstimateDraft draft = aiPort.estimateBudget(prompt);
        if (draft == null || draft.lines().isEmpty()) {
            throw new IllegalStateException(
                "The budget estimator returned no estimate. Check that the AI provider is configured and the brief has scope.");
        }
        // Canonicalise first. The schema no longer asks the model for a label —
        // the catalog owns it — so until canonicalise has run a line's label is
        // null, and classifying from a null label put every line under
        // EVENT_DEFINITION. That collapses the whole chart of accounts into one
        // heading, which is money with no accountable owner: the exact failure
        // the control-account model exists to prevent.
        //
        // Still before the contingency floor: the reserve carries a null slug by
        // design and canonicalising after it would sweep it into uncatalogued.
        draft = canonicalise(draft, plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null);
        draft = withEveryLineClassified(draft);

        BudgetEstimate estimate = estimatePort.findByPlanId(planId).orElseGet(BudgetEstimate::new);
        // Regenerating an existing estimate without specifying a new rate keeps
        // the planner's prior choice rather than silently reverting to the
        // default — only a first-ever generation falls back to the default.
        BigDecimal effectiveRate = contingencyRate != null
            ? contingencyRate
            : (estimate.getContingencyRate() != null
                ? estimate.getContingencyRate()
                : ContingencyCalculator.DEFAULT_RATE);
        draft = contingencyCalculator.enforceFloor(draft, effectiveRate);

        BudgetEstimateAnalysis analysis = analyzer.analyze(draft, givenBudget);
        BudgetEstimateDocument document = new BudgetEstimateDocument(draft, analysis);

        estimate.setPlanId(planId);
        estimate.setEventId(eventId);
        estimate.setStatus(BudgetEstimateStatus.GENERATED);
        estimate.setDraftJson(serialize(document));
        estimate.setGivenBudgetSnapshot(givenBudget != null ? givenBudget.getTotalAmount() : null);
        estimate.setSourceUobUpdatedAt(sourceUobUpdatedAt);
        estimate.setGeneratedBy(generatedBy);
        estimate.setContingencyRate(effectiveRate);
        return toView(estimatePort.save(estimate), givenBudget, sourceUobUpdatedAt);
    }

    /**
     * Guarantees every estimate line carries a chart-of-accounts heading.
     *
     * The prompt names the nine headings, but nothing forces the model to use one.
     * An unrecognised or missing value parses to null, and a line with no heading
     * has no lane, so it has no control account -- money with no accountable owner,
     * which is the failure the whole budget model exists to prevent.
     *
     * Applied here rather than inside each provider gateway so every provider is
     * covered by one rule, including any added later. The model's own choice always
     * wins where it made one; this only catches the fall-through.
     */
    private BudgetEstimateDraft withEveryLineClassified(BudgetEstimateDraft draft) {
        List<BudgetEstimateDraft.EstimateLine> classified = draft.lines().stream()
            .map(line -> line.capabilityType() != null ? line : new BudgetEstimateDraft.EstimateLine(
                line.label(),
                line.scopeReference(),
                costCategoryClassifier.classify(line.label()),
                line.estimatedAmount(),
                line.rationale(),
                line.confidence(),
                line.catalogServiceSlug(),
                line.justifyingSection()))
            .toList();
        return new BudgetEstimateDraft(
            classified,
            draft.assumptions(),
            draft.factorsConsidered(),
            draft.overallConfidence(),
            draft.currency(),
            draft.uncatalogued());
    }

    /**
     * Applies a planner edit to the estimate lines, re-runs the analysis
     * against the current given budget, and marks the estimate DRAFT (diverged
     * from the generated/approved figure).
     *
     * <p>Re-enforces the contingency floor against the edited lines every
     * time — a planner reviewing the draft can raise contingency, but can
     * never save an edit that removes it or drops it below
     * {@code subtotal × contingencyRate}. Otherwise "non-negotiable" would
     * only hold at generation time.
     */
    @Transactional
    public BudgetEstimateView updateDraft(UUID eventId, BudgetEstimateDraft editedDraft) {
        conceptBaselineService.requireEditableEvent(eventId);
        UUID planId = resolvePlanId(eventId);
        BudgetEstimate estimate = estimatePort.findByPlanId(planId)
            .orElseThrow(() -> new NoSuchElementException("No budget estimate found for this event."));

        BudgetEstimateDraft enforcedDraft = contingencyCalculator.enforceFloor(
            editedDraft, estimate.getContingencyRate());

        EventBudget givenBudget = budgetService.getBudget(eventId).budget();
        BudgetEstimateAnalysis analysis = analyzer.analyze(enforcedDraft, givenBudget);
        estimate.setDraftJson(serialize(new BudgetEstimateDocument(enforcedDraft, analysis)));
        estimate.setGivenBudgetSnapshot(givenBudget != null ? givenBudget.getTotalAmount() : null);
        estimate.setStatus(BudgetEstimateStatus.DRAFT);
        // A line edit does not re-read the brief, so the source-UOB marker is
        // left untouched — the estimate stays flagged stale if the brief moved.
        Instant currentUobUpdatedAt = briefUnderstandingService
            .currentDraftUpdatedAt(planId).orElse(null);
        return toView(estimatePort.save(estimate), givenBudget, currentUobUpdatedAt);
    }

    /**
     * Records what the planner decided about scope the catalog could not
     * represent.
     *
     * <p>Mapping points it at a service the model missed. A one-off accepts it
     * for this event only, and demands a chart-of-accounts heading with it — a
     * one-off is never less structured than a catalog service, just less
     * reusable, and money reporting under no heading is the thing the whole
     * control-account model exists to prevent.
     *
     * <p>A lane is accepted but not required. It is only ever read to derive
     * the heading, and it is the heading alone that survives into the budget.
     *
     * <p>The item keeps its place in the uncatalogued list rather than becoming
     * a line here. What the catalog was missing, and what was decided about it,
     * is exactly the record that tells us which services the catalog should
     * grow; it becomes a real budget line at import.
     */
    @Transactional
    public BudgetEstimateView resolveUncatalogued(
            UUID eventId, String itemId, UncataloguedResolution resolution,
            String oneOffWorkstream, EventCapability oneOffCapability) {
        conceptBaselineService.requireEditableEvent(eventId);
        CorporateEventPlan plan = requirePlan(eventId);
        UUID planId = plan.getId();
        BudgetEstimate estimate = estimatePort.findByPlanId(planId)
            .orElseThrow(() -> new NoSuchElementException("No budget estimate found for this event."));

        if (resolution == null || resolution == UncataloguedResolution.UNRESOLVED) {
            throw new IllegalArgumentException("Choose how to resolve this item.");
        }
        // Pointing this money at another service is no longer a resolution: the
        // item is scope, scope becomes a service, and a service gets its own
        // budget line. See UncataloguedResolution.MAPPED.
        if (resolution == UncataloguedResolution.MAPPED) {
            throw new IllegalArgumentException(
                "Scope cannot be funded by another service. Give it a cost heading so it "
                    + "becomes a budget line of its own.");
        }
        // The cost heading is what the planner is asked for, because it is the
        // only part of this decision the budget keeps: the import writes a line
        // carrying a heading and nothing else. A lane may still arrive from an
        // older client, in which case it is honoured as the heading's source —
        // every catalog lane reports under exactly one — but it is no longer
        // required, and asking for it first was a bug rather than a nicety:
        // lanes are Coordination-stage rows that do not exist while the
        // estimate is being accepted at Concept, so the choice could not be
        // offered at all and no item could ever be resolved.
        String subtypeName = plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null;
        boolean laneGiven = oneOffWorkstream != null && !oneOffWorkstream.isBlank();
        EventCapability capability = oneOffCapability != null
            ? oneOffCapability
            : (laneGiven ? headingForLane(oneOffWorkstream, subtypeName) : null);
        if (capability == null) {
            throw new IllegalArgumentException(laneGiven
                ? "\"" + oneOffWorkstream + "\" has no cost heading of its own, so this service "
                    + "needs one chosen explicitly."
                : "This service needs a cost heading, so its money reports somewhere.");
        }

        BudgetEstimateDocument document = deserialize(estimate.getDraftJson());
        BudgetEstimateDraft draft = document != null ? document.draft() : BudgetEstimateDraft.empty();
        boolean found = false;
        List<BudgetEstimateDraft.UncataloguedItem> updated = new ArrayList<>();
        for (BudgetEstimateDraft.UncataloguedItem item : draft.uncatalogued()) {
            if (!java.util.Objects.equals(item.id(), itemId)) {
                updated.add(item);
                continue;
            }
            found = true;
            updated.add(new BudgetEstimateDraft.UncataloguedItem(
                item.id(), item.label(), item.estimatedAmount(), item.rationale(),
                item.justifyingSection(), resolution,
                null, oneOffWorkstream, capability));
        }
        if (!found) {
            throw new NoSuchElementException("No uncatalogued item with id " + itemId);
        }

        BudgetEstimateDraft resolved = new BudgetEstimateDraft(
            draft.lines(), draft.assumptions(), draft.factorsConsidered(),
            draft.overallConfidence(), draft.currency(), List.copyOf(updated));
        EventBudget givenBudget = budgetService.getBudget(eventId).budget();
        BudgetEstimateAnalysis analysis = analyzer.analyze(resolved, givenBudget);
        estimate.setDraftJson(serialize(new BudgetEstimateDocument(resolved, analysis)));
        estimate.setStatus(BudgetEstimateStatus.DRAFT);
        Instant currentUobUpdatedAt = briefUnderstandingService
            .currentDraftUpdatedAt(planId).orElse(null);
        return toView(estimatePort.save(estimate), givenBudget, currentUobUpdatedAt);
    }

    /**
     * The chart-of-accounts heading a workstream reports under, or null when the
     * lane is not one the catalog knows.
     *
     * <p>Every catalog lane has exactly one heading — 23 lanes map onto 9
     * headings across the corporate subtypes — so the lane determines the
     * heading and there is nothing for the planner to choose. Asking for both
     * was not merely redundant: it let them pair the {@code venue-and-space}
     * lane with a {@code HOSPITALITY_AND_TRAVEL} heading, filing money under a
     * heading its own lane cannot spend from. That is the same class of
     * inconsistency ADR-019 exists to remove.
     *
     * <p>The two stay separate concepts because they vary independently — lanes
     * are event-type-specific ({@code booth-floor-plan} exists only for a trade
     * show) while the headings are the same for every event, which is what makes
     * budgets comparable across a portfolio. Separate concepts, one derived from
     * the other.
     *
     * <p>Returns null for a planner-created lane with no catalog identity, and
     * for an organization-extended cost category that has no
     * {@link EventCapability} constant. The caller asks for a heading explicitly
     * in both cases rather than guessing one.
     */
    private EventCapability headingForLane(String workstreamCode, String subtypeName) {
        String slug = workstreamCode.startsWith("workstream-")
            ? workstreamCode.substring("workstream-".length())
            : workstreamCode;
        return catalogRegistry.forEventType(EventType.CORPORATE_EVENT).workstreams(subtypeName)
            .stream()
            .filter(lane -> lane.slug().equals(slug))
            .map(lane -> {
                try {
                    return EventCapability.valueOf(lane.costCategoryCode());
                } catch (IllegalArgumentException notALegacyCapability) {
                    return null;
                }
            })
            .filter(java.util.Objects::nonNull)
            .findFirst()
            .orElse(null);
    }

    /**
     * The resolved uncatalogued items, shaped as importable estimate lines.
     *
     * <p>A resolved item is money the planner has accounted for, so it has to
     * reach the operational budget like any other line. It deliberately keeps
     * its place in {@code uncatalogued} as the record of what the catalog was
     * missing — that record is the evidence for curating the catalog by hand —
     * so this projects it into line shape at import time instead of moving it.
     *
     * <p>Without this the escape hatch would leak in the one way §3 of the spec
     * says it must not: the planner resolves the item, the estimate total counts
     * it, and then the budget silently omits it. Under-costing an event is the
     * exact failure the holding line exists to prevent.
     *
     * <p>Each item keeps its own label and the cost heading the planner assigned
     * — it is a service in its own right, so it gets a budget line of its own
     * exactly like a catalog service does. It carries no catalog slug, because
     * by definition the catalog has no service for it.
     *
     * <p>It must never borrow another service's slug. The retired MAPPED
     * resolution did exactly that, and it cost the money twice over: the line
     * merged into a service it is not, and the import then skipped it as an
     * already-imported duplicate of that service's own line.
     *
     * <p>A legacy MAPPED item is therefore read for its <em>signal</em> rather
     * than its mechanism. Which service the planner pointed it at still says
     * where they thought the work belonged, and that service's lane has exactly
     * one chart-of-accounts heading — so the heading is derived, not guessed.
     * The item imports under its own label as its own line carrying no catalog
     * slug, so it can neither merge nor collide. That repairs the money without
     * asking anyone to reopen a concept the client has already approved.
     */
    @Transactional(readOnly = true)
    public List<BudgetEstimateDraft.EstimateLine> importableUncatalogued(
            UUID eventId, BudgetEstimateDraft draft) {
        if (draft == null || draft.uncatalogued().isEmpty()) {
            return List.of();
        }
        CorporateEventPlan plan = requirePlan(eventId);
        String subtypeName = plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null;
        return draft.uncatalogued().stream()
            .filter(BudgetEstimateDraft.UncataloguedItem::isResolved)
            .map(item -> new BudgetEstimateDraft.EstimateLine(
                item.label(), null,
                capabilityForImport(item, subtypeName),
                item.estimatedAmount(), item.rationale(), null,
                null, item.justifyingSection()))
            .toList();
    }

    /**
     * The chart-of-accounts heading a resolved item's budget line reports under.
     *
     * <p>Ordered by how directly the planner said it: the heading they assigned,
     * then the heading of the lane owning the service they mapped it to, and
     * only then the classifier reading the label. The classifier is the last
     * resort because it infers from wording, which is the habit this refactor
     * exists to stop relying on.
     */
    private EventCapability capabilityForImport(
            BudgetEstimateDraft.UncataloguedItem item, String subtypeName) {
        if (item.oneOffCapability() != null) {
            return item.oneOffCapability();
        }
        if (item.mappedSlug() != null) {
            EventCapability inherited = headingForService(item.mappedSlug(), subtypeName);
            if (inherited != null) {
                return inherited;
            }
        }
        return costCategoryClassifier.classify(item.label());
    }

    /** The heading of the lane that owns a catalog service, or null when unknown. */
    private EventCapability headingForService(String serviceSlug, String subtypeName) {
        return catalogRegistry.forEventType(EventType.CORPORATE_EVENT).workstreams(subtypeName)
            .stream()
            .filter(lane -> lane.services().stream()
                .anyMatch(service -> serviceSlug.equals(service.slug())))
            .map(lane -> {
                try {
                    return EventCapability.valueOf(lane.costCategoryCode());
                } catch (IllegalArgumentException notALegacyCapability) {
                    return null;
                }
            })
            .filter(java.util.Objects::nonNull)
            .findFirst()
            .orElse(null);
    }

    @Transactional
    public BudgetEstimateView approveEstimate(UUID eventId, UUID approvedBy) {
        conceptBaselineService.requireEditableEvent(eventId);
        UUID planId = resolvePlanId(eventId);
        BudgetEstimate estimate = estimatePort.findByPlanId(planId)
            .orElseThrow(() -> new NoSuchElementException("No budget estimate found for this event."));

        // Freeze the analysis against the current given budget so the approved
        // snapshot the client sees matches the live variance shown on the page,
        // even if the headline budget changed since generation.
        EventBudget givenBudget = budgetService.getBudget(eventId).budget();
        BudgetEstimateDocument document = deserialize(estimate.getDraftJson());
        BudgetEstimateDraft draft = document != null ? document.draft() : BudgetEstimateDraft.empty();

        // An unresolved gap means the event is costed for work nothing on the
        // plan will deliver. The accepted estimate is what reaches the client
        // approval package, so the gap has to be closed before it can travel.
        long unresolved = draft.uncatalogued().stream()
            .filter(item -> !item.isResolved())
            .count();
        if (unresolved > 0) {
            throw new IllegalStateException(unresolved
                + " item(s) of scope have no catalog service yet. Map each one to a service, "
                + "or accept it as a one-off, before accepting the estimate.");
        }

        // Belt-and-braces: the floor is already enforced at generate/update time,
        // but re-applying it here guarantees the immutable approved snapshot
        // itself can never carry a missing or under-funded reserve.
        draft = contingencyCalculator.enforceFloor(draft, estimate.getContingencyRate());
        BudgetEstimateAnalysis analysis = analyzer.analyze(draft, givenBudget);
        estimate.setDraftJson(serialize(new BudgetEstimateDocument(draft, analysis)));
        estimate.setGivenBudgetSnapshot(givenBudget != null ? givenBudget.getTotalAmount() : null);

        int versionNumber = estimate.getLatestVersionNumber() + 1;
        Instant approvedAt = Instant.now();

        BudgetEstimateVersion version = new BudgetEstimateVersion();
        version.setEstimateId(estimate.getId());
        version.setVersionNumber(versionNumber);
        version.setSnapshotJson(estimate.getDraftJson());
        version.setGivenBudgetSnapshot(estimate.getGivenBudgetSnapshot());
        version.setApprovedBy(approvedBy);
        version.setApprovedAt(approvedAt);
        BudgetEstimateVersion saved = versionPort.save(version);

        estimate.setStatus(BudgetEstimateStatus.APPROVED);
        estimate.setLatestVersionNumber(versionNumber);
        estimate.setLatestApprovedVersionId(saved.getId());
        estimate.setApprovedBy(approvedBy);
        Instant currentUobUpdatedAt = briefUnderstandingService
            .currentDraftUpdatedAt(planId).orElse(null);
        return toView(estimatePort.save(estimate), givenBudget, currentUobUpdatedAt);
    }

    // ── helpers ───────────────────────────────────────────────────────────────

    /**
     * The closed vocabulary this event may select from.
     *
     * <p>Deliberately uses {@code workstreams(...)} rather than
     * {@code resolvedWorkstreams(...)}: the {@code ServiceCondition} gates are
     * retired from selection (ADR-019). They keyword-matched the model's own
     * clarification questions and assumptions rather than the brief's facts —
     * never reading {@code scope}, nor the structured {@code accommodation} and
     * {@code transportAndLogistics} sections that hold the actual answer — and
     * a gate can only ever add a service, never withhold one, which is how an
     * unconditional venue entry gave a fully virtual event a venue line.
     *
     * <p>Every service the catalog defines for this subtype is offered; which
     * of them the event actually needs is decided from the Understanding.
     */
    private List<CorporateEventAIPort.CatalogServiceOption> catalogOptions(String subtypeName) {
        return EventPlanningCatalog.toEntries(
                catalogRegistry.forEventType(EventType.CORPORATE_EVENT).workstreams(subtypeName))
            .stream()
            .map(entry -> new CorporateEventAIPort.CatalogServiceOption(
                entry.slug(),
                entry.displayName(),
                entry.workstreamSlug(),
                entry.category() != null ? entry.category().name() : null,
                entry.riskIfMissing()))
            .toList();
    }

    /**
     * Enforces the single vocabulary after the model has answered.
     *
     * <p>A line naming a real catalog service takes that service's display name
     * from the catalog rather than from the model, which is what stops the
     * Budget page and the Master Plan describing one piece of work in two sets
     * of words. A line naming nothing recognisable is moved to
     * {@code uncatalogued} rather than dropped: money must never disappear
     * because a slug was wrong, and an explicit gap is what the planner
     * resolution flow acts on.
     *
     * <p>Only OpenAI validates the slug enum before responding — Anthropic and
     * DeepSeek are prompt-only — so this is the backstop that makes the
     * guarantee provider-independent, the same asymmetry the capability
     * classifier already covers.
     */
    /**
     * Gives an uncatalogued item a stable handle, preserving one it already
     * has. Every item passes through {@code canonicalise}, whether it arrived
     * from the model's own uncatalogued list or from a line that failed the
     * catalog, so this is the one place an id needs assigning — and the
     * resolution endpoint needs a handle that survives a round trip.
     */
    private BudgetEstimateDraft.UncataloguedItem withId(BudgetEstimateDraft.UncataloguedItem item) {
        return item.id() != null ? item : new BudgetEstimateDraft.UncataloguedItem(
            UUID.randomUUID().toString(), item.label(), item.estimatedAmount(),
            item.rationale(), item.justifyingSection(), item.resolution(),
            item.mappedSlug(), item.oneOffWorkstream(), item.oneOffCapability());
    }

    private BudgetEstimateDraft canonicalise(BudgetEstimateDraft draft, String subtypeName) {
        Map<String, CorporateEventAIPort.CatalogServiceOption> optionsBySlug =
            catalogOptions(subtypeName).stream()
                .collect(java.util.stream.Collectors.toMap(
                    CorporateEventAIPort.CatalogServiceOption::slug,
                    java.util.function.Function.identity(),
                    (first, ignored) -> first));

        List<BudgetEstimateDraft.EstimateLine> kept = new ArrayList<>();
        List<BudgetEstimateDraft.UncataloguedItem> uncatalogued = new ArrayList<>();
        for (BudgetEstimateDraft.UncataloguedItem item : draft.uncatalogued()) {
            uncatalogued.add(withId(item));
        }

        for (BudgetEstimateDraft.EstimateLine line : draft.lines()) {
            CorporateEventAIPort.CatalogServiceOption option =
                line.catalogServiceSlug() == null ? null
                    : optionsBySlug.get(line.catalogServiceSlug());
            if (option == null) {
                log.info("Estimate line \"{}\" names no catalog service ({}); "
                    + "moving it to uncatalogued scope for planner resolution.",
                    line.label(), line.catalogServiceSlug());
                uncatalogued.add(withId(new BudgetEstimateDraft.UncataloguedItem(
                    null, line.label(), line.estimatedAmount(),
                    line.rationale(), line.justifyingSection(),
                    null, null, null, null)));
                continue;
            }
            kept.add(new BudgetEstimateDraft.EstimateLine(
                option.displayName(),
                line.scopeReference(),
                line.capabilityType(),
                line.estimatedAmount(),
                line.rationale(),
                line.confidence(),
                option.slug(),
                line.justifyingSection()));
        }
        return new BudgetEstimateDraft(
            kept, draft.assumptions(), draft.factorsConsidered(),
            draft.overallConfidence(), draft.currency(), List.copyOf(uncatalogued));
    }

    private CorporateEventAIPort.BudgetEstimatePrompt buildPrompt(
            CorporateEventPlan plan, CorporateEventNormalization norm, EventBudget givenBudget) {
        String eventName = null;
        String eventType = null;
        boolean multiDay = false;
        String duration = null;
        String venueName = null;
        String venueCity = null;
        String venueCountry = null;
        Integer attendance = null;
        List<String> inclusions = List.of();
        List<String> exclusions = List.of();
        List<String> deliverables = List.of();
        String programmeFormat = null;
        List<String> sessions = List.of();

        if (norm != null) {
            if (norm.eventIdentity() != null) {
                eventName = norm.eventIdentity().eventName();
                eventType = norm.eventIdentity().eventType();
                duration = norm.eventIdentity().duration();
                multiDay = norm.eventIdentity().dates() != null && norm.eventIdentity().dates().size() > 1;
            }
            if (norm.venueAndSpaces() != null) {
                venueName = norm.venueAndSpaces().venueName();
                venueCity = norm.venueAndSpaces().city();
                venueCountry = norm.venueAndSpaces().country();
            }
            if (norm.audience() != null) {
                attendance = norm.audience().planningAttendance();
            }
            if (norm.scope() != null) {
                inclusions = nullToEmpty(norm.scope().inclusions());
                exclusions = nullToEmpty(norm.scope().exclusions());
                deliverables = nullToEmpty(norm.scope().deliverables());
            }
            if (norm.programme() != null) {
                programmeFormat = norm.programme().format();
                sessions = nullToEmpty(norm.programme().sessions());
            }
        }

        if (eventName == null) {
            eventName = plan.getEventName();
        }
        if (eventType == null && plan.getPrimarySubtype() != null) {
            eventType = plan.getPrimarySubtype().name();
        }

        String currency = givenBudget != null ? givenBudget.getCurrency() : null;
        Double givenTotal = givenBudget != null && givenBudget.getTotalAmount() != null
            ? givenBudget.getTotalAmount().doubleValue()
            : null;

        return new CorporateEventAIPort.BudgetEstimatePrompt(
            eventName, eventType, currency, givenTotal,
            venueName, venueCity, venueCountry, attendance,
            duration, multiDay,
            inclusions, exclusions, deliverables,
            programmeFormat, sessions,
            norm,
            catalogOptions(plan.getPrimarySubtype() != null
                ? plan.getPrimarySubtype().name() : null)
        );
    }

    /**
     * Whether this draft was written before the catalog became the estimate's
     * vocabulary (ADR-019).
     *
     * <p>After {@code canonicalise}, a non-contingency line always names a
     * catalog service — anything unrecognised was moved to uncatalogued scope.
     * So a spendable line with no slug can only come from an estimate generated
     * under the old free-text model. Those are left alone rather than migrated,
     * and nothing that reasons about catalog coverage can say anything true
     * about them.
     */
    private boolean predatesCatalogModel(BudgetEstimateDraft draft) {
        return draft.lines().stream()
            .filter(line -> !contingencyCalculator.isContingencyLine(line.label()))
            .anyMatch(line -> line.catalogServiceSlug() == null);
    }

    private BudgetEstimateView toView(
            BudgetEstimate estimate, EventBudget givenBudget, Instant currentUobUpdatedAt) {
        BudgetEstimateDocument document = deserialize(estimate.getDraftJson());
        BudgetEstimateDraft draft = document != null ? document.draft() : BudgetEstimateDraft.empty();
        // Variance is pure math over the current given budget, so recompute it on
        // every read — it never goes stale when the headline budget changes
        // without a regenerate. (Line figures still require a regenerate.)
        BudgetEstimateAnalysis analysis = analyzer.analyze(draft, givenBudget);
        boolean sourceChanged = currentUobUpdatedAt != null
            && estimate.getSourceUobUpdatedAt() != null
            && currentUobUpdatedAt.isAfter(estimate.getSourceUobUpdatedAt());
        // Derived on read, like the variance above: it must answer the estimate
        // as it stands, not as it stood when the draft was written. A planner
        // adding a service should see the question disappear.
        //
        // Skipped for a pre-catalog estimate, which would otherwise report every
        // populated section as a gap: its lines carry no slugs, so the evaluator
        // sees nothing selected and flags the lot. Ten false gaps is how a
        // planner learns to ignore the panel, which costs more than the check is
        // worth.
        List<ScopeCoverageEvaluator.CoverageGap> coverageGaps = predatesCatalogModel(draft)
            ? List.of()
            : scopeCoverageEvaluator.evaluate(
                briefUnderstandingService.currentDraftNormalization(estimate.getPlanId()).orElse(null),
                draft.lines().stream()
                    .map(BudgetEstimateDraft.EstimateLine::catalogServiceSlug)
                    .filter(java.util.Objects::nonNull)
                    .collect(java.util.stream.Collectors.toSet()));
        return new BudgetEstimateView(
            estimate.getId(),
            estimate.getPlanId(),
            estimate.getEventId(),
            estimate.getStatus(),
            estimate.getLatestVersionNumber(),
            estimate.getLatestApprovedVersionId() != null,
            draft,
            analysis,
            estimate.getContingencyRate(),
            coverageGaps,
            sourceChanged,
            estimate.getUpdatedAt()
        );
    }

    private List<String> nullToEmpty(List<String> value) {
        return value != null ? value : List.of();
    }

    private String serialize(BudgetEstimateDocument document) {
        try {
            return objectMapper.writeValueAsString(document);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to store the budget estimate.", e);
        }
    }

    private BudgetEstimateDocument deserialize(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, BudgetEstimateDocument.class);
        } catch (Exception e) {
            log.warn("Failed to deserialise budget estimate: {}", e.getMessage());
            return null;
        }
    }

    private UUID resolvePlanId(UUID eventId) {
        return requirePlan(eventId).getId();
    }

    private CorporateEventPlan requirePlan(UUID eventId) {
        return planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)
            .orElseThrow(() -> new NoSuchElementException("No plan found for event: " + eventId));
    }
}
