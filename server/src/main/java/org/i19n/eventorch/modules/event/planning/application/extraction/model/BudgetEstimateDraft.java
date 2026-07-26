package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.UncataloguedResolution;

import java.math.BigDecimal;
import java.util.List;

/**
 * The AI-generated (or deterministically derived) bottom-up budget estimate for
 * an event, produced from the confirmed Understanding of the Brief (scope,
 * location, attendance, programme). It is a Concept-stage advisory artifact —
 * it never overwrites the planner-owned {@code EventBudget.totalAmount}; the
 * {@link BudgetEstimateAnalysis} compares the two.
 *
 * <p>Each {@link EstimateLine} names the catalog service it funds, so the
 * estimate, the budget, and the plan all describe one piece of work in the same
 * words (ADR-019). Scope with no catalog service to fund it is held separately
 * in {@link UncataloguedItem} rather than being attributed to a near-miss
 * service.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record BudgetEstimateDraft(
        List<EstimateLine> lines,
        List<String> assumptions,
        List<String> factorsConsidered,
        String overallConfidence,
        String currency,
        /**
         * Scope the catalog has no service for. Kept separate rather than
         * force-fitted onto a near-miss slug: a wrong attribution is harder to
         * see and correct than an explicit gap.
         */
        List<UncataloguedItem> uncatalogued) {

    public BudgetEstimateDraft {
        lines = lines != null ? List.copyOf(lines) : List.of();
        assumptions = assumptions != null ? List.copyOf(assumptions) : List.of();
        factorsConsidered = factorsConsidered != null ? List.copyOf(factorsConsidered) : List.of();
        uncatalogued = uncatalogued != null ? List.copyOf(uncatalogued) : List.of();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record EstimateLine(
            String label,
            String scopeReference,
            EventCapability capabilityType,
            BigDecimal estimatedAmount,
            String rationale,
            String confidence,
            /**
             * The catalog service this line funds. Null only for the contingency
             * reserve, which is a computed floor rather than a purchased
             * capability.
             */
            String catalogServiceSlug,
            /** The UOB section that justifies this service being on the plan. */
            String justifyingSection) {
    }

    /**
     * Scope with no catalog service to fund it.
     *
     * <p>Carries its own resolution rather than being converted into a line the
     * moment a planner decides: the record of what the catalog was missing, and
     * what was decided about it, is the signal that tells us which services the
     * catalog should grow. It becomes a real budget line at import.
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record UncataloguedItem(
            String id,
            String label,
            BigDecimal estimatedAmount,
            String rationale,
            String justifyingSection,
            UncataloguedResolution resolution,
            /** Retired. Only ever set on drafts saved before 2026-07-26. */
            String mappedSlug,
            /**
             * Where the accepted service is delivered and where its money
             * reports. A resolved item is a service in its own right with its
             * own budget line — it is never less structured than a catalog
             * service, only less reusable.
             */
            String oneOffWorkstream,
            EventCapability oneOffCapability) {

        public UncataloguedItem {
            resolution = resolution != null ? resolution : UncataloguedResolution.UNRESOLVED;
        }

        /**
         * Whether this item has become a service the budget can carry.
         *
         * <p>Deliberately excludes the retired MAPPED value: an item still
         * carrying it was pointed at another service rather than made one, so it
         * needs deciding again. Treating it as resolved would let a pre-2026-07-26
         * draft through the acceptance gate with money that never reaches the
         * budget.
         */
        public boolean isResolved() {
            return resolution == UncataloguedResolution.ONE_OFF;
        }
    }

    public static BudgetEstimateDraft empty() {
        return new BudgetEstimateDraft(List.of(), List.of(), List.of(), null, null, List.of());
    }
}
