package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;

import java.util.UUID;

public record AddTeamMemberRequest(
    @NotNull UUID userId,
    @NotBlank @Size(max = 255) String name,
    @Size(max = 255) String email,
    @Size(max = 100) String role,
    OrgType orgType,
    TeamMemberLayer layer,
    EventRole eventRole
) {}
