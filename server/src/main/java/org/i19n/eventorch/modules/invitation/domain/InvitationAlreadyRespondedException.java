package org.i19n.eventorch.modules.invitation.domain;

public class InvitationAlreadyRespondedException extends RuntimeException {

    public InvitationAlreadyRespondedException(InvitationStatus currentStatus) {
        super("Invitation already finalised with status " + currentStatus + ".");
    }
}
