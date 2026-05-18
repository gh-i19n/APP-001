package org.i19n.eventorch.modules.invitation.domain;

import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.service.InvitationStatusStateMachine;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class InvitationStatusStateMachineTest {

    private final InvitationStatusStateMachine machine = new InvitationStatusStateMachine();

    @Test
    void pendingMayTransitionToAnyTerminalStatus() {
        assertTrue(machine.isValidTransition(InvitationStatus.PENDING, InvitationStatus.ACCEPTED));
        assertTrue(machine.isValidTransition(InvitationStatus.PENDING, InvitationStatus.DECLINED));
        assertTrue(machine.isValidTransition(InvitationStatus.PENDING, InvitationStatus.EXPIRED));
        assertTrue(machine.isValidTransition(InvitationStatus.PENDING, InvitationStatus.CANCELLED));
    }

    @Test
    void terminalStatusesAreTerminal() {
        for (InvitationStatus terminal : new InvitationStatus[] {
            InvitationStatus.ACCEPTED,
            InvitationStatus.DECLINED,
            InvitationStatus.EXPIRED,
            InvitationStatus.CANCELLED
        }) {
            for (InvitationStatus target : InvitationStatus.values()) {
                assertFalse(
                    machine.isValidTransition(terminal, target),
                    "Expected no transition from " + terminal + " to " + target
                );
            }
        }
    }

    @Test
    void pendingCannotSelfTransition() {
        assertFalse(machine.isValidTransition(InvitationStatus.PENDING, InvitationStatus.PENDING));
    }
}
