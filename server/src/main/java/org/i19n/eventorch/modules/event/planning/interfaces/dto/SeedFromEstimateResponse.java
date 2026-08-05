package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.BudgetEstimateBridgeService;

public record SeedFromEstimateResponse(
    int imported,
    int skipped,
    /** Services created for scope the catalog had no service for. */
    int servicesCreated,
    BudgetResponse budget
) {
    public static SeedFromEstimateResponse from(BudgetEstimateBridgeService.SeedResult result) {
        return new SeedFromEstimateResponse(
            result.imported(), result.skipped(), result.servicesCreated(),
            BudgetResponse.from(result.budget()));
    }
}
