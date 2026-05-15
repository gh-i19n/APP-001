package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record UpdateReviewItemRequest(
    @NotBlank String detail,
    boolean passed
) {}