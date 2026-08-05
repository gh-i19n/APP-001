package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberEmailPort;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class WorkspaceInvitationEmailService implements EventTeamMemberEmailPort {

    private final EmailDeliveryPort emailDeliveryPort;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;

    @Value("${eventorch.app-url:http://localhost:3003}")
    private String appUrl;

    void sendInviteEmail(WorkspaceInvitation invitation, UUID eventId, UUID invitedByUserId) {
        String acceptUrl = appUrl + "/invite/" + invitation.getToken();
        if (!emailDeliveryPort.available()) {
            log.warn(
                "Workspace invitation email delivery is not configured. Share this invite URL manually with {}: {}",
                invitation.getEmail(),
                acceptUrl
            );
            return;
        }
        try {
            Event event = eventRepository.findById(eventId).orElse(null);
            String eventName = event != null ? event.getName() : "an event";

            String inviterName = "Your team";
            if (invitedByUserId != null) {
                inviterName = userRepository.findById(invitedByUserId)
                    .map(u -> u.getFirstName() + " " + u.getLastName())
                    .orElse(inviterName);
            }
            String roleName = humanRole(invitation.getEventRole());

            String subject = inviterName + " invited you to collaborate on \"" + eventName + "\"";
            String html = buildHtml(invitation, eventName, inviterName, roleName, acceptUrl);

            emailDeliveryPort.sendHtml(new EmailMessage(invitation.getEmail(), subject, html));
        } catch (Exception e) {
            log.warn(
                "Failed to send workspace invitation email to {}: {}. Share this invite URL manually: {}",
                invitation.getEmail(),
                e.getMessage(),
                acceptUrl
            );
        }
    }

    /**
     * Notifies an EXISTING account that they were added straight onto an
     * event's team (the direct-add path — no registration needed). Distinct
     * from {@link #sendInviteEmail}: this links to the event, not a sign-up.
     */
    @Override
    public void sendAddedToEventEmail(String email, Event event, String eventRole, UUID invitedByUserId) {
        if (event == null) {
            return;
        }
        String eventName = event.getName() != null ? event.getName() : "an event";
        if (!emailDeliveryPort.available()) {
            log.warn(
                "Email delivery is not configured. {} was added to \"{}\" — no notification email sent.",
                email, eventName);
            return;
        }
        try {
            var recipient = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException(
                    "No Eventorch account found for added event member " + email));
            String eventIdentifier = event.getSlug() != null
                ? event.getSlug()
                : event.getId().toString();
            String eventUrl = appUrl + "/open-event?event=" + encode(eventIdentifier)
                + "&organizationId=" + encode(event.getOrganizationId().toString())
                + "&recipientId=" + encode(recipient.getId().toString());
            String inviterName = "Your team";
            if (invitedByUserId != null) {
                inviterName = userRepository.findById(invitedByUserId)
                    .map(u -> u.getFirstName() + " " + u.getLastName())
                    .orElse(inviterName);
            }
            String roleName = humanRole(eventRole);
            String subject = "You've been added to \"" + eventName + "\"";
            String html = EventorchEmailTemplateRenderer.render(
                "Added to an event",
                email,
                EventorchEmailTemplateRenderer.paragraphHtml(
                    EventorchEmailTemplateRenderer.esc(inviterName)
                        + " added you to the planning workspace for "
                        + EventorchEmailTemplateRenderer.strong(eventName)
                        + " as " + EventorchEmailTemplateRenderer.strong(roleName)
                        + ". Switch to this organization in Eventorch to open it."
                ),
                "Open the event",
                eventUrl,
                "You are receiving this because you already have an Eventorch account."
            );
            emailDeliveryPort.sendHtml(new EmailMessage(email, subject, html));
        } catch (Exception e) {
            log.warn("Failed to send added-to-event email to {}: {}", email, e.getMessage());
        }
    }

    @Override
    public void sendRemovedFromEventEmail(String email, Event event, UUID removedByUserId) {
        if (event == null || email == null || email.isBlank()) {
            return;
        }
        String eventName = event.getName() != null ? event.getName() : "an event";
        if (!emailDeliveryPort.available()) {
            log.warn(
                "Email delivery is not configured. {} was removed from \"{}\" — no notification email sent.",
                email, eventName);
            return;
        }
        try {
            String removerName = "Your team";
            if (removedByUserId != null) {
                removerName = userRepository.findById(removedByUserId)
                    .map(u -> u.getFirstName() + " " + u.getLastName())
                    .orElse(removerName);
            }
            String subject = "You were removed from \"" + eventName + "\"";
            String html = EventorchEmailTemplateRenderer.render(
                "Removed from an event",
                email,
                EventorchEmailTemplateRenderer.paragraphHtml(
                    EventorchEmailTemplateRenderer.esc(removerName)
                        + " removed you from the planning workspace for "
                        + EventorchEmailTemplateRenderer.strong(eventName) + "."
                ),
                null,
                null,
                "You are receiving this because your Eventorch event access changed."
            );
            emailDeliveryPort.sendHtml(new EmailMessage(email, subject, html));
        } catch (Exception e) {
            log.warn("Failed to send removal email to {}: {}", email, e.getMessage());
        }
    }

    /**
     * Invite-facing role names, matching the frontend's invite tiers:
     * DELIVERY_LEAD is presented as "Editor" throughout the invite journey.
     */
    private static String humanRole(String eventRole) {
        if (eventRole == null || eventRole.isBlank()) {
            return "Collaborator";
        }
        return switch (eventRole) {
            case "LEAD_PLANNER" -> "Lead planner";
            case "DELIVERY_LEAD", "WORKSTREAM_LEAD" -> "Editor";
            case "SERVICE_OWNER" -> "Service owner";
            case "COLLABORATOR" -> "Collaborator";
            default -> {
                String roleName = eventRole.replace("_", " ").toLowerCase();
                yield Character.toUpperCase(roleName.charAt(0)) + roleName.substring(1);
            }
        };
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private String buildHtml(
        WorkspaceInvitation inv,
        String eventName,
        String inviterName,
        String roleName,
        String acceptUrl
    ) {
        String name = inv.getDisplayName() != null ? inv.getDisplayName() : inv.getEmail();
        return EventorchEmailTemplateRenderer.render(
            "Planning Workspace Invitation",
            name,
            EventorchEmailTemplateRenderer.paragraphHtml(
                EventorchEmailTemplateRenderer.esc(inviterName)
                    + " invited you to join the planning workspace for "
                    + EventorchEmailTemplateRenderer.strong(eventName)
                    + " as " + EventorchEmailTemplateRenderer.strong(roleName) + "."
            ),
            "Accept invitation",
            acceptUrl,
            "This invitation expires in 7 days. If you did not expect it, you can ignore this email."
        );
    }
}
