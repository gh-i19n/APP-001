package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record ServiceResponse(
    UUID id,
    String code,
    String name,
    ServiceTiming timing,
    ServiceStatus status,
    UUID providerId,
    String providerName,
    BigDecimal budgetPlanned,
    BigDecimal budgetActual,
    LocalDate scheduleStart,
    LocalDate scheduleEnd,
    String notes,
    List<ServiceDeliverableResponse> deliverables,
    UUID createdBy,
    Instant createdAt,
    Instant updatedAt
) {
    public static ServiceResponse from(Service service, List<ServiceDeliverableResponse> deliverables) {
        return new ServiceResponse(
            service.getId(),
            service.getCode(),
            service.getName(),
            service.getTiming(),
            service.getStatus(),
            service.getProviderId(),
            service.getProviderName(),
            service.getBudgetPlanned(),
            service.getBudgetActual(),
            service.getScheduleStart(),
            service.getScheduleEnd(),
            service.getNotes(),
            deliverables,
            service.getCreatedBy(),
            service.getCreatedAt(),
            service.getUpdatedAt()
        );
    }
}
