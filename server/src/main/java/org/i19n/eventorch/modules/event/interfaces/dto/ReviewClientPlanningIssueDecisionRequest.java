package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.Map;

public record ReviewClientPlanningIssueDecisionRequest(
    @NotBlank String action,
    Map<String, Object> answer
) {}
