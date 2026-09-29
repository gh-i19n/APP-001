package org.i19n.eventorch.modules.invitation.interfaces.dto;

import org.i19n.eventorch.modules.invitation.domain.OrganizationInvitation;

import java.util.UUID;

public record OrganizationInvitationResponse(
    UUID id,
    UUID organizationId,
    String organizationName,
    String invitedByName,
    String email,
    String orgRole,
    String status,
    String deliveryStatus,
    String expiresAt,
    String inviteUrl
) {
    public static OrganizationInvitationResponse from(
        OrganizationInvitation invitation,
        String organizationName,
        String invitedByName,
        String status,
        String inviteUrl
    ) {
        return new OrganizationInvitationResponse(
            invitation.getId(), invitation.getOrganizationId(), organizationName, invitedByName,
            invitation.getEmail(), invitation.getOrgRole(), status,
            invitation.getDeliveryStatus(), invitation.getExpiresAt().toString(), inviteUrl);
    }
}
