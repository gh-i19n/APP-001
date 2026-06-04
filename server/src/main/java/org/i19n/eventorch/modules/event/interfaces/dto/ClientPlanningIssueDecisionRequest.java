package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.Map;

public record ClientPlanningIssueDecisionRequest(
    @NotBlank String decision,
    Map<String, Object> answer
) {}
