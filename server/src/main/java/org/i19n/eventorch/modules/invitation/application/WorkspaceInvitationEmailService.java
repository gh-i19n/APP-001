package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class WorkspaceInvitationEmailService {

    private final JavaMailSender mailSender;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;

    @Value("${eventorch.app-url:http://localhost:3003}")
    private String appUrl;

    @Value("${spring.mail.from:noreply@eventorch.io}")
    private String fromAddress;

    @Value("${spring.mail.host:}")
    private String host;

    @Value("${spring.mail.username:}")
    private String username;

    @Value("${spring.mail.password:}")
    private String password;

    void sendInviteEmail(WorkspaceInvitation invitation, UUID eventId, UUID invitedByUserId) {
        String acceptUrl = appUrl + "/invite/" + invitation.getToken();
        if (!isDeliveryConfigured()) {
            log.warn(
                "Workspace invitation email delivery is not configured. Share this invite URL manually with {}: {}",
                invitation.getEmail(),
                acceptUrl
            );
            return;
        }
        try {
            Event event = eventRepository.findById(eventId).orElse(null);
            String eventName = event != null ? event.getName() : "an event";

            String inviterName = "Your team";
            if (invitedByUserId != null) {
                inviterName = userRepository.findById(invitedByUserId)
                    .map(u -> u.getFirstName() + " " + u.getLastName())
                    .orElse(inviterName);
            }
            String roleName = invitation.getEventRole().replace("_", " ").toLowerCase();
            roleName = Character.toUpperCase(roleName.charAt(0)) + roleName.substring(1);

            String subject = inviterName + " invited you to collaborate on \"" + eventName + "\"";
            String html = buildHtml(invitation, eventName, inviterName, roleName, acceptUrl);

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(invitation.getEmail());
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
        } catch (Exception e) {
            log.warn(
                "Failed to send workspace invitation email to {}: {}. Share this invite URL manually: {}",
                invitation.getEmail(),
                e.getMessage(),
                acceptUrl
            );
        }
    }

    private boolean isDeliveryConfigured() {
        return host != null && !host.isBlank()
            && username != null && !username.isBlank()
            && password != null && !password.isBlank();
    }

    private String buildHtml(
        WorkspaceInvitation inv,
        String eventName,
        String inviterName,
        String roleName,
        String acceptUrl
    ) {
        String name = inv.getDisplayName() != null ? inv.getDisplayName() : inv.getEmail();
        return EventorchEmailTemplateRenderer.render(
            "Planning Workspace Invitation",
            name,
            EventorchEmailTemplateRenderer.paragraphHtml(
                EventorchEmailTemplateRenderer.esc(inviterName)
                    + " invited you to join the planning workspace for "
                    + EventorchEmailTemplateRenderer.strong(eventName)
                    + " as " + EventorchEmailTemplateRenderer.strong(roleName) + "."
            ),
            "Accept invitation",
            acceptUrl,
            "This invitation expires in 7 days. If you did not expect it, you can ignore this email."
        );
    }
}
