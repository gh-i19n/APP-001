package org.i19n.eventorch.modules.event.intake.application.review;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.review.ReviewEmailDeliveryException;
import org.i19n.eventorch.shared.email.EmailDeliveryException;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefUnderstandingReviewEmailService {

    private final EmailDeliveryPort emailDeliveryPort;

    public void validateConfiguration() {
        try {
            emailDeliveryPort.validateConfiguration();
        } catch (EmailDeliveryException exception) {
            throw new ReviewEmailDeliveryException(exception.getMessage(), exception);
        }
    }

    public void sendReviewEmail(
        String clientEmail,
        String clientName,
        String plannerName,
        String eventName,
        String portalUrl
                               ) {
        validateConfiguration();
        try {
            String subject = "Confirm our understanding of your brief - " + eventName;
            emailDeliveryPort.sendHtml(
                new EmailMessage(clientEmail, subject, buildHtml(clientName, plannerName, eventName, portalUrl))
                                      );
            log.info("Brief understanding review email sent to {} for event '{}'",
                clientEmail, eventName);
        } catch (EmailDeliveryException exception) {
            throw new ReviewEmailDeliveryException(
                "The review email could not be delivered. Please verify RESEND_API_KEY and EMAIL_FROM.",
                exception
            );
        } catch (Exception exception) {
            log.error("Failed to send brief understanding review email to {}: {}",
                clientEmail, exception.getMessage(), exception);
            throw new ReviewEmailDeliveryException(
                "The review email could not be delivered. Please try again.",
                exception
            );
        }
    }

    private String buildHtml(
        String clientName,
        String plannerName,
        String eventName,
        String reviewUrl
                            ) {
        String safePlannerName =
            plannerName == null || plannerName.isBlank() ? "Your planner" : plannerName;
        return EventorchEmailTemplateRenderer.render(
            "Understanding of the Brief",
            clientName,
            EventorchEmailTemplateRenderer.paragraphHtml(
                EventorchEmailTemplateRenderer.esc(safePlannerName)
                    + " has documented Eventorch's understanding of the brief for "
                    + EventorchEmailTemplateRenderer.strong(eventName) + "."
                                                        ) + EventorchEmailTemplateRenderer.paragraph(
                "Please review the full document, confirm that it reflects your intent, or explain what needs to " +
                    "change."
                                                                                                    ),
            "Open client portal",
            reviewUrl,
            "This secure link expires in 30 days. Review and respond from the client portal."
                                                    );
    }
}
