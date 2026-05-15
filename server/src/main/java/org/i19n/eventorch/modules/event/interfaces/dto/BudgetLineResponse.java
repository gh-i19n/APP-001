package org.i19n.eventorch.modules.event.interfaces.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record BudgetLineResponse(
    UUID serviceId,
    String serviceName,
    BigDecimal planned,
    BigDecimal actual,
    BigDecimal variance
) {}