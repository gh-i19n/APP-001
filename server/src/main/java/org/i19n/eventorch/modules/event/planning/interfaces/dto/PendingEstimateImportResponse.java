package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.BudgetEstimateBridgeService;

/** How much of the approved Concept estimate is not yet reflected in the operational budget. */
public record PendingEstimateImportResponse(
    int pendingLineCount,
    /** Imported scope still missing the service that owns the work. */
    int pendingServiceCount,
    boolean contingencyPending,
    boolean hasPending
) {
    public static PendingEstimateImportResponse from(
            BudgetEstimateBridgeService.PendingImportSummary summary) {
        return new PendingEstimateImportResponse(
            summary.pendingLineCount(), summary.pendingServiceCount(),
            summary.contingencyPending(), summary.hasPending());
    }
}
