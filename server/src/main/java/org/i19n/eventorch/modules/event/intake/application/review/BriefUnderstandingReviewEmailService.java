package org.i19n.eventorch.modules.event.intake.application.review;

import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.review.ReviewEmailDeliveryException;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefUnderstandingReviewEmailService {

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
        String portalUrl
    ) {
        validateConfiguration();
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress, "Eventorch");
            helper.setTo(clientEmail);
            helper.setSubject("Confirm our understanding of your brief - " + eventName);
            helper.setText(buildHtml(clientName, plannerName, eventName, portalUrl), true);
            mailSender.send(message);
            log.info("Brief understanding review email sent to {} for event '{}'",
                clientEmail, eventName);
        } catch (MailAuthenticationException exception) {
            throw new ReviewEmailDeliveryException(
                "Email provider rejected the configured credentials. Verify MAIL_USERNAME and MAIL_PASSWORD.",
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
                "Please review the full document, confirm that it reflects your intent, or explain what needs to change."
            ),
            "Open client portal",
            reviewUrl,
            "This secure link expires in 30 days. Review and respond from the client portal."
        );
    }
}
