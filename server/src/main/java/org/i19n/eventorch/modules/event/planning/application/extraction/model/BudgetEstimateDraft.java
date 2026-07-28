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
             * Where the accepted service's money reports. A resolved item is a
             * service in its own right with its own budget line — it is never
             * less structured than a catalog service, only less reusable.
             *
             * <p>The lane that used to sit beside this is gone with the
             * workstream layer. Drafts saved before 2026-07-27 still carry it in
             * their stored JSON; {@code @JsonIgnoreProperties} drops it on read.
             */
            EventCapability oneOffCapability) {

        public UncataloguedItem {
            resolution = resolution != null ? resolution : UncataloguedResolution.UNRESOLVED;
        }

        /**
         * Whether this item has a decision the budget can act on.
         *
         * <p>Includes the retired MAPPED value. The mechanism it chose was wrong
         * and is no longer offered, but the choice still carries the planner's
         * signal about where the work belongs, and the import now reads it that
         * way — as its own service under the mapped service's capability, never merged
         * into it. Nothing is outstanding, so nothing needs deciding again.
         *
         * <p>Treating MAPPED as unresolved instead would retroactively invalidate
         * concepts a client has already approved and locked: the item would
         * resurface as outstanding on a surface no one can edit without a full
         * amendment cycle, to repair a classification that changes no
         * client-facing figure.
         */
        public boolean isResolved() {
            return resolution != UncataloguedResolution.UNRESOLVED;
        }
    }

    public static BudgetEstimateDraft empty() {
        return new BudgetEstimateDraft(List.of(), List.of(), List.of(), null, null, List.of());
    }
}
