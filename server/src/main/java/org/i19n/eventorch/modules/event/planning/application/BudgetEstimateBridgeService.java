package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ContingencyCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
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
    // Repository on purpose — see the equivalent note in BudgetService.
    private final ApprovalRepository approvalRepository;
    private final TenantContext tenantContext;
    private final ContingencyCalculator contingencyCalculator;

    /** Treats an unset reserve as zero so the split arithmetic never null-checks. */
    private static BigDecimal nullToZero(BigDecimal amount) {
        return amount == null ? BigDecimal.ZERO : amount;
    }

    public record SeedResult(int imported, int skipped, BudgetService.BudgetWithLines budget) {}

    /**
     * How much of the currently approved estimate is not yet reflected in the
     * operational budget — used to keep the "Import as budget lines" action
     * honest about whether there is anything left for it to do, without
     * duplicating the matching rule {@link #seedLinesFromApprovedEstimate} uses
     * to decide the same thing for real.
     */
    public record PendingImportSummary(int pendingLineCount, boolean contingencyPending) {
        public boolean hasPending() {
            return pendingLineCount > 0 || contingencyPending;
        }
    }

    @Transactional(readOnly = true)
    public PendingImportSummary previewPendingImports(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        Optional<BudgetEstimateDocument> approved = budgetEstimateService.approvedDocument(event.getId());
        if (approved.isEmpty()) {
            return new PendingImportSummary(0, false);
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
        boolean contingencyPending = !contingencyLines.isEmpty()
            && !contingencyKeyFor(contingencyLines).equals(
                existingBudget.map(EventBudget::getContingencySourceEstimateRef).orElse(null));
        return new PendingImportSummary(pendingLineCount, contingencyPending);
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

        if (imported > 0) {
            collaborationService.trackActivity(
                event.getOrganizationId(), event.getId(), "BUDGET_LINES_SEEDED",
                EventCollaborationService.EVENT_BUDGET, budget.getId(),
                tenantContext.getUserId(),
                imported + " budget line(s) imported from the approved estimate", null);
        }
        return new SeedResult(imported, skipped, new BudgetService.BudgetWithLines(
            budget, budgetPort.findBudgetLines(budget.getId())));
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
