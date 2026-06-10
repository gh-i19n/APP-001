package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.i19n.eventorch.modules.event.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.domain.enums.TeamMemberLayer;

import java.util.UUID;

public record AddTeamMemberRequest(
    UUID userId,
    @NotBlank @Size(max = 255) String name,
    @Size(max = 255) String email,
    @Size(max = 100) String role,
    OrgType orgType,
    TeamMemberLayer layer,
    EventRole eventRole
) {}
