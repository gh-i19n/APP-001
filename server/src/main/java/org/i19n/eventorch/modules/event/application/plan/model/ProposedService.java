package org.i19n.eventorch.modules.event.application.plan.model;

import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ProposedService(
    String name,
    ServiceTiming timing,
    BigDecimal budgetEstimate,
    LocalDate scheduleStart,
    LocalDate scheduleEnd,
    String notes,
    String sourceInBrief
) {}
