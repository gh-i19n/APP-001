package org.i19n.eventorch.modules.invitation.application;

import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ClientPortalAccessEmailService {

    private final JavaMailSender mailSender;
    private final EventRepository eventRepository;
    private final EventClientContactRepository clientContactRepository;
    private final UserRepository userRepository;

    @Value("${eventorch.client-portal-url:http://localhost:3004}")
    private String clientPortalUrl;

    @Value("${spring.mail.from:noreply@eventorch.io}")
    private String fromAddress;

    @Value("${spring.mail.host:}")
    private String host;

    @Value("${spring.mail.username:}")
    private String username;

    @Value("${spring.mail.password:}")
    private String password;

    void sendInviteEmail(ExternalPortalAccess access, UUID invitedByUserId) {
        if (access.getEmail() == null || access.getEmail().isBlank()) {
            return;
        }
        String portalUrl = clientPortalUrl + "/client/" + access.getToken();
        if (!isDeliveryConfigured()) {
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

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(access.getEmail());
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
        } catch (Exception e) {
            log.warn(
                "Failed to send client portal invite to {}: {}. Share this portal URL manually: {}",
                access.getEmail(),
                e.getMessage(),
                portalUrl
            );
        }
    }

    private boolean isDeliveryConfigured() {
        return host != null && !host.isBlank()
            && username != null && !username.isBlank()
            && password != null && !password.isBlank();
    }
}
