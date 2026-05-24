package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotNull;

public record LockPlanRequest(
    @NotNull Boolean approval,
    Boolean acknowledgeBudgetOverride
) {}
