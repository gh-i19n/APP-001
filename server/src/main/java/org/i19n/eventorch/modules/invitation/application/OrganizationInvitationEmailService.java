package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.invitation.domain.OrganizationInvitation;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrganizationInvitationEmailService {

    private final EmailDeliveryPort emailDeliveryPort;

    @Value("${eventorch.app-url:http://localhost:3003}")
    private String appUrl;

    public String send(OrganizationInvitation invitation, Organization organization, String inviterName) {
        if (!emailDeliveryPort.available()) {
            return "NOT_CONFIGURED";
        }

        String inviteUrl = inviteUrl(invitation.getToken());
        try {
            String role = "ORG_ADMIN".equals(invitation.getOrgRole()) ? "organization admin" : "organization member";
            String body = EventorchEmailTemplateRenderer.paragraphHtml(
                EventorchEmailTemplateRenderer.esc(inviterName)
                    + " invited you to join "
                    + EventorchEmailTemplateRenderer.strong(organization.getName())
                    + " as an " + EventorchEmailTemplateRenderer.esc(role) + "."
            );
            String html = EventorchEmailTemplateRenderer.render(
                "Join " + organization.getName(), invitation.getEmail(), body,
                "Accept invitation", inviteUrl,
                "This organization invitation expires in seven days."
            );
            emailDeliveryPort.sendHtml(new EmailMessage(
                invitation.getEmail(), inviterName + " invited you to " + organization.getName(), html));
            return "SENT";
        } catch (Exception exception) {
            log.warn("Failed to send organization invitation. Invitation id: {}", invitation.getId());
            return "FAILED";
        }
    }

    public String inviteUrl(String token) {
        return appUrl + "/organization-invite/" + token;
    }

    public String sendMemberAddedNotice(String email, Organization organization, String role) {
        if (!emailDeliveryPort.available()) {
            return "NOT_CONFIGURED";
        }
        try {
            String roleName = "ORG_ADMIN".equals(role) ? "organization admin" : "organization member";
            String body = EventorchEmailTemplateRenderer.paragraphHtml(
                "You were added to " + EventorchEmailTemplateRenderer.strong(organization.getName())
                    + " as an " + EventorchEmailTemplateRenderer.esc(roleName) + "."
            );
            String html = EventorchEmailTemplateRenderer.render(
                "You joined " + organization.getName(), email, body,
                "Open Eventorch", appUrl + "/events",
                "You are receiving this because an organization administrator added your account."
            );
            emailDeliveryPort.sendHtml(new EmailMessage(
                email, "You were added to " + organization.getName(), html));
            return "SENT";
        } catch (Exception exception) {
            log.warn("Failed to send organization membership notice.");
            return "FAILED";
        }
    }
}
