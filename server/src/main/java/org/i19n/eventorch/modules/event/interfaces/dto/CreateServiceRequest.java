package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CreateServiceRequest(
    @NotBlank String name,
    ServiceTiming timing,
    UUID providerId,
    String providerName,
    BigDecimal budgetPlanned,
    LocalDate scheduleStart,
    LocalDate scheduleEnd,
    String notes,
    List<DeliverableRequest> deliverables
) {}
