package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApprovalRequestEmailServiceTest {

    @Mock
    private EmailDeliveryPort emailDeliveryPort;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private UserRepository userRepository;

    private ApprovalRequestEmailService service() {
        ApprovalRequestEmailService service = new ApprovalRequestEmailService(
            emailDeliveryPort, eventRepository, userRepository);
        org.springframework.test.util.ReflectionTestUtils.setField(
            service, "clientPortalUrl", "http://localhost:3004");
        return service;
    }

    private ExternalPortalAccess access() {
        ExternalPortalAccess access = new ExternalPortalAccess();
        access.setEmail("client@example.com");
        access.setDisplayName("Client Sponsor");
        access.setToken("abc123token");
        return access;
    }

    @Test
    void sendsAnAccurateApprovalRequestEmailNotTheGenericInvite() {
        UUID eventId = UUID.randomUUID();
        UUID requestedBy = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setEventId(eventId);
        approval.setSubjectType(ApprovalSubjectType.EVENT_PLAN);
        approval.setTitle("Approve the event concept");
        approval.setDescription(null);

        Event event = new Event();
        event.setId(eventId);
        event.setName("Product Launch Summit");

        User requester = new User();
        requester.setFirstName("Ada");
        requester.setLastName("Planner");

        when(emailDeliveryPort.available()).thenReturn(true);
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
        when(userRepository.findById(requestedBy)).thenReturn(Optional.of(requester));

        service().sendApprovalRequestEmail(approval, access(), requestedBy);

        ArgumentCaptor<EmailMessage> captor = ArgumentCaptor.forClass(EmailMessage.class);
        verify(emailDeliveryPort).sendHtml(captor.capture());
        EmailMessage sent = captor.getValue();

        assertThat(sent.to()).isEqualTo("client@example.com");
        assertThat(sent.subject()).isEqualTo("Approve the event concept — Product Launch Summit");
        assertThat(sent.subject()).doesNotContain("invited you to");
        assertThat(sent.html()).contains("Ada Planner");
        assertThat(sent.html()).contains("Approve the event concept");
        assertThat(sent.html()).contains("Product Launch Summit");
        assertThat(sent.html()).contains("http://localhost:3004/client/abc123token");
        assertThat(sent.html()).doesNotContain("invited you to the Eventorch client portal");
    }

    @Test
    void includesTheApprovalDescriptionWhenPresent() {
        UUID eventId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setEventId(eventId);
        approval.setSubjectType(ApprovalSubjectType.BUDGET);
        approval.setTitle("Approve Q3 budget");
        approval.setDescription("Please confirm the revised catering allocation.");

        when(emailDeliveryPort.available()).thenReturn(true);
        when(eventRepository.findById(eventId)).thenReturn(Optional.empty());

        service().sendApprovalRequestEmail(approval, access(), null);

        ArgumentCaptor<EmailMessage> captor = ArgumentCaptor.forClass(EmailMessage.class);
        verify(emailDeliveryPort).sendHtml(captor.capture());
        assertThat(captor.getValue().html())
            .contains("Please confirm the revised catering allocation.")
            .contains("Your planning team");
        assertThat(captor.getValue().subject()).isEqualTo("Approve Q3 budget — your event");
    }

    @Test
    void doesNothingWhenRecipientHasNoEmail() {
        ExternalPortalAccess accessWithoutEmail = new ExternalPortalAccess();
        accessWithoutEmail.setToken("tok");

        service().sendApprovalRequestEmail(new Approval(), accessWithoutEmail, null);

        verifyNoInteractions(emailDeliveryPort);
    }

    @Test
    void skipsDeliveryWhenProviderNotConfigured() {
        when(emailDeliveryPort.available()).thenReturn(false);

        service().sendApprovalRequestEmail(new Approval(), access(), null);

        verify(emailDeliveryPort).available();
        verify(emailDeliveryPort, org.mockito.Mockito.never()).sendHtml(any());
    }
}
