package org.i19n.eventorch.modules.event.planning.application.review;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.shared.email.EmailDeliveryException;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class BigIdeaReviewEmailService {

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
        String portalUrl,
        BigIdea bigIdea
    ) {
        validateConfiguration();
        try {
            String subject = "Blueprint ready for your review — " + eventName;
            String html = buildEmailHtml(clientName, plannerName, eventName, bigIdea, portalUrl);
            emailDeliveryPort.sendHtml(new EmailMessage(clientEmail, subject, html));
            log.info("Big Idea review email sent to {} for event '{}'", clientEmail, eventName);
        } catch (EmailDeliveryException exception) {
            log.error("Review email delivery failed: {}", exception.getMessage());
            throw new ReviewEmailDeliveryException(
                "The review email could not be delivered. Please verify RESEND_API_KEY and EMAIL_FROM.",
                exception
            );
        } catch (Exception e) {
            log.error("Failed to send Big Idea review email to {}: {}", clientEmail, e.getMessage(), e);
            throw new ReviewEmailDeliveryException(
                "The review email could not be delivered. Please try again.",
                e
            );
        }
    }

    private String buildEmailHtml(
        String clientName,
        String plannerName,
        String eventName,
        BigIdea bigIdea,
        String reviewUrl
    ) {
        String blueprintName =
            bigIdea.bigIdea() == null || bigIdea.bigIdea().isBlank()
                ? "Strategic Blueprint"
                : bigIdea.bigIdea();
        String businessObjective = bigIdea.businessObjective();
        String safePlannerName =
            plannerName == null || plannerName.isBlank() ? "Your event planner" : plannerName;

        String body = EventorchEmailTemplateRenderer.paragraphHtml(
            EventorchEmailTemplateRenderer.esc(safePlannerName)
                + " has prepared the " + EventorchEmailTemplateRenderer.strong(blueprintName)
                + " blueprint for " + EventorchEmailTemplateRenderer.strong(eventName) + "."
        ) + EventorchEmailTemplateRenderer.paragraph(
            "Please review the concept, confirm that it reflects your direction, or request changes before planning advances."
        );

        if (businessObjective != null && !businessObjective.isBlank()) {
            body += EventorchEmailTemplateRenderer.paragraphHtml(
                "<strong>Business objective:</strong> "
                    + EventorchEmailTemplateRenderer.esc(businessObjective)
            );
        }

        return EventorchEmailTemplateRenderer.render(
            "Big Idea Blueprint",
            clientName,
            body,
            "Open client portal",
            reviewUrl,
            "This secure link expires in 30 days. Review and respond from the client portal."
        );
    }
}
