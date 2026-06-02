package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import org.i19n.eventorch.modules.event.domain.enums.Priority;

/**
 * Payload for a planner manually adding a service requirement to a workstream. Only the planner's
 * minimal decisions are collected; the remaining fields default (status NEEDS_REVIEW, PLANNING
 * phase, PRE_EVENT timing) and are refined later via the edit form.
 */
public record CreateServiceRequirementRequest(
    @NotBlank String serviceName,
    String workstreamId,
    Priority priority
) {}
