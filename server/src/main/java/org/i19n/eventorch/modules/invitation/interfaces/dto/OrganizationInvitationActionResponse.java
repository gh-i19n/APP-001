package org.i19n.eventorch.modules.invitation.interfaces.dto;

import org.i19n.eventorch.modules.identity.application.OrganizationMemberService;

public record OrganizationInvitationActionResponse(
    String outcome,
    OrganizationMemberService.MemberDto member,
    OrganizationInvitationResponse invitation,
    String deliveryStatus,
    String inviteUrl
) {
}
