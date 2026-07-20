package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.BudgetEstimateBridgeService;

public record SeedFromEstimateResponse(
    int imported,
    int skipped,
    BudgetResponse budget
) {
    public static SeedFromEstimateResponse from(BudgetEstimateBridgeService.SeedResult result) {
        return new SeedFromEstimateResponse(
            result.imported(), result.skipped(), BudgetResponse.from(result.budget()));
    }
}
