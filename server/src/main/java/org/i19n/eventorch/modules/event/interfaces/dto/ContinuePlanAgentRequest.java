package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentDraft;

public record ContinuePlanAgentRequest(
    @NotBlank String message,
    PlanAgentDraft draft
) {}
