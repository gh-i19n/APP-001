package org.i19n.eventorch.modules.event.application.plan.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.util.UUID;

@Getter
@RequiredArgsConstructor
public class PlanGeneratedService {

    private final UUID id;
    private final String code;
    private final String name;
    private final ServiceTiming timing;
    private final BigDecimal budgetPlanned;
    private final boolean created;
}
