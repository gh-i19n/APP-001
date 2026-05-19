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
    Display display,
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
            displayFor(service),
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

    private static Display displayFor(Service service) {
        return switch (service.getStatus()) {
            case COMPLETED -> new Display(
                "Complete",
                "success",
                "This service is finished.",
                "Review closeout notes"
            );
            case IN_PROGRESS -> new Display(
                "In progress",
                "info",
                "This service is actively being worked on.",
                "Track execution"
            );
            case BLOCKED -> new Display(
                "Blocked",
                "danger",
                "This service cannot move forward until its blocker is resolved.",
                "Resolve blocker"
            );
            case CONFIRMED -> new Display(
                "Confirmed",
                "success",
                "Provider, scope, timing, and planning details are confirmed.",
                "Keep ready for lock"
            );
            case ASSIGNED -> new Display(
                "Provider accepted",
                "info",
                "The provider accepted the request. Confirm scope and timing before locking the plan.",
                "Confirm service"
            );
            case NOT_ASSIGNED -> hasProvider(service)
                ? new Display(
                    "Awaiting provider response",
                    "warning",
                    "Invitation sent. Waiting for the provider to accept or decline.",
                    "Follow up with provider"
                )
                : new Display(
                    "Needs provider",
                    "warning",
                    "No provider has been selected for this service.",
                    "Assign provider"
                );
        };
    }

    private static boolean hasProvider(Service service) {
        return service.getProviderId() != null
            || (service.getProviderName() != null && !service.getProviderName().isBlank());
    }

    public record Display(
        String label,
        String tone,
        String summary,
        String action
    ) {}
}
