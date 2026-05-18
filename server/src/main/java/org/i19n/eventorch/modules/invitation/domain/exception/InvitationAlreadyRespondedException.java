package org.i19n.eventorch.modules.invitation.domain.exception;

import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;

public class InvitationAlreadyRespondedException extends RuntimeException {

    public InvitationAlreadyRespondedException(InvitationStatus currentStatus) {
        super("Invitation already finalised with status " + currentStatus + ".");
    }
}
