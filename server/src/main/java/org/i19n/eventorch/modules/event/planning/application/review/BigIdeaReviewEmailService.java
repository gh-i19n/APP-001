package org.i19n.eventorch.modules.event.planning.application.review;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;
@Service
@RequiredArgsConstructor
@Slf4j
public class BigIdeaReviewEmailService {

    private final JavaMailSender mailSender;

    @Value("${eventorch.app-url:http://localhost:3003}")
    private String appUrl;

    @Value("${spring.mail.from:noreply@eventorch.io}")
    private String fromAddress;

    @Value("${spring.mail.username:}")
    private String username;

    @Value("${spring.mail.password:}")
    private String password;

    public void validateConfiguration() {
        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            throw new ReviewEmailDeliveryException(
                "Email delivery is not configured. Set MAIL_USERNAME and MAIL_PASSWORD."
            );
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

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress, "Eventorch");
            helper.setTo(clientEmail);
            helper.setSubject(subject);
            helper.setText(html, true);

            mailSender.send(message);
            log.info("Big Idea review email sent to {} for event '{}'", clientEmail, eventName);
        } catch (MailAuthenticationException exception) {
            log.error("Review email authentication failed for configured mail account");
            throw new ReviewEmailDeliveryException(
                "Email provider rejected the configured credentials. Verify MAIL_USERNAME and MAIL_PASSWORD.",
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
