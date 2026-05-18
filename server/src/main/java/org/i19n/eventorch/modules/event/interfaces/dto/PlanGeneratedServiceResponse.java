package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.PlanGeneratedService;
import org.i19n.eventorch.modules.event.domain.ServiceTiming;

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
            service.id(),
            service.code(),
            service.name(),
            service.timing(),
            service.budgetPlanned(),
            service.created()
        );
    }
}
