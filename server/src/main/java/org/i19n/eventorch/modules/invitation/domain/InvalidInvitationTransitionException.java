package org.i19n.eventorch.modules.invitation.domain;

public class InvalidInvitationTransitionException extends RuntimeException {

    public InvalidInvitationTransitionException(String message) {
        super(message);
    }
}
