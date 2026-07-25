package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** HTTP input for editing, assigning, or completing a responsibility. */
public record UpdateWorkstreamResponsibilityRequest(
    @NotNull Long expectedVersion,
    @Size(max = 500) String title,
    String description,
    @Size(max = 100) String suggestedOwnerRole,
    String priority,
    String status,
    UUID assignedTeamMemberId,
    Boolean clearAssignedTeamMember
) {}
