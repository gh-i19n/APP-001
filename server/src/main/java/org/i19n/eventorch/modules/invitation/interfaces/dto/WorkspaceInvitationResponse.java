package org.i19n.eventorch.modules.invitation.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;

import java.util.UUID;

public record WorkspaceInvitationResponse(
    UUID id,
    UUID eventId,
    String eventName,
    String invitedByName,
    String email,
    String displayName,
    EventRole eventRole,
    String status,
    String expiresAt
) {
    public static WorkspaceInvitationResponse from(
        WorkspaceInvitation inv,
        String eventName,
        String invitedByName
    ) {
        return new WorkspaceInvitationResponse(
            inv.getId(),
            inv.getEventId(),
            eventName,
            invitedByName,
            inv.getEmail(),
            inv.getDisplayName(),
            EventRole.valueOf(inv.getEventRole()),
            inv.getStatus(),
            inv.getExpiresAt().toString()
        );
    }
}
