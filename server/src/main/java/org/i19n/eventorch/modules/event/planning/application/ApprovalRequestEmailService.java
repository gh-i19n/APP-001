package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * Sends the email a client receives when a planner requests their decision
 * on an {@link Approval} — distinct from the generic client-portal-invite
 * email, which describes gaining portal access, not what's actually being
 * asked of them. Subject/body are built from the approval's own
 * title/description rather than a per-subjectType template, so this stays
 * accurate for EVENT_PLAN, SERVICE, BUDGET, PROPOSAL, PROGRAMME, and CUSTOM
 * approvals alike.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ApprovalRequestEmailService {

    private final EmailDeliveryPort emailDeliveryPort;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;

    @Value("${eventorch.client-portal-url:http://localhost:3004}")
    private String clientPortalUrl;

    public void sendApprovalRequestEmail(
        Approval approval,
        ExternalPortalAccess access,
        UUID requestedByUserId
    ) {
        if (access.getEmail() == null || access.getEmail().isBlank()) {
            return;
        }
        String portalUrl = clientPortalUrl + "/client/" + access.getToken();
        if (!emailDeliveryPort.available()) {
            log.warn(
                "Client email delivery is not configured. Share this approval link manually with {}: {}",
                access.getEmail(),
                portalUrl
            );
            return;
        }
        try {
            Event event = eventRepository.findById(approval.getEventId()).orElse(null);
            String eventName = event != null ? event.getName() : "your event";
            String requesterName = requestedByUserId == null
                ? "Your planning team"
                : userRepository.findById(requestedByUserId)
                    .map(user -> user.getFirstName() + " " + user.getLastName())
                    .orElse("Your planning team");
            String recipientName = access.getDisplayName() != null
                ? access.getDisplayName()
                : approval.getRecipientName();

            String subject = approval.getTitle() + " — " + eventName;

            String body = EventorchEmailTemplateRenderer.paragraphHtml(
                EventorchEmailTemplateRenderer.esc(requesterName)
                    + " is requesting your decision on "
                    + EventorchEmailTemplateRenderer.strong(approval.getTitle())
                    + " for " + EventorchEmailTemplateRenderer.strong(eventName) + "."
            );
            if (approval.getDescription() != null && !approval.getDescription().isBlank()) {
                body += EventorchEmailTemplateRenderer.paragraph(approval.getDescription());
            }

            String html = EventorchEmailTemplateRenderer.render(
                approval.getTitle(),
                recipientName,
                body,
                "Open client portal",
                portalUrl,
                "Review the details and respond from the client portal."
            );

            emailDeliveryPort.sendHtml(new EmailMessage(access.getEmail(), subject, html));
            log.info("Approval request email sent to {} for approval '{}'", access.getEmail(), approval.getTitle());
        } catch (Exception e) {
            log.warn(
                "Failed to send approval request email to {}: {}. Share this approval link manually: {}",
                access.getEmail(),
                e.getMessage(),
                portalUrl
            );
        }
    }
}
