package org.i19n.eventorch.modules.event.planning.application.review;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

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
        String token,
        BigIdea bigIdea
    ) {
        validateConfiguration();
        try {
            String reviewUrl  = appUrl + "/review/big-idea/" + token;
            String approveUrl = reviewUrl + "?action=approve";
            String changesUrl = reviewUrl + "?action=changes";
            String expiresAt  = ZonedDateTime.now(ZoneId.of("UTC"))
                .plusDays(30)
                .format(DateTimeFormatter.ofPattern("MMMM d, yyyy"));

            String subject = "Blueprint ready for your review — " + eventName;
            String html    = buildEmailHtml(clientName, plannerName, eventName, bigIdea,
                                            reviewUrl, approveUrl, changesUrl, expiresAt);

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
        String reviewUrl,
        String approveUrl,
        String changesUrl,
        String expiresAt
    ) {
        String bigIdeaText        = esc(bigIdea.bigIdea() != null ? bigIdea.bigIdea() : "Strategic Blueprint");
        String themeText          = esc(bigIdea.theme());
        String taglineText        = esc(bigIdea.tagline());
        String objectiveText      = esc(bigIdea.businessObjective());
        String clientDisplayName  = esc(clientName != null && !clientName.isBlank() ? clientName : "there");
        String plannerDisplayName = esc(plannerName != null ? plannerName : "Your event planner");
        String eventDisplayName   = esc(eventName != null ? eventName : "your event");

        String themeTagline = "";
        if (themeText != null) {
            themeTagline += "<span style=\"display:inline-block;background:#1F2937;border:1px solid #374151;"
                + "border-radius:5px;padding:4px 12px;font-size:11px;font-weight:600;"
                + "letter-spacing:0.1em;text-transform:uppercase;color:#9CA3AF;\">"
                + themeText + "</span>";
        }
        if (taglineText != null) {
            themeTagline += "<span style=\"font-size:13px;color:#6B7280;margin-left:10px;font-style:italic;\">"
                + taglineText + "</span>";
        }

        String objectiveBlock = objectiveText != null
            ? "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
              + " style=\"margin:0 0 28px;\">"
              + "<tr><td style=\"background:#F9FAFB;border:1px solid #E5E7EB;border-radius:10px;"
              + "padding:18px 20px;\">"
              + "<div style=\"font-size:10px;font-weight:700;letter-spacing:0.14em;"
              + "text-transform:uppercase;color:#9CA3AF;margin-bottom:8px;\">Business Objective</div>"
              + "<div style=\"font-size:13.5px;color:#374151;line-height:1.65;\">" + objectiveText + "</div>"
              + "</td></tr></table>"
            : "";

        return "<!DOCTYPE html>"
            + "<html lang=\"en\"><head>"
            + "<meta charset=\"utf-8\">"
            + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1.0\">"
            + "<title>Big Idea Blueprint — Review Request</title>"
            + "</head>"
            + "<body style=\"margin:0;padding:0;background:#F3F4F6;"
            + "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">"
            + "<tr><td align=\"center\" style=\"padding:48px 20px;\">"
            + "<table width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
            + " style=\"max-width:600px;width:100%;\">"

            // ── Dark header ──
            + "<tr><td style=\"background:#0A0A0A;border-radius:16px 16px 0 0;padding:40px 44px 36px;\">"
            + "<div style=\"font-size:11px;font-weight:700;letter-spacing:0.18em;"
            + "text-transform:uppercase;color:#4B5563;margin-bottom:24px;\">eventorch</div>"
            + "<div style=\"font-size:10.5px;font-weight:600;letter-spacing:0.14em;"
            + "text-transform:uppercase;color:#374151;margin-bottom:10px;\">Big Idea Blueprint</div>"
            + "<div style=\"font-family:Georgia,'Times New Roman',serif;font-size:26px;"
            + "font-weight:700;color:#F9FAFB;line-height:1.3;margin-bottom:18px;\">"
            + bigIdeaText + "</div>"
            + (themeTagline.isBlank() ? "" : "<div style=\"margin-top:4px;\">" + themeTagline + "</div>")
            + "</td></tr>"

            // ── White body ──
            + "<tr><td style=\"background:#FFFFFF;padding:40px 44px;\">"
            + "<p style=\"margin:0 0 8px;font-size:15px;font-weight:500;color:#111827;\">Hi "
            + clientDisplayName + ",</p>"
            + "<p style=\"margin:0 0 32px;font-size:14px;color:#6B7280;line-height:1.7;\">"
            + "<strong style=\"color:#374151;\">" + plannerDisplayName + "</strong>"
            + " has prepared the <strong style=\"color:#374151;\">Big Idea Blueprint</strong>"
            + " for <strong style=\"color:#374151;\">" + eventDisplayName + "</strong>"
            + " and is requesting your review and approval before the planning phase can advance."
            + "</p>"

            + objectiveBlock

            // Primary CTA
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
            + " style=\"margin-bottom:20px;\">"
            + "<tr><td align=\"center\">"
            + "<a href=\"" + reviewUrl + "\" style=\"display:inline-block;background:#0A0A0A;"
            + "color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;"
            + "padding:15px 36px;border-radius:8px;letter-spacing:0.02em;\">"
            + "Review Full Blueprint &rarr;"
            + "</a>"
            + "</td></tr></table>"

            // Quick actions
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\""
            + " style=\"margin-bottom:36px;\">"
            + "<tr><td align=\"center\""
            + " style=\"font-size:11.5px;font-weight:500;color:#9CA3AF;padding-bottom:14px;\">"
            + "or respond directly from this email"
            + "</td></tr>"
            + "<tr><td align=\"center\">"
            + "<a href=\"" + approveUrl + "\" style=\"display:inline-block;background:#F0FDF4;"
            + "color:#166534;text-decoration:none;font-size:13px;font-weight:600;"
            + "padding:11px 26px;border-radius:7px;border:1px solid #BBF7D0;margin:0 6px;\">"
            + "&#10003;&nbsp; Approve Blueprint"
            + "</a>"
            + "<a href=\"" + changesUrl + "\" style=\"display:inline-block;background:#FFF7ED;"
            + "color:#9A3412;text-decoration:none;font-size:13px;font-weight:600;"
            + "padding:11px 26px;border-radius:7px;border:1px solid #FED7AA;margin:0 6px;\">"
            + "&#10007;&nbsp; Request Changes"
            + "</a>"
            + "</td></tr></table>"

            + "<p style=\"margin:0;font-size:12px;color:#9CA3AF;border-top:1px solid #F3F4F6;"
            + "padding-top:20px;line-height:1.6;\">"
            + "This review link expires on <strong style=\"color:#6B7280;\">" + expiresAt + "</strong>. "
            + "Approving this blueprint confirms the strategic direction and allows the plan to advance."
            + "</p>"
            + "</td></tr>"

            // ── Footer ──
            + "<tr><td style=\"background:#F9FAFB;border:1px solid #E5E7EB;"
            + "border-radius:0 0 16px 16px;padding:20px 44px;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>"
            + "<td style=\"font-size:12px;color:#9CA3AF;\">"
            + "Sent via <strong style=\"color:#6B7280;\">eventorch</strong>"
            + " &nbsp;&middot;&nbsp; " + plannerDisplayName
            + " &nbsp;&middot;&nbsp; " + eventDisplayName
            + "</td>"
            + "<td align=\"right\" style=\"font-size:11px;color:#D1D5DB;\">"
            + "Do not reply to this email"
            + "</td>"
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
