package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** HTTP input for adding an internal responsibility beneath a workstream. */
public record CreateWorkstreamResponsibilityRequest(
    @NotBlank @Size(max = 500) String title,
    String description,
    @Size(max = 100) String suggestedOwnerRole,
    String priority,
    UUID assignedTeamMemberId
) {}
