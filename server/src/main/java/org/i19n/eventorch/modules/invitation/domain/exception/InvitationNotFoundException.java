package org.i19n.eventorch.modules.invitation.domain.exception;

public class InvitationNotFoundException extends RuntimeException {

    public InvitationNotFoundException(String token) {
        super("Invitation not found for token: " + token);
    }
}
