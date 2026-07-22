package org.i19n.eventorch.modules.invitation.application;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentCaptor.forClass;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WorkspaceInvitationEmailServiceTest {

    @Test
    void existingAccountEmailUsesRecipientBoundOrganizationEntryRoute() {
        EmailDeliveryPort delivery = mock(EmailDeliveryPort.class);
        EventRepository eventRepository = mock(EventRepository.class);
        UserRepository userRepository = mock(UserRepository.class);
        WorkspaceInvitationEmailService service = new WorkspaceInvitationEmailService(
            delivery, eventRepository, userRepository);
        ReflectionTestUtils.setField(service, "appUrl", "http://localhost:3003");

        UUID organizationId = UUID.randomUUID();
        UUID recipientId = UUID.randomUUID();
        User recipient = new User();
        recipient.setId(recipientId);
        recipient.setEmail("planner@example.com");
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.setOrganizationId(organizationId);
        event.setName("Access Bank Forum");
        event.setSlug("access-bank-forum");

        when(delivery.available()).thenReturn(true);
        when(userRepository.findByEmail("planner@example.com"))
            .thenReturn(Optional.of(recipient));

        service.sendAddedToEventEmail(
            "planner@example.com", event, "COLLABORATOR", null);

        var message = forClass(EmailMessage.class);
        verify(delivery).sendHtml(message.capture());
        assertThat(message.getValue().to()).isEqualTo("planner@example.com");
        assertThat(message.getValue().html())
            .contains("/open-event?event=access-bank-forum")
            .contains(organizationId.toString())
            .contains(recipientId.toString())
            .doesNotContain("href=\"http://localhost:3003/events/access-bank-forum\"");
    }
}
