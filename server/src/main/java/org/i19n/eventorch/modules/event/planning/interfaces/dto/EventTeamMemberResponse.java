package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;

import java.util.UUID;

public record EventTeamMemberResponse(
    UUID id,
    UUID eventId,
    UUID userId,
    String name,
    String email,
    String role,
    OrgType orgType,
    TeamMemberLayer layer,
    EventRole eventRole,
    String initials
) {
    public static EventTeamMemberResponse from(EventTeamMember m) {
        return new EventTeamMemberResponse(
            m.getId(),
            m.getEventId(),
            m.getUserId(),
            m.getName(),
            m.getEmail(),
            m.getRole(),
            m.getOrgType(),
            m.getLayer(),
            m.getEventRole() != null ? m.getEventRole() : EventRole.COLLABORATOR,
            initials(m.getName())
        );
    }

    private static String initials(String name) {
        if (name == null || name.isBlank()) return "?";
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        return (parts[0].charAt(0) + "" + parts[parts.length - 1].charAt(0)).toUpperCase();
    }
}
