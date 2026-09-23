package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.identity.application.NotificationPreferenceService;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.HashSet;
import java.util.UUID;

/** Delivers the targeted handoffs in the package planning workflow. */
@Service
@RequiredArgsConstructor
@Slf4j
public class PackageWorkflowNotificationService {

    private static final String ENTITY_TYPE = "DELIVERY_PACKAGE";

    private final EventCollaborationService collaborationService;
    private final EmailDeliveryPort emailDeliveryPort;
    private final NotificationPreferenceService notificationPreferences;

    @Value("${eventorch.app-url:http://localhost:3003}")
    private String appUrl;

    /** Tells the newly accountable Package Lead where to start their setup. */
    public void notifyLeadAssigned(
        Event event,
        DeliveryPackage deliveryPackage,
        EventTeamMember packageLead,
        UUID actorId
    ) {
        if (packageLead == null || packageLead.getUserId() == null
            || packageLead.getUserId().equals(actorId)) {
            return;
        }
        collaborationService.notifyUser(
            event,
            packageLead.getUserId(),
            actorId,
            "PACKAGE_LEAD_ASSIGNED",
            "You are the Package Lead",
            deliveryPackage.getName() + " · Complete the package setup and submit it for review.",
            ENTITY_TYPE,
            deliveryPackage.getId()
        );
        sendAssignmentEmail(event, deliveryPackage, packageLead);
    }

    /** Routes a completed package plan to the Lead Planner for review. */
    public void notifySubmitted(
        Event event,
        DeliveryPackage deliveryPackage,
        String packageLeadName,
        UUID actorId
    ) {
        UUID reviewerId = event.getLeadPlannerId() != null
            ? event.getLeadPlannerId()
            : event.getCreatedBy();
        collaborationService.notifyUser(
            event,
            reviewerId,
            actorId,
            "PACKAGE_READY_FOR_REVIEW",
            "Package ready for your review",
            packageLeadName + " submitted " + deliveryPackage.getName() + ".",
            ENTITY_TYPE,
            deliveryPackage.getId()
        );
    }

    /** Sends requested changes directly back to the accountable Package Lead. */
    public void notifyReturned(
        Event event,
        DeliveryPackage deliveryPackage,
        EventTeamMember packageLead,
        String changeRequest,
        UUID actorId
    ) {
        if (packageLead == null) return;
        collaborationService.notifyUser(
            event,
            packageLead.getUserId(),
            actorId,
            "PACKAGE_CHANGES_REQUESTED",
            "Changes requested for your package",
            deliveryPackage.getName() + " · " + changeRequest,
            ENTITY_TYPE,
            deliveryPackage.getId()
        );
    }

    /** Notifies only the people working on the confirmed package. */
    public void notifyConfirmed(
        Event event,
        DeliveryPackage deliveryPackage,
        Collection<EventTeamMember> packageMembers,
        UUID actorId
    ) {
        var notifiedUsers = new HashSet<UUID>();
        for (EventTeamMember member : packageMembers) {
            if (member == null || member.getUserId() == null
                || !notifiedUsers.add(member.getUserId())) {
                continue;
            }
            collaborationService.notifyUser(
                event,
                member.getUserId(),
                actorId,
                "PACKAGE_PLAN_CONFIRMED",
                "Package plan confirmed",
                deliveryPackage.getName() + " is now part of the event plan.",
                ENTITY_TYPE,
                deliveryPackage.getId()
            );
        }
    }

    private void sendAssignmentEmail(
        Event event,
        DeliveryPackage deliveryPackage,
        EventTeamMember packageLead
    ) {
        if (packageLead.getEmail() == null || packageLead.getEmail().isBlank()
            || !emailDeliveryPort.available()
            || !notificationPreferences.getOrCreate(packageLead.getUserId())
                .isNotifyOnAssignment()) {
            return;
        }
        try {
            String eventIdentifier = event.getSlug() != null
                ? event.getSlug()
                : event.getId().toString();
            String packageUrl = appUrl + "/events/" + eventIdentifier
                + "/coordination/packages/" + deliveryPackage.getId();
            String eventName = event.getName() == null ? "your event" : event.getName();
            String recipientName = packageLead.getName() == null
                ? packageLead.getEmail()
                : packageLead.getName();
            String html = EventorchEmailTemplateRenderer.render(
                "Package Lead assignment",
                recipientName,
                EventorchEmailTemplateRenderer.paragraphHtml(
                    "You are accountable for preparing "
                        + EventorchEmailTemplateRenderer.strong(deliveryPackage.getName())
                        + " for " + EventorchEmailTemplateRenderer.strong(eventName)
                        + ". Complete the setup, coordinate the package team, and submit it to the Lead Planner for review."
                ),
                "Open package setup",
                packageUrl,
                "You are receiving this because you were assigned as the Package Lead."
            );
            emailDeliveryPort.sendHtml(new EmailMessage(
                packageLead.getEmail(),
                "You are the Package Lead for \"" + deliveryPackage.getName() + "\"",
                html
            ));
        } catch (Exception exception) {
            log.warn(
                "Failed to send package assignment email to {}: {}",
                packageLead.getEmail(),
                exception.getMessage()
            );
        }
    }
}
