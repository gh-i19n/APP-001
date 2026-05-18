package org.i19n.eventorch.modules.invitation.domain;

import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.enums.MessagingChannel;
import org.i19n.eventorch.modules.invitation.domain.exception.InvalidInvitationTransitionException;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.invitation.domain.service.InvitationStatusStateMachine;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class ProviderInvitationTest {

    private final InvitationStatusStateMachine machine = new InvitationStatusStateMachine();

    @Test
    void respondMarksAcceptedAndRecordsTimestamp() {
        ProviderInvitation invitation = newPending();
        Instant now = Instant.parse("2026-05-16T10:15:00Z");

        invitation.respond(InvitationStatus.ACCEPTED, machine, now);

        assertEquals(InvitationStatus.ACCEPTED, invitation.getStatus());
        assertEquals(now, invitation.getRespondedAt());
    }

    @Test
    void respondRejectsNonResponseStatuses() {
        ProviderInvitation invitation = newPending();
        assertThrows(InvalidInvitationTransitionException.class,
            () -> invitation.respond(InvitationStatus.EXPIRED, machine, Instant.now()));
    }

    @Test
    void cannotRespondTwice() {
        ProviderInvitation invitation = newPending();
        invitation.respond(InvitationStatus.ACCEPTED, machine, Instant.now());

        assertThrows(InvalidInvitationTransitionException.class,
            () -> invitation.respond(InvitationStatus.DECLINED, machine, Instant.now()));
    }

    @Test
    void cancelMovesPendingToCancelled() {
        ProviderInvitation invitation = newPending();
        invitation.cancel(machine);
        assertEquals(InvitationStatus.CANCELLED, invitation.getStatus());
    }

    @Test
    void expireMovesPendingToExpired() {
        ProviderInvitation invitation = newPending();
        invitation.expire(machine);
        assertEquals(InvitationStatus.EXPIRED, invitation.getStatus());
    }

    private ProviderInvitation newPending() {
        ProviderInvitation invitation = new ProviderInvitation();
        invitation.setOrganizationId(UUID.randomUUID());
        invitation.setServiceId(UUID.randomUUID());
        invitation.setProviderId(UUID.randomUUID());
        invitation.setToken("test-token");
        invitation.setStatus(InvitationStatus.PENDING);
        invitation.setChannel(MessagingChannel.LOGGING);
        invitation.setPhoneSnapshot("+15555550100");
        invitation.setSentAt(Instant.now());
        invitation.setExpiresAt(Instant.now().plusSeconds(3600));
        assertNotNull(invitation);
        return invitation;
    }
}
