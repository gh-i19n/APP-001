package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.BudgetEstimateService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetEstimateStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Client-facing shape of a budget estimate: the editable {@link BudgetEstimateDraft}
 * line items plus the derived {@link BudgetEstimateAnalysis} (estimate-vs-given
 * comparison) and its review status.
 */
public record BudgetEstimateResponse(
        UUID id,
        UUID planId,
        UUID eventId,
        BudgetEstimateStatus status,
        int latestVersionNumber,
        boolean hasApprovedVersion,
        BudgetEstimateDraft draft,
        BudgetEstimateAnalysis analysis,
        BigDecimal contingencyRate,
        /** Brief sections the estimate appears not to have acted on. Advisory — never blocks acceptance. */
        java.util.List<org.i19n.eventorch.modules.event.planning.application.extraction
            .ScopeCoverageEvaluator.CoverageGap> coverageGaps,
        boolean sourceChanged,
        Instant updatedAt) {

    public static BudgetEstimateResponse from(BudgetEstimateService.BudgetEstimateView view) {
        return new BudgetEstimateResponse(
            view.id(),
            view.planId(),
            view.eventId(),
            view.status(),
            view.latestVersionNumber(),
            view.hasApprovedVersion(),
            view.draft(),
            view.analysis(),
            view.contingencyRate(),
            view.coverageGaps(),
            view.sourceChanged(),
            view.updatedAt()
        );
    }
}
