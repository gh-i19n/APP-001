package org.i19n.eventorch.modules.event.planning.application.planning;

import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueNotificationService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.from:noreply@eventorch.io}")
    private String fromAddress;

    public void notifyAssigned(PlanningIssue issue, User assignee, Event event) {
        String subject = "You've been assigned: " + truncate(issue.getQuestion(), 60);
        String dueLine = issue.getDueDate() != null
            ? "Due by <strong>" + issue.getDueDate().format(DateTimeFormatter.ofPattern("d MMM yyyy")) + "</strong>."
            : "No due date set yet.";
        String body = buildBody(
            assignee.getFirstName(),
            "You've been assigned an open planning item",
            event.getName(),
            issue.getQuestion(),
            dueLine,
            "#0A0A0A"
        );
        send(assignee.getEmail(), subject, body);
    }

    public void notifyEscalated(PlanningIssue issue, User assignee, Event event) {
        String subject = "Item escalated to client: " + truncate(issue.getQuestion(), 55);
        String body = buildBody(
            assignee.getFirstName(),
            "An open item assigned to you has been escalated to the client",
            event.getName(),
            issue.getQuestion(),
            "The client has been contacted and will receive a link to respond. You'll be notified when they reply.",
            "#854D0E"
        );
        send(assignee.getEmail(), subject, body);
    }

    public void notifyApproachingDeadline(PlanningIssue issue, User assignee, Event event, int daysLeft) {
        String dayWord = daysLeft == 1 ? "day" : "days";
        String subject = "Due in " + daysLeft + " " + dayWord + ": " + truncate(issue.getQuestion(), 50);
        String body = buildBody(
            assignee.getFirstName(),
            "An open item you own is due soon",
            event.getName(),
            issue.getQuestion(),
            "This item is due in <strong>" + daysLeft + " " + dayWord + "</strong> on "
                + issue.getDueDate().format(DateTimeFormatter.ofPattern("EEEE, d MMM yyyy")) + ".",
            "#1D4ED8"
        );
        send(assignee.getEmail(), subject, body);
    }

    public void notifyOverdue(List<PlanningIssue> issues, User assignee, Event event) {
        if (issues.isEmpty()) return;
        String subject = issues.size() == 1
            ? "Overdue: " + truncate(issues.get(0).getQuestion(), 55)
            : issues.size() + " overdue items — " + event.getName();
        String itemsHtml = buildOverdueItemList(issues);
        String body = buildOverdueBody(assignee.getFirstName(), event.getName(), itemsHtml);
        send(assignee.getEmail(), subject, body);
    }

    private void send(String to, String subject, String html) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress, "Eventorch");
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
            log.info("Notification sent to {}: {}", to, subject);
        } catch (Exception e) {
            log.warn("Failed to send notification to {}: {}", to, e.getMessage());
        }
    }

    private String buildBody(String firstName, String headline, String eventName,
                             String question, String detail, String accentColor) {
        return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"></head>"
            + "<body style=\"margin:0;padding:0;background:#F3F4F6;"
            + "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">"
            + "<tr><td align=\"center\" style=\"padding:48px 20px;\">"
            + "<table width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:600px;width:100%;\">"
            + "<tr><td style=\"background:#0A0A0A;border-radius:16px 16px 0 0;padding:36px 44px 32px;\">"
            + "<div style=\"font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#4B5563;margin-bottom:20px;\">eventorch</div>"
            + "<div style=\"font-size:10.5px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:" + accentColor(accentColor) + ";margin-bottom:10px;\">" + esc(headline) + "</div>"
            + "<div style=\"font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700;color:#F9FAFB;line-height:1.4;\">" + esc(question) + "</div>"
            + "<div style=\"font-size:11px;color:#4B5563;margin-top:12px;\">" + esc(eventName) + "</div>"
            + "</td></tr>"
            + "<tr><td style=\"background:#FFFFFF;padding:36px 44px;\">"
            + "<p style=\"margin:0 0 16px;font-size:15px;font-weight:500;color:#111827;\">Hi " + esc(firstName) + ",</p>"
            + "<p style=\"margin:0 0 24px;font-size:14px;color:#6B7280;line-height:1.7;\">" + detail + "</p>"
            + "<p style=\"margin:0;font-size:12px;color:#9CA3AF;border-top:1px solid #F3F4F6;padding-top:20px;\">Log in to the plan dashboard to view and manage your open items.</p>"
            + "</td></tr>"
            + "<tr><td style=\"background:#F9FAFB;border:1px solid #E5E7EB;border-radius:0 0 16px 16px;padding:20px 44px;\">"
            + "<span style=\"font-size:12px;color:#9CA3AF;\">Sent via <strong style=\"color:#6B7280;\">eventorch</strong> &middot; " + esc(eventName) + "</span>"
            + "</td></tr>"
            + "</table></td></tr></table></body></html>";
    }

    private String buildOverdueBody(String firstName, String eventName, String itemsHtml) {
        return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"></head>"
            + "<body style=\"margin:0;padding:0;background:#F3F4F6;"
            + "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;\">"
            + "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">"
            + "<tr><td align=\"center\" style=\"padding:48px 20px;\">"
            + "<table width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:600px;width:100%;\">"
            + "<tr><td style=\"background:#0A0A0A;border-radius:16px 16px 0 0;padding:36px 44px 32px;\">"
            + "<div style=\"font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#4B5563;margin-bottom:20px;\">eventorch</div>"
            + "<div style=\"font-size:10.5px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#DC2626;margin-bottom:10px;\">Overdue items require your attention</div>"
            + "<div style=\"font-size:11px;color:#4B5563;margin-top:8px;\">" + esc(eventName) + "</div>"
            + "</td></tr>"
            + "<tr><td style=\"background:#FFFFFF;padding:36px 44px;\">"
            + "<p style=\"margin:0 0 20px;font-size:15px;font-weight:500;color:#111827;\">Hi " + esc(firstName) + ",</p>"
            + "<p style=\"margin:0 0 20px;font-size:14px;color:#6B7280;line-height:1.7;\">The following open items assigned to you are past their due date:</p>"
            + itemsHtml
            + "<p style=\"margin:20px 0 0;font-size:12px;color:#9CA3AF;border-top:1px solid #F3F4F6;padding-top:20px;\">Please resolve or escalate these items to keep the plan on track.</p>"
            + "</td></tr>"
            + "<tr><td style=\"background:#F9FAFB;border:1px solid #E5E7EB;border-radius:0 0 16px 16px;padding:20px 44px;\">"
            + "<span style=\"font-size:12px;color:#9CA3AF;\">Sent via <strong style=\"color:#6B7280;\">eventorch</strong> &middot; " + esc(eventName) + "</span>"
            + "</td></tr>"
            + "</table></td></tr></table></body></html>";
    }

    private String buildOverdueItemList(List<PlanningIssue> issues) {
        StringBuilder sb = new StringBuilder("<ul style=\"margin:0;padding:0;list-style:none;\">");
        for (PlanningIssue issue : issues) {
            String due = issue.getDueDate() != null
                ? issue.getDueDate().format(DateTimeFormatter.ofPattern("d MMM yyyy"))
                : "no date";
            sb.append("<li style=\"border:1px solid #FEE2E2;border-left:3px solid #DC2626;border-radius:0 6px 6px 0;padding:12px 16px;margin-bottom:10px;\">");
            sb.append("<div style=\"font-size:13.5px;font-weight:500;color:#111827;margin-bottom:4px;\">").append(esc(issue.getQuestion())).append("</div>");
            sb.append("<div style=\"font-size:11px;color:#DC2626;\">Due: ").append(esc(due)).append("</div>");
            sb.append("</li>");
        }
        sb.append("</ul>");
        return sb.toString();
    }

    private String accentColor(String color) {
        return switch (color) {
            case "#854D0E" -> "#F59E0B";
            case "#1D4ED8" -> "#60A5FA";
            default        -> "#E5E7EB";
        };
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max - 1) + "…";
    }

    private String esc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}
