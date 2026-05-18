package org.i19n.eventorch.modules.event.application.budget;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Getter
@RequiredArgsConstructor
public class BudgetLine {

    private final UUID serviceId;
    private final String serviceName;
    private final BigDecimal planned;
    private final BigDecimal actual;
    private final BigDecimal variance;
}
