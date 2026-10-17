package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus;

import java.time.LocalDate;
import java.util.UUID;

public final class EventRiskRequests {
    private EventRiskRequests() {}

    public record Create(
        @NotBlank @Size(max = 2000) String risk,
        @Size(max = 160) String headline,
        @NotNull Priority likelihood,
        @NotNull Priority impact,
        @Size(max = 4000) String mitigation,
        UUID ownerUserId,
        UUID affectedPackageId,
        @Size(max = 1000) String triggerCondition,
        LocalDate reviewDueDate
    ) {}

    public record Update(
        @NotNull Long version,
        @NotBlank @Size(max = 2000) String risk,
        @Size(max = 160) String headline,
        @NotNull Priority likelihood,
        @NotNull Priority impact,
        @Size(max = 4000) String mitigation,
        UUID ownerUserId,
        UUID affectedPackageId,
        @Size(max = 1000) String triggerCondition,
        LocalDate reviewDueDate
    ) {}

    public record Treatment(
        @NotNull Long version,
        @NotBlank @Size(max = 4000) String mitigation,
        @Size(max = 1000) String triggerCondition,
        LocalDate reviewDueDate
    ) {}

    public record Decision(
        @NotNull Long version,
        @NotNull RiskStatus status,
        @NotBlank @Size(max = 2000) String reason
    ) {}
}
