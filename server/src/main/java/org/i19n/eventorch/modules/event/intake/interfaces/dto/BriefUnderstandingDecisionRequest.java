package org.i19n.eventorch.modules.event.intake.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.Map;
import java.util.UUID;

public record BriefUnderstandingDecisionRequest(
    @NotBlank String decision,
    String comment,
    Map<UUID, Map<String, Object>> answers
) {}
