package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ClientPortalAccessEmailService {

    private final EmailDeliveryPort emailDeliveryPort;
    private final EventRepository eventRepository;
    private final EventClientContactRepository clientContactRepository;
    private final UserRepository userRepository;

    @Value("${eventorch.client-portal-url:http://localhost:3004}")
    private String clientPortalUrl;

    void sendInviteEmail(ExternalPortalAccess access, UUID invitedByUserId) {
        if (access.getEmail() == null || access.getEmail().isBlank()) {
            return;
        }
        String portalUrl = clientPortalUrl + "/client/" + access.getToken();
        if (!emailDeliveryPort.available()) {
            log.warn(
                "Client portal email delivery is not configured. Share this portal URL manually with {}: {}",
                access.getEmail(),
                portalUrl
            );
            return;
        }
        try {
            Event event = eventRepository.findById(access.getEventId()).orElse(null);
            EventClientContact contact = access.getClientContactId() == null
                ? null
                : clientContactRepository.findById(access.getClientContactId()).orElse(null);
            String eventName = event != null ? event.getName() : "your event";
            String inviterName = invitedByUserId == null
                ? "Your planning team"
                : userRepository.findById(invitedByUserId)
                    .map(user -> user.getFirstName() + " " + user.getLastName())
                    .orElse("Your planning team");
            String subject = inviterName + " invited you to the " + eventName + " client portal";
            String recipientName = contact != null ? contact.getName() : access.getDisplayName();
            String html = EventorchEmailTemplateRenderer.render(
                "Client Portal Access",
                recipientName,
                EventorchEmailTemplateRenderer.paragraphHtml(
                    EventorchEmailTemplateRenderer.esc(inviterName)
                        + " invited you to the Eventorch client portal for "
                        + EventorchEmailTemplateRenderer.strong(eventName) + "."
                ) + EventorchEmailTemplateRenderer.paragraph(
                    "Use the portal to review approvals, requested changes, and stakeholder decisions in one place."
                ),
                "Open client portal",
                portalUrl,
                "This secure link remains available while your stakeholder access is active."
            );

            emailDeliveryPort.sendHtml(new EmailMessage(access.getEmail(), subject, html));
        } catch (Exception e) {
            log.warn(
                "Failed to send client portal invite to {}: {}. Share this portal URL manually: {}",
                access.getEmail(),
                e.getMessage(),
                portalUrl
            );
        }
    }
}
