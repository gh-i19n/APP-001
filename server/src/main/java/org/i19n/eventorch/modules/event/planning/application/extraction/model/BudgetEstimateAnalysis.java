package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;

import java.math.BigDecimal;
import java.util.List;

/**
 * The result of comparing a {@link BudgetEstimateDraft} against the planner's
 * given budget ({@code EventBudget.totalAmount}). This is the canonical
 * estimate-vs-given comparison owned by {@code BudgetEstimateAnalyzer} — no
 * other surface may compute variance with a parallel ad-hoc formula.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record BudgetEstimateAnalysis(
        BigDecimal givenBudget,
        BigDecimal estimatedTotal,
        BigDecimal variance,
        Double variancePercent,
        Status status,
        String currency,
        List<CapabilityBreakdown> breakdown,
        String overallConfidence,
        List<String> factorsConsidered) {

    public BudgetEstimateAnalysis {
        breakdown = breakdown != null ? List.copyOf(breakdown) : List.of();
        factorsConsidered = factorsConsidered != null ? List.copyOf(factorsConsidered) : List.of();
    }

    /**
     * UNDER — the estimate comes in under the given budget; ON_TARGET — within
     * the tolerance band; OVER — the estimate exceeds the given budget;
     * NO_BUDGET — no given budget has been set to compare against.
     */
    public enum Status {
        UNDER, ON_TARGET, OVER, NO_BUDGET
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CapabilityBreakdown(
            EventCapability capabilityType,
            BigDecimal amount,
            Double shareOfTotal) {
    }
}
