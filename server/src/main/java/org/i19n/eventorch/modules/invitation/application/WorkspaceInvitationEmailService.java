package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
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

    void sendInviteEmail(WorkspaceInvitation invitation, UUID eventId, UUID invitedByUserId) {
        try {
            Event event = eventRepository.findById(eventId).orElse(null);
            String eventName = event != null ? event.getName() : "an event";

            String inviterName = "Your team";
            if (invitedByUserId != null) {
                inviterName = userRepository.findById(invitedByUserId)
                    .map(u -> u.getFirstName() + " " + u.getLastName())
                    .orElse(inviterName);
            }

            String acceptUrl = appUrl + "/invite/" + invitation.getToken();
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
            log.warn("Failed to send workspace invitation email to {}: {}", invitation.getEmail(), e.getMessage());
        }
    }

    private String buildHtml(
        WorkspaceInvitation inv,
        String eventName,
        String inviterName,
        String roleName,
        String acceptUrl
    ) {
        String name = inv.getDisplayName() != null ? inv.getDisplayName() : inv.getEmail();
        return """
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px">
              <h2 style="margin:0 0 8px">You've been invited to collaborate</h2>
              <p style="color:#666;margin:0 0 24px">
                %s invited you to join the planning workspace for <strong>%s</strong> as <strong>%s</strong>.
              </p>
              <a href="%s"
                 style="display:inline-block;background:#0f0f0f;color:#fff;text-decoration:none;
                        padding:12px 24px;border-radius:8px;font-weight:500">
                Accept invitation
              </a>
              <p style="color:#999;font-size:13px;margin-top:24px">
                This invitation expires in 7 days. If you didn't expect this, you can ignore it.
              </p>
            </div>
            """.formatted(inviterName, eventName, roleName, acceptUrl);
    }
}
