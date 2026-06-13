package org.i19n.eventorch.modules.event.planning.application.review;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueEscalationEmailService {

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

    public void sendPlannerResponseNotification(
        String plannerEmail,
        String plannerName,
        String clientName,
        String eventName,
        String question,
        String answerSummary
    ) {
        if (plannerEmail == null || plannerEmail.isBlank()) return;
        try {
            String subject = "Client responded — " + eventName;
            String html = buildPlannerNotificationHtml(
                plannerName, clientName, eventName, question, answerSummary
            );
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress, "Eventorch");
            helper.setTo(plannerEmail);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
            log.info("Planner response notification sent to {} for event '{}'", plannerEmail, eventName);
        } catch (Exception e) {
            log.warn("Failed to send planner response notification to {}: {}", plannerEmail, e.getMessage());
        }
    }

    private String buildPlannerNotificationHtml(
        String plannerName,
        String clientName,
        String eventName,
        String question,
        String answerSummary
    ) {
        String plannerDisplay = esc(plannerName != null ? plannerName : "Planner");
        String clientDisplay  = esc(clientName  != null ? clientName  : "The client");
        String eventDisplay   = esc(eventName   != null ? eventName   : "your event");
        String questionText   = esc(question);
        String answerText     = answerSummary != null && !answerSummary.isBlank()
            ? esc(answerSummary) : "The client has provided their response.";

        return "<!DOCTYPE html>"
            + "<html lang=\"en\"><head><meta charset=\"utf-8\"></head>"
            + "<body style=\"margin:0;padding:0;background:#F3F4F6;"
            + "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">"
            + "<tr><td align=\"center\" style=\"padding:48px 20px;\">"
            + "<table width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
            + " style=\"max-width:600px;width:100%;\">"
            + "<tr><td style=\"background:#0A0A0A;border-radius:16px 16px 0 0;padding:36px 44px 32px;\">"
            + "<div style=\"font-size:11px;font-weight:700;letter-spacing:0.18em;"
            + "text-transform:uppercase;color:#4B5563;margin-bottom:20px;\">eventorch</div>"
            + "<div style=\"font-size:10.5px;font-weight:600;letter-spacing:0.14em;"
            + "text-transform:uppercase;color:#16a34a;margin-bottom:10px;\">Client Responded</div>"
            + "<div style=\"font-family:Georgia,'Times New Roman',serif;font-size:22px;"
            + "font-weight:700;color:#F9FAFB;line-height:1.4;margin-bottom:4px;\">"
            + questionText + "</div>"
            + "<div style=\"font-size:11px;color:#4B5563;margin-top:12px;\">"
            + eventDisplay + "</div>"
            + "</td></tr>"
            + "<tr><td style=\"background:#FFFFFF;padding:40px 44px;\">"
            + "<p style=\"margin:0 0 8px;font-size:15px;font-weight:500;color:#111827;\">Hi "
            + plannerDisplay + ",</p>"
            + "<p style=\"margin:0 0 24px;font-size:14px;color:#6B7280;line-height:1.7;\">"
            + "<strong style=\"color:#374151;\">" + clientDisplay + "</strong>"
            + " has responded to your planning question for "
            + "<strong style=\"color:#374151;\">" + eventDisplay + "</strong>."
            + " The item has been resolved on the plan dashboard."
            + "</p>"
            + "<div style=\"background:#F0FDF4;border:1px solid #BBF7D0;border-left:3px solid #16a34a;"
            + "border-radius:0 8px 8px 0;padding:16px 18px;margin-bottom:28px;\">"
            + "<div style=\"font-size:10px;font-weight:700;letter-spacing:0.14em;"
            + "text-transform:uppercase;color:#15803d;margin-bottom:8px;\">Their answer</div>"
            + "<div style=\"font-size:13.5px;color:#166534;line-height:1.6;\">" + answerText + "</div>"
            + "</div>"
            + "<p style=\"margin:0;font-size:12px;color:#9CA3AF;border-top:1px solid #F3F4F6;"
            + "padding-top:20px;\">Log in to the plan dashboard to review the full plan status.</p>"
            + "</td></tr>"
            + "<tr><td style=\"background:#F9FAFB;border:1px solid #E5E7EB;"
            + "border-radius:0 0 16px 16px;padding:20px 44px;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>"
            + "<td style=\"font-size:12px;color:#9CA3AF;\">"
            + "Sent via <strong style=\"color:#6B7280;\">eventorch</strong>"
            + " &nbsp;&middot;&nbsp; " + eventDisplay
            + "</td>"
            + "<td align=\"right\" style=\"font-size:11px;color:#D1D5DB;\">Do not reply</td>"
            + "</tr></table>"
            + "</td></tr>"
            + "</table></td></tr></table></body></html>";
    }

    public void sendEscalationEmail(
        String clientEmail,
        String clientName,
        String plannerName,
        String eventName,
        String question,
        String reason,
        String token
    ) {
        validateConfiguration();
        try {
            String answerUrl = appUrl + "/review/planning-issue/" + token;
            String subject = "Your input needed — " + eventName;
            String html = buildEmailHtml(
                clientName, plannerName, eventName, question, reason, answerUrl
            );

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress, "Eventorch");
            helper.setTo(clientEmail);
            helper.setSubject(subject);
            helper.setText(html, true);

            mailSender.send(message);
            log.info("Escalation email sent to {} for event '{}'", clientEmail, eventName);
        } catch (MailAuthenticationException e) {
            log.error("Escalation email authentication failed");
            throw new ReviewEmailDeliveryException(
                "Email provider rejected the configured credentials. Verify MAIL_USERNAME and MAIL_PASSWORD.", e
            );
        } catch (Exception e) {
            log.error("Failed to send escalation email to {}: {}", clientEmail, e.getMessage(), e);
            throw new ReviewEmailDeliveryException(
                "The escalation email could not be delivered. Please try again.", e
            );
        }
    }

    private String buildEmailHtml(
        String clientName,
        String plannerName,
        String eventName,
        String question,
        String reason,
        String answerUrl
    ) {
        String clientDisplay  = esc(clientName != null && !clientName.isBlank() ? clientName : "there");
        String plannerDisplay = esc(plannerName != null ? plannerName : "Your event planner");
        String eventDisplay   = esc(eventName != null ? eventName : "your event");
        String questionText   = esc(question);
        String reasonText     = reason != null && !reason.isBlank() ? esc(reason) : null;

        String reasonBlock = reasonText != null
            ? "<div style=\"margin:0 0 28px;background:#F9FAFB;border:1px solid #E5E7EB;"
              + "border-left:3px solid #6B7280;border-radius:0 8px 8px 0;padding:14px 16px;\">"
              + "<div style=\"font-size:10px;font-weight:700;letter-spacing:0.14em;"
              + "text-transform:uppercase;color:#9CA3AF;margin-bottom:6px;\">Why we need this</div>"
              + "<div style=\"font-size:13px;color:#6B7280;line-height:1.6;\">" + reasonText + "</div>"
              + "</div>"
            : "";

        return "<!DOCTYPE html>"
            + "<html lang=\"en\"><head>"
            + "<meta charset=\"utf-8\">"
            + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1.0\">"
            + "<title>Planning Question — " + eventDisplay + "</title>"
            + "</head>"
            + "<body style=\"margin:0;padding:0;background:#F3F4F6;"
            + "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">"
            + "<tr><td align=\"center\" style=\"padding:48px 20px;\">"
            + "<table width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
            + " style=\"max-width:600px;width:100%;\">"

            // ── Dark header ──
            + "<tr><td style=\"background:#0A0A0A;border-radius:16px 16px 0 0;padding:36px 44px 32px;\">"
            + "<div style=\"font-size:11px;font-weight:700;letter-spacing:0.18em;"
            + "text-transform:uppercase;color:#4B5563;margin-bottom:20px;\">eventorch</div>"
            + "<div style=\"font-size:10.5px;font-weight:600;letter-spacing:0.14em;"
            + "text-transform:uppercase;color:#374151;margin-bottom:10px;\">Planning Question</div>"
            + "<div style=\"font-family:Georgia,'Times New Roman',serif;font-size:22px;"
            + "font-weight:700;color:#F9FAFB;line-height:1.4;margin-bottom:4px;\">"
            + questionText + "</div>"
            + "<div style=\"font-size:11px;color:#4B5563;margin-top:12px;\">"
            + eventDisplay + "</div>"
            + "</td></tr>"

            // ── White body ──
            + "<tr><td style=\"background:#FFFFFF;padding:40px 44px;\">"
            + "<p style=\"margin:0 0 8px;font-size:15px;font-weight:500;color:#111827;\">Hi "
            + clientDisplay + ",</p>"
            + "<p style=\"margin:0 0 28px;font-size:14px;color:#6B7280;line-height:1.7;\">"
            + "<strong style=\"color:#374151;\">" + plannerDisplay + "</strong>"
            + " needs your input to continue planning "
            + "<strong style=\"color:#374151;\">" + eventDisplay + "</strong>."
            + " Please take a moment to provide your answer below."
            + "</p>"

            + reasonBlock

            // Primary CTA
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
            + " style=\"margin-bottom:32px;\">"
            + "<tr><td align=\"center\">"
            + "<a href=\"" + answerUrl + "\" style=\"display:inline-block;background:#0A0A0A;"
            + "color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;"
            + "padding:15px 36px;border-radius:8px;letter-spacing:0.02em;\">"
            + "Provide Your Answer &rarr;"
            + "</a>"
            + "</td></tr></table>"

            + "<p style=\"margin:0;font-size:12px;color:#9CA3AF;border-top:1px solid #F3F4F6;"
            + "padding-top:20px;line-height:1.6;\">"
            + "This link expires in 30 days. Providing your answer will allow the planning team to proceed."
            + "</p>"
            + "</td></tr>"

            // ── Footer ──
            + "<tr><td style=\"background:#F9FAFB;border:1px solid #E5E7EB;"
            + "border-radius:0 0 16px 16px;padding:20px 44px;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>"
            + "<td style=\"font-size:12px;color:#9CA3AF;\">"
            + "Sent via <strong style=\"color:#6B7280;\">eventorch</strong>"
            + " &nbsp;&middot;&nbsp; " + plannerDisplay
            + " &nbsp;&middot;&nbsp; " + eventDisplay
            + "</td>"
            + "<td align=\"right\" style=\"font-size:11px;color:#D1D5DB;\">Do not reply</td>"
            + "</tr></table>"
            + "</td></tr>"

            + "</table>"
            + "</td></tr></table>"
            + "</body></html>";
    }

    private String esc(String s) {
        if (s == null) return null;
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
