package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.plan.model.PlanGeneratedService;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.util.UUID;

public record PlanGeneratedServiceResponse(
    UUID id,
    String code,
    String name,
    ServiceTiming timing,
    BigDecimal budgetPlanned,
    boolean created
) {

    public static PlanGeneratedServiceResponse from(PlanGeneratedService service) {
        return new PlanGeneratedServiceResponse(
            service.getId(),
            service.getCode(),
            service.getName(),
            service.getTiming(),
            service.getBudgetPlanned(),
            service.isCreated()
        );
    }
}
