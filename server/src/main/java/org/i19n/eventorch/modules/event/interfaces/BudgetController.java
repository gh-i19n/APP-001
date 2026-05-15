package org.i19n.eventorch.modules.event.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.BudgetService;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/budget")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetService budgetService;

    record BudgetLineResponse(
        UUID serviceId,
        String serviceName,
        BigDecimal planned,
        BigDecimal actual,
        BigDecimal variance
    ) {
    }

    public record BudgetSummaryResponse(
        BigDecimal totalPlanned,
        BigDecimal totalActual,
        BigDecimal totalVariance,
        List<BudgetLineResponse> lines
    ) {
    }

    @GetMapping
    public ResponseEntity<ApiResponse<BudgetSummaryResponse>> getBudget(@PathVariable UUID eventId) {
        var summary = budgetService.calculateBudget(eventId);
        var lines = summary.lines().stream()
                           .map(l -> new BudgetLineResponse(l.serviceId(), l.serviceName(), l.planned(), l.actual(),
                               l.variance()))
                           .toList();
        return ResponseEntity.ok(ApiResponse.success(
            new BudgetSummaryResponse(summary.totalPlanned(), summary.totalActual(), summary.totalVariance(), lines)
                                                    ));
    }
}
