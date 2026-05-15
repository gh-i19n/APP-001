package org.i19n.eventorch.modules.event.interfaces.dto;

import java.math.BigDecimal;
import java.util.List;

public record BudgetSummaryResponse(
    BigDecimal totalPlanned,
    BigDecimal totalActual,
    BigDecimal totalVariance,
    List<BudgetLineResponse> lines
) {}
