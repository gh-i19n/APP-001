package org.i19n.eventorch.modules.event.intake.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record BriefSubmitRequest(
    @NotBlank(message = "Brief text is required")
    String rawText,
    String source
) {}
