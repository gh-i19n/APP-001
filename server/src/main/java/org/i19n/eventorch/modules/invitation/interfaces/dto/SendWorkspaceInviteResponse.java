package org.i19n.eventorch.modules.invitation.interfaces.dto;

/**
 * Tells the UI how the invite request was fulfilled so it can say
 * "added to this event" (DIRECTLY_ADDED — the account already existed, no
 * email went out) versus "invitation sent" (INVITE_SENT). {@code invitation}
 * is null for direct adds.
 */
public record SendWorkspaceInviteResponse(
    String outcome,
    WorkspaceInvitationResponse invitation
) {
}
