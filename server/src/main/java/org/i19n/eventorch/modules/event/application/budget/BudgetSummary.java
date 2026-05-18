package org.i19n.eventorch.modules.event.application.budget;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Getter
@RequiredArgsConstructor
public class BudgetSummary {

    private final BigDecimal totalPlanned;
    private final BigDecimal totalActual;
    private final BigDecimal totalVariance;
    private final List<BudgetLine> lines;
}
