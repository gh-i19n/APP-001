package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;

import java.math.BigDecimal;
import java.util.List;

/**
 * The AI-generated (or deterministically derived) bottom-up budget estimate for
 * an event, produced from the confirmed Understanding of the Brief (scope,
 * location, attendance, programme). It is a Concept-stage advisory artifact —
 * it never overwrites the planner-owned {@code EventBudget.totalAmount}; the
 * {@link BudgetEstimateAnalysis} compares the two.
 *
 * <p>Each {@link EstimateLine} carries a {@code capabilityType} and a
 * {@code scopeReference} so a later Coordination-stage bridge can map accepted
 * estimate lines onto workstream-scoped budget lines.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record BudgetEstimateDraft(
        List<EstimateLine> lines,
        List<String> assumptions,
        List<String> factorsConsidered,
        String overallConfidence,
        String currency) {

    public BudgetEstimateDraft {
        lines = lines != null ? List.copyOf(lines) : List.of();
        assumptions = assumptions != null ? List.copyOf(assumptions) : List.of();
        factorsConsidered = factorsConsidered != null ? List.copyOf(factorsConsidered) : List.of();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record EstimateLine(
            String label,
            String scopeReference,
            EventCapability capabilityType,
            BigDecimal estimatedAmount,
            String rationale,
            String confidence) {
    }

    public static BudgetEstimateDraft empty() {
        return new BudgetEstimateDraft(List.of(), List.of(), List.of(), null, null);
    }
}
