package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetComparisonBaseline;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Canonical owner of the estimate-vs-given budget comparison. Stateless — the
 * caller fetches the estimate draft and the UOB-derived comparison baseline
 * and passes them in. No repository access, no side effects.
 *
 * <p>This is the single authoritative place that computes budget variance for
 * the Concept package; no other surface may re-derive it with a parallel
 * formula.
 */
@Component
public class BudgetEstimateAnalyzer {

    /**
     * The estimate is considered ON_TARGET when it lands within ±10% of the
     * given budget — outside that band it reads as materially UNDER or OVER.
     */
    private static final BigDecimal TOLERANCE = new BigDecimal("0.10");

    public BudgetEstimateAnalysis analyze(
        BudgetEstimateDraft estimate,
        BudgetComparisonBaseline givenBudget
    ) {
        BudgetEstimateDraft draft = estimate != null ? estimate : BudgetEstimateDraft.empty();
        BigDecimal estimatedTotal = estimatedTotal(draft);
        BigDecimal given = givenBudget != null ? givenBudget.amount() : null;
        String currency = resolveCurrency(draft, givenBudget);

        BigDecimal variance = null;
        Double variancePercent = null;
        BudgetEstimateAnalysis.Status status = BudgetEstimateAnalysis.Status.NO_BUDGET;

        if (given != null && given.signum() > 0) {
            variance = estimatedTotal.subtract(given);
            variancePercent = variance
                .divide(given, 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, RoundingMode.HALF_UP)
                .doubleValue();
            BigDecimal band = given.multiply(TOLERANCE);
            if (variance.abs().compareTo(band) <= 0) {
                status = BudgetEstimateAnalysis.Status.ON_TARGET;
            } else if (variance.signum() > 0) {
                status = BudgetEstimateAnalysis.Status.OVER;
            } else {
                status = BudgetEstimateAnalysis.Status.UNDER;
            }
        }

        return new BudgetEstimateAnalysis(
            given,
            estimatedTotal,
            variance,
            variancePercent,
            status,
            currency,
            breakdown(draft, estimatedTotal),
            draft.overallConfidence(),
            draft.factorsConsidered()
        );
    }

    /**
     * Every figure the estimate carries, including scope the catalog has no
     * service for.
     *
     * <p>Uncatalogued money is real spend the event needs. Leaving it out would
     * under-report the estimate — a wrong total is more dangerous than an
     * untidy one — so it counts from the moment it is identified, not from the
     * moment a planner resolves it.
     */
    private BigDecimal estimatedTotal(BudgetEstimateDraft draft) {
        BigDecimal total = BigDecimal.ZERO;
        for (BudgetEstimateDraft.EstimateLine line : draft.lines()) {
            if (line != null && line.estimatedAmount() != null) {
                total = total.add(line.estimatedAmount());
            }
        }
        for (BudgetEstimateDraft.UncataloguedItem item : draft.uncatalogued()) {
            if (item != null && item.estimatedAmount() != null) {
                total = total.add(item.estimatedAmount());
            }
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }

    private List<BudgetEstimateAnalysis.CapabilityBreakdown> breakdown(
            BudgetEstimateDraft draft, BigDecimal estimatedTotal) {
        Map<EventCapability, BigDecimal> byCapability = new LinkedHashMap<>();
        for (BudgetEstimateDraft.EstimateLine line : draft.lines()) {
            if (line == null || line.estimatedAmount() == null) {
                continue;
            }
            // A line with no capability is left uncategorised rather than swept
            // into a default heading; the budget page renders that state
            // explicitly so the planner can place it.
            EventCapability capability = line.capabilityType();
            if (capability == null) {
                continue;
            }
            byCapability.merge(capability, line.estimatedAmount(), BigDecimal::add);
        }
        return byCapability.entrySet().stream()
            .map(entry -> new BudgetEstimateAnalysis.CapabilityBreakdown(
                entry.getKey(),
                entry.getValue().setScale(2, RoundingMode.HALF_UP),
                shareOfTotal(entry.getValue(), estimatedTotal)))
            .toList();
    }

    private Double shareOfTotal(BigDecimal amount, BigDecimal total) {
        if (total == null || total.signum() == 0) {
            return null;
        }
        return amount
            .divide(total, 4, RoundingMode.HALF_UP)
            .multiply(BigDecimal.valueOf(100))
            .setScale(2, RoundingMode.HALF_UP)
            .doubleValue();
    }

    private String resolveCurrency(
        BudgetEstimateDraft draft,
        BudgetComparisonBaseline givenBudget
    ) {
        if (draft.currency() != null && !draft.currency().isBlank()) {
            return draft.currency();
        }
        if (givenBudget != null && givenBudget.currency() != null) {
            return givenBudget.currency();
        }
        return "GBP";
    }
}
