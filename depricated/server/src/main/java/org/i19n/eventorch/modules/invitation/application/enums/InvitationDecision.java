package org.i19n.eventorch.modules.invitation.application.enums;

import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;

/**
 * Public-facing decision an invitee can submit through the respond endpoint.
 * Maps to the subset of {@link InvitationStatus} that represents a provider's reply.
 */
public enum InvitationDecision {

    ACCEPTED,
    DECLINED;

    public InvitationStatus toStatus() {
        return switch (this) {
            case ACCEPTED -> InvitationStatus.ACCEPTED;
            case DECLINED -> InvitationStatus.DECLINED;
        };
    }
}
