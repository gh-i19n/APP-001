package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateBriefRequest(
    @NotBlank(message = "Brief text is required")
    String rawText,

    String sourceType,

    java.util.UUID eventId
) {}
