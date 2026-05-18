package org.i19n.eventorch.modules.event.application;

import org.i19n.eventorch.modules.event.domain.ServiceTiming;

import java.math.BigDecimal;
import java.util.UUID;

public record PlanGeneratedService(
    UUID id,
    String code,
    String name,
    ServiceTiming timing,
    BigDecimal budgetPlanned,
    boolean created
) {}
