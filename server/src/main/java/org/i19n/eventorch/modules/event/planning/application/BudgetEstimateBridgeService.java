package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ContingencyCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The Coordination-stage bridge anticipated by {@link BudgetEstimateDraft}:
 * maps the approved Concept budget estimate's lines onto canonical budget
 * lines. Repeatable and idempotent — each seeded line carries the estimate
 * line's reference ({@code sourceEstimateRef}), so a re-run imports only refs
 * that are not present yet and never overwrites planner edits or deletions of
 * previously imported lines... a deleted line's ref is treated as a deliberate
 * planner decision and stays skipped only if a line with the ref or label still
 * exists; deleting a seeded line then re-running the import re-creates it.
 *
 * <p>An estimate line labeled "Contingency" is treated specially: the AI
 * reasons about contingency as just another cost line, but the Coordination
 * budget models it as a dedicated reserve field (drawn down by CONTINGENCY
 * budget changes, protected from overdraw) rather than a spendable line. Such
 * lines are merged into {@link EventBudget#getContingencyAmount()} instead of
 * becoming a {@link BudgetLine} — otherwise the reserve would double as an
 * ordinary, linkable, commitment-eligible allocation.
 *
 * <p>Lives outside {@link BudgetService} to avoid a dependency cycle:
 * {@link BudgetEstimateService} already depends on {@link BudgetService}.
 */
@Service
@RequiredArgsConstructor
public class BudgetEstimateBridgeService {

    private final BudgetPort budgetPort;
    private final BudgetEstimateService budgetEstimateService;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    // Repository on purpose — see the equivalent note in BudgetService.
    private final ApprovalRepository approvalRepository;
    private final TenantContext tenantContext;
    private final ContingencyCalculator contingencyCalculator;

    /** Treats an unset reserve as zero so the split arithmetic never null-checks. */
    private static BigDecimal nullToZero(BigDecimal amount) {
        return amount == null ? BigDecimal.ZERO : amount;
    }

    /**
     * @param servicesCreated services created for resolved uncatalogued scope —
     *     usually zero, and non-zero without any line being imported when an
     *     earlier import brought the money across but not the work.
     */
    public record SeedResult(
        int imported, int skipped, int servicesCreated, BudgetService.BudgetWithLines budget) {}

    /**
     * How much of the currently approved estimate is not yet reflected in the
     * operational budget — used to keep the "Import as budget lines" action
     * honest about whether there is anything left for it to do, without
     * duplicating the matching rule {@link #seedLinesFromApprovedEstimate} uses
     * to decide the same thing for real.
     */
    /**
     * @param pendingServiceCount imported scope still missing the service that
     *     owns the work — money across, work absent. Counted separately because
     *     it keeps the import action live for a budget whose lines are all
     *     already present.
     */
    public record PendingImportSummary(
            int pendingLineCount, int pendingServiceCount, boolean contingencyPending) {
        public boolean hasPending() {
            return pendingLineCount > 0 || pendingServiceCount > 0 || contingencyPending;
        }
    }

    @Transactional(readOnly = true)
    public PendingImportSummary previewPendingImports(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        Optional<BudgetEstimateDocument> approved = budgetEstimateService.approvedDocument(event.getId());
        if (approved.isEmpty()) {
            return new PendingImportSummary(0, 0, false);
        }
        BudgetEstimateDraft draft = approved.get().draft();
        Optional<EventBudget> existingBudget = budgetPort.findBudgetByEventId(event.getId());
        List<BudgetLine> existingLines = existingBudget
            .map(b -> b.getId() != null ? budgetPort.findBudgetLines(b.getId()) : List.<BudgetLine>of())
            .orElse(List.of());

        MatchState state = matchStateFor(existingLines);
        List<BudgetEstimateDraft.EstimateLine> contingencyLines = contingencyLines(draft);
        List<BudgetEstimateDraft.EstimateLine> importableLines =
            importableLines(event.getId(), draft, contingencyLines);

        int pendingLineCount = (int) importableLines.stream().filter(line -> isNew(line, state)).count();
        int pendingServiceCount = scopeLinesMissingServices(event, draft, existingLines).size();
        boolean contingencyPending = !contingencyLines.isEmpty()
            && !contingencyKeyFor(contingencyLines).equals(
                existingBudget.map(EventBudget::getContingencySourceEstimateRef).orElse(null));
        return new PendingImportSummary(pendingLineCount, pendingServiceCount, contingencyPending);
    }

    @Transactional
    public SeedResult seedLinesFromApprovedEstimate(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        BudgetEstimateDocument document = budgetEstimateService.approvedDocument(event.getId())
            .orElseThrow(() -> new IllegalArgumentException(
                "Accept the budget estimate before importing it into the budget."));
        // Building the operational budget from the estimate is a Coordination
        // activity — it must wait until the concept is a client-approved,
        // locked baseline (the estimate was one line item in the concept
        // package). A rejected, pending, or reopened-for-amendment concept must
        // never seed budget lines.
        if (!event.isConceptLocked()) {
            throw new IllegalArgumentException(
                "The client must approve the event concept before its estimate can be imported into the budget.");
        }
        EventBudget budget = getOrCreateBudget(event, document.draft());
        if (budget.getStatus() == BudgetStatus.LOCKED) {
            throw new IllegalArgumentException(
                "Budget is locked; reopen it to import estimate lines.");
        }
        if (approvalRepository.existsByEventIdAndSubjectTypeAndStatus(
            event.getId(), ApprovalSubjectType.BUDGET, ApprovalStatus.SENT)) {
            throw new IllegalArgumentException(
                "Budget is out for approval; withdraw the request before importing.");
        }
        String estimateCurrency = document.draft().currency();
        if (estimateCurrency != null && !estimateCurrency.isBlank()
            && !budget.getCurrency().equalsIgnoreCase(estimateCurrency)) {
            throw new IllegalArgumentException(
                "Estimate currency must match the event budget currency.");
        }

        List<BudgetLine> existing = budgetPort.findBudgetLines(budget.getId());
        MatchState state = matchStateFor(existing);

        List<BudgetEstimateDraft.EstimateLine> contingencyLines = contingencyLines(document.draft());

        int imported = 0;
        int skipped = 0;
        boolean budgetChanged = false;
        int sortOrder = existing.size();
        List<BudgetEstimateDraft.EstimateLine> importableLines =
            importableLines(event.getId(), document.draft(), contingencyLines);
        for (BudgetEstimateDraft.EstimateLine estimateLine : importableLines) {
            if (estimateLine.label() == null || estimateLine.label().isBlank()) {
                skipped++;
                continue;
            }
            if (!isNew(estimateLine, state)) {
                skipped++;
                continue;
            }
            String ref = referenceFor(estimateLine);
            BudgetLine line = new BudgetLine();
            line.setEventBudgetId(budget.getId());
            line.setLabel(estimateLine.label());
            line.setCategory(BudgetCategoryDefaults.categoryFor(estimateLine.capabilityType()));
            line.setCapabilityType(estimateLine.capabilityType());
            line.setAllocatedAmount(estimateLine.estimatedAmount() != null
                ? estimateLine.estimatedAmount()
                : BigDecimal.ZERO);
            line.setSortOrder(sortOrder++);
            line.setSourceEstimateRef(ref);
            budgetPort.saveBudgetLine(line);
            state.refs().add(ref);
            state.labels().add(normalize(estimateLine.label()));
            imported++;
        }

        if (!contingencyLines.isEmpty()) {
            String contingencyKey = contingencyKeyFor(contingencyLines);
            if (!contingencyKey.equals(budget.getContingencySourceEstimateRef())) {
                BigDecimal fromThisEstimate = contingencyLines.stream()
                    .map(BudgetEstimateDraft.EstimateLine::estimatedAmount)
                    .filter(amount -> amount != null)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
                // Replace only what a previous import contributed, keeping whatever
                // the planner set by hand. Adding the whole figure instead meant a
                // regenerated estimate stacked its reserve on top of its own earlier
                // reserve, so a third regeneration tripled it with nothing on screen
                // to show why.
                BigDecimal current = nullToZero(budget.getContingencyAmount());
                BigDecimal previouslyFromEstimate = nullToZero(budget.getContingencyFromEstimate());
                BigDecimal plannerOwn = current.subtract(previouslyFromEstimate).max(BigDecimal.ZERO);
                budget.setContingencyAmount(plannerOwn.add(fromThisEstimate));
                budget.setContingencyFromEstimate(fromThisEstimate);
                budget.setContingencySourceEstimateRef(contingencyKey);
                budgetChanged = true;
                imported += contingencyLines.size();
            } else {
                skipped += contingencyLines.size();
            }
        }

        if (budgetChanged) {
            budgetPort.saveBudget(budget);
        }

        // Read the lines back once, then give any resolved scope among them a
        // service of its own. Runs unconditionally: an item can be fully
        // imported as money and still be missing the service that owns the work.
        List<BudgetLine> finalLines = budgetPort.findBudgetLines(budget.getId());
        int servicesCreated = ensureServicesForResolvedScope(event, document.draft(), finalLines);

        if (imported > 0) {
            collaborationService.trackActivity(
                event.getOrganizationId(), event.getId(), "BUDGET_LINES_SEEDED",
                EventCollaborationService.EVENT_BUDGET, budget.getId(),
                tenantContext.getUserId(),
                imported + " budget line(s) imported from the approved estimate", null);
        }
        if (servicesCreated > 0) {
            collaborationService.trackActivity(
                event.getOrganizationId(), event.getId(), "SERVICES_CREATED_FROM_SCOPE",
                EventCollaborationService.EVENT_BUDGET, budget.getId(),
                tenantContext.getUserId(),
                servicesCreated + " service(s) created from scope the catalog did not cover", null);
        }
        return new SeedResult(imported, skipped, servicesCreated,
            new BudgetService.BudgetWithLines(budget, finalLines));
    }

    /**
     * Gives every imported piece of resolved scope a service of its own.
     *
     * <p>Money alone was never the point. A resolved uncatalogued item is work
     * the event has committed to, so until it exists as a service it has no
     * owner, no readiness, and no place on the plan — the budget line sat there
     * reading "not yet decomposed into services" forever, because there was no
     * service anywhere that could decompose it. The estimate counted the money,
     * the budget spent it, and the plan never knew the work existed.
     *
     * <p>The service is created <em>unassigned</em>: it carries no workstream.
     * Lanes are Coordination-stage rows and this scope is decided at Concept,
     * so inventing a lane here would either guess or force a lane into
     * existence before the planner has designed the plan's shape. Unassigned is
     * the honest state, and it surfaces the item on the services page where
     * placing it is a decision the planner already makes for everything else.
     * Status is NEEDS_REVIEW for the same reason the planner's own hand-added
     * services are — the catalog never described this work, so nobody has
     * checked it yet.
     *
     * <p>Runs on every import rather than only when a line is newly created, so
     * scope imported before services were created here is repaired by the next
     * import instead of being stranded. Creating one only when no service
     * already funds the line makes that safe to repeat.
     */
    private int ensureServicesForResolvedScope(
            Event event,
            BudgetEstimateDraft draft,
            List<BudgetLine> budgetLines) {
        Optional<CorporateEventPlan> plan = planPort.findFirstByEventIdOrderByCreatedAtDesc(event.getId());
        if (plan.isEmpty()) {
            return 0;
        }
        List<BudgetLine> unserviced = scopeLinesMissingServices(event, draft, budgetLines);
        for (BudgetLine line : unserviced) {
            serviceRequirementPort.saveServiceRequirement(
                newServiceForResolvedScope(plan.get().getId(), line));
        }
        return unserviced.size();
    }

    /**
     * The budget lines carrying resolved scope that nothing yet delivers.
     *
     * <p>Shared by the import and its preview, for the same reason the line
     * matching is: the "Import as budget lines" action must not report there is
     * nothing to do while an imported item is still missing its service. Money
     * already across and work still absent is exactly the state this repairs,
     * and it is invisible to a check that only counts unimported lines.
     */
    private List<BudgetLine> scopeLinesMissingServices(
            Event event,
            BudgetEstimateDraft draft,
            List<BudgetLine> budgetLines) {
        List<BudgetEstimateDraft.EstimateLine> resolvedScope =
            budgetEstimateService.importableUncatalogued(event.getId(), draft);
        if (resolvedScope.isEmpty() || budgetLines.isEmpty()) {
            return List.of();
        }
        // Found the same way the importer decides a line is already present — by
        // ref first, then by label for estimates predating the catalog vocabulary.
        Map<String, BudgetLine> linesByRef = new HashMap<>();
        Map<String, BudgetLine> linesByLabel = new HashMap<>();
        for (BudgetLine line : budgetLines) {
            if (line.getSourceEstimateRef() != null) {
                linesByRef.putIfAbsent(line.getSourceEstimateRef(), line);
            }
            linesByLabel.putIfAbsent(normalize(line.getLabel()), line);
        }

        List<BudgetLine> scopeLines = resolvedScope.stream()
            .map(estimateLine -> {
                BudgetLine byRef = linesByRef.get(referenceFor(estimateLine));
                return byRef != null ? byRef : linesByLabel.get(normalize(estimateLine.label()));
            })
            .filter(java.util.Objects::nonNull)
            .toList();
        if (scopeLines.isEmpty()) {
            return List.of();
        }

        // One query for every line, rather than one per line.
        Set<UUID> funded = serviceRequirementPort
            .findByBudgetLineIdIn(scopeLines.stream().map(BudgetLine::getId).toList())
            .stream()
            .map(ServiceRequirement::getBudgetLineId)
            .collect(Collectors.toSet());

        // Distinct by id: two estimate items sharing a label would otherwise
        // resolve to the same line and be given two services for one piece of
        // work.
        Map<UUID, BudgetLine> missing = new java.util.LinkedHashMap<>();
        for (BudgetLine line : scopeLines) {
            if (!funded.contains(line.getId())) {
                missing.putIfAbsent(line.getId(), line);
            }
        }
        return List.copyOf(missing.values());
    }

    /**
     * Builds the service row a resolved uncatalogued item becomes.
     *
     * <p>Deliberately minimal: the catalog never described this work, so there
     * is no generated payload to copy in. It carries the planner's own label,
     * the heading they filed it under, and the link to the line that funds it —
     * everything else is the same default a hand-added service gets, for the
     * planner to fill in from the service edit form.
     */
    private ServiceRequirement newServiceForResolvedScope(UUID planId, BudgetLine line) {
        ServiceRequirement service = new ServiceRequirement();
        service.setId(UUID.randomUUID());
        service.setPlanId(planId);
        service.setServiceName(line.getLabel());
        service.setServiceCode(ServiceRequirement.generateServiceCode(line.getLabel(), service.getId()));
        // The heading is the only classification this work has — it is what the
        // planner chose when they resolved the scope, so it is what the service
        // is categorised by rather than a generic "OTHER".
        service.setCategory(line.getCapabilityType() != null
            ? line.getCapabilityType().name()
            : "OTHER");
        service.setStatus(ServiceRequirementStatus.NEEDS_REVIEW);
        service.setPriority(Priority.MEDIUM);
        service.setRequiredPhase(PhaseScope.PLANNING);
        service.setTiming(ServiceTiming.PRE_EVENT);
        // Reports under the same capability as the line that funds it, so the
        // budget and the plan agree about this work from the moment it exists.
        service.setCapabilityType(line.getCapabilityType());
        service.setDescription(line.getNotes());
        service.setBudgetLineId(line.getId());
        // Costed at exactly what the line carries: the estimate priced this work
        // as one whole thing, so the line has no remainder to decompose further.
        service.setAllocatedAmount(line.getAllocatedAmount());
        service.setSubtypeSpecific(false);
        service.setActive(true);
        service.setValidationWarningsJson("[]");
        service.setCreatedAt(Instant.now());
        service.setUpdatedAt(Instant.now());
        return service;
    }

    /** Which refs/labels are already present in the budget, shared by the real import and its preview. */
    private record MatchState(Set<String> refs, Set<String> labels) {}

    private MatchState matchStateFor(List<BudgetLine> existing) {
        Set<String> refs = new HashSet<>();
        Set<String> labels = new HashSet<>();
        for (BudgetLine line : existing) {
            if (line.getSourceEstimateRef() != null) {
                refs.add(line.getSourceEstimateRef());
            }
            labels.add(normalize(line.getLabel()));
        }
        return new MatchState(refs, labels);
    }

    /** Whether an estimate line has not already been imported into the budget. */
    private boolean isNew(BudgetEstimateDraft.EstimateLine line, MatchState state) {
        if (line.label() == null || line.label().isBlank()) {
            return false;
        }
        return !state.refs().contains(referenceFor(line))
            && !state.labels().contains(normalize(line.label()));
    }

    private List<BudgetEstimateDraft.EstimateLine> contingencyLines(BudgetEstimateDraft draft) {
        return draft.lines().stream()
            .filter(line -> contingencyCalculator.isContingencyLine(line.label()))
            .toList();
    }

    /**
     * Everything in the estimate that should become a spendable budget line.
     *
     * <p>That is the ordinary lines minus contingency — which becomes the
     * budget's reserve field instead — plus the uncatalogued scope the planner
     * has resolved. The resolved items matter because they are money the
     * estimate already counts; leaving them behind would under-fund the budget
     * relative to the figure the client approved.
     *
     * <p>Shared by the real import and its preview so the "Import as budget
     * lines" action can never claim there is nothing left to do while an
     * unimported resolution is sitting in the estimate.
     */
    private List<BudgetEstimateDraft.EstimateLine> importableLines(
            java.util.UUID eventId,
            BudgetEstimateDraft draft,
            List<BudgetEstimateDraft.EstimateLine> contingencyLines) {
        List<BudgetEstimateDraft.EstimateLine> importable = new java.util.ArrayList<>(
            draft.lines().stream()
                .filter(line -> !contingencyLines.contains(line))
                .toList());
        importable.addAll(budgetEstimateService.importableUncatalogued(eventId, draft));
        return List.copyOf(importable);
    }

    private static String contingencyKeyFor(List<BudgetEstimateDraft.EstimateLine> contingencyLines) {
        return contingencyLines.stream()
            .map(BudgetEstimateBridgeService::referenceFor)
            .sorted()
            .collect(Collectors.joining(","));
    }

    private EventBudget getOrCreateBudget(Event event, BudgetEstimateDraft draft) {
        return budgetPort.findBudgetByEventId(event.getId()).orElseGet(() -> {
            EventBudget budget = new EventBudget();
            budget.setEventId(event.getId());
            if (event.getPlanningBudget() != null) {
                budget.setTotalAmount(event.getPlanningBudget());
            }
            if (event.getPlanningCurrency() != null && !event.getPlanningCurrency().isBlank()) {
                budget.setCurrency(event.getPlanningCurrency());
            } else if (draft.currency() != null && !draft.currency().isBlank()) {
                budget.setCurrency(draft.currency());
            }
            return budgetPort.saveBudget(budget);
        });
    }

    /**
     * The provenance stamped on an imported budget line.
     *
     * <p>The catalog slug wins when there is one. It is the identity the
     * estimate, the service, and the line all share (ADR-019), so stamping it
     * here lets generation recognise the service a line funds by matching it
     * exactly, instead of inferring the link from label text and
     * chart-of-accounts headings. That inference is what let a line named
     * "Catering" claim to fund hotel accommodation and ground transport: two
     * lanes report under the same heading, so a heading match hit both.
     *
     * <p>The old label-derived reference remains for estimates generated before
     * the catalog became the vocabulary, which carry no slug.
     */
    private static String referenceFor(BudgetEstimateDraft.EstimateLine line) {
        if (line.catalogServiceSlug() != null && !line.catalogServiceSlug().isBlank()) {
            return line.catalogServiceSlug().trim();
        }
        if (line.scopeReference() != null && !line.scopeReference().isBlank()) {
            return line.scopeReference().trim();
        }
        return normalize(line.label());
    }

    private static String normalize(String value) {
        return value == null
            ? ""
            : value.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }
}
