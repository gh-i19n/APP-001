package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record ProposePlanRequest(
    @NotBlank String brief
) {}
