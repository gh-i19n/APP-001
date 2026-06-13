package org.i19n.eventorch.modules.event.intake.application.review;

import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.review.ReviewEmailDeliveryException;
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
        String token
    ) {
        validateConfiguration();
        String reviewUrl = appUrl + "/review/brief-understanding/" + token;
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress, "Eventorch");
            helper.setTo(clientEmail);
            helper.setSubject("Confirm our understanding of your brief - " + eventName);
            helper.setText(buildHtml(clientName, plannerName, eventName, reviewUrl), true);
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
        return "<!doctype html><html><body style=\"margin:0;background:#f3f4f6;"
            + "font-family:Arial,sans-serif;color:#111827\"><table width=\"100%\"><tr><td "
            + "align=\"center\" style=\"padding:48px 20px\"><table width=\"600\" style=\""
            + "max-width:600px;width:100%;background:#fff;border-radius:14px\"><tr><td "
            + "style=\"padding:40px\"><div style=\"font-size:11px;font-weight:700;"
            + "letter-spacing:.16em;text-transform:uppercase;color:#6b7280\">eventorch</div>"
            + "<h1 style=\"font-family:Georgia,serif;font-size:28px;margin:22px 0 12px\">"
            + "Understanding of the Brief</h1><p style=\"font-size:14px;line-height:1.7;"
            + "color:#4b5563\">Hi " + esc(clientName) + ",</p><p style=\"font-size:14px;"
            + "line-height:1.7;color:#4b5563\">" + esc(plannerName)
            + " has documented Eventorch's understanding of the brief for <strong>"
            + esc(eventName) + "</strong>. Please review the full document, confirm that it "
            + "reflects your intent, or explain what needs to change.</p><p style=\""
            + "text-align:center;margin:32px 0\"><a href=\"" + reviewUrl + "\" style=\""
            + "display:inline-block;background:#111;color:#fff;text-decoration:none;"
            + "padding:14px 28px;border-radius:8px;font-weight:600\">Review understanding"
            + "</a></p><p style=\"font-size:12px;color:#9ca3af\">This secure link expires "
            + "in 30 days. Creative development begins only after the selected client "
            + "reviewers confirm the understanding.</p></td></tr></table></td></tr></table>"
            + "</body></html>";
    }

    private String esc(String value) {
        if (value == null || value.isBlank()) return "";
        return value.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;");
    }
}
