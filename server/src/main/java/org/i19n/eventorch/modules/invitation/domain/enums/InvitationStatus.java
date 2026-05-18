package org.i19n.eventorch.modules.invitation.domain.enums;

/**
 * Lifecycle status of a {@link ProviderInvitation}.
 * Transitions are enforced by {@link InvitationStatusStateMachine}.
 */
public enum InvitationStatus {

    PENDING,
    ACCEPTED,
    DECLINED,
    EXPIRED,
    CANCELLED
}
