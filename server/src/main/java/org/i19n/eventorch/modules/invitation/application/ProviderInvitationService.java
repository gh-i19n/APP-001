package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.invitation.application.port.ProviderInvitationPort;
import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.service.InvitationStatusStateMachine;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderInvitationSentEvent;
import org.i19n.eventorch.modules.invitation.domain.port.MessagingGateway;
import org.i19n.eventorch.modules.invitation.domain.valueobject.OutboundInvitationMessage;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ProviderInvitationService {

    private final ApplicationTime applicationTime;

    private final ProviderInvitationPort invitationPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final ExternalPortalAccessService externalPortalAccessService;
    private final MessagingGateway messagingGateway;
    private final InvitationStatusStateMachine stateMachine;
    private final TenantContext tenantContext;
    private final ApplicationEventPublisher events;

    @Value("${eventorch.invitations.ttl:PT72H}")
    private Duration invitationTtl;

    @Value("${eventorch.vendor-portal-url:http://localhost:3005}")
    private String vendorPortalUrl;

    @Transactional
    public ProviderInvitation inviteForServiceRequirement(
        UUID serviceRequirementId,
        UUID providerId,
        String providerName,
        String providerPhone,
        String serviceName,
        String eventName,
        LocalDate eventDate
    ) {
        ServiceRequirement serviceRequirement = serviceRequirementPort.findServiceRequirementById(serviceRequirementId)
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + serviceRequirementId));
        CorporateEventPlan plan = planPort.findCorporateEventPlanById(serviceRequirement.getPlanId())
            .orElseThrow(() -> new IllegalArgumentException("Plan not found for service requirement: " + serviceRequirementId));
        Event event = eventPort.findEventById(plan.getEventId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found for service requirement: " + serviceRequirementId));
        Instant now = applicationTime.now();
        ProviderInvitation invitation = new ProviderInvitation();
        invitation.setOrganizationId(tenantContext.getOrganizationId());
        invitation.setServiceRequirementId(serviceRequirementId);
        invitation.setProviderId(providerId);
        invitation.setToken(generateToken());
        invitation.setStatus(InvitationStatus.PENDING);
        invitation.setChannel(messagingGateway.channel());
        invitation.setPhoneSnapshot(providerPhone);
        invitation.setSentAt(now);
        invitation.setExpiresAt(now.plus(invitationTtl));

        ProviderInvitation saved = invitationPort.saveInvitation(invitation);
        String portalToken = externalPortalAccessService
            .grantVendorPortalAccess(event.getId(), providerId)
            .getToken();

        messagingGateway.send(new OutboundInvitationMessage(
            saved.getId(),
            saved.getToken(),
            vendorPortalUrl + "/vendor/" + portalToken,
            providerName,
            providerPhone,
            serviceName,
            eventName,
            eventDate
        ));

        events.publishEvent(new ProviderInvitationSentEvent(
            saved.getServiceRequirementId(),
            saved.getProviderId(),
            saved.getId()
        ));

        log.info("Created provider invitation id={} for serviceRequirement={} provider={} via channel={}",
            saved.getId(), serviceRequirementId, providerId, saved.getChannel());

        return saved;
    }

    @Transactional
    public void cancelPendingFor(UUID serviceId, UUID providerId) {
        invitationPort
            .findByServiceIdAndProviderIdAndStatus(serviceId, providerId, InvitationStatus.PENDING)
            .ifPresent(invitation -> {
                invitation.cancel(stateMachine);
                invitationPort.saveInvitation(invitation);
                log.info("Cancelled pending invitation id={} for service={} provider={}",
                    invitation.getId(), serviceId, providerId);
            });
    }

    private String generateToken() {
        // 32 hex chars, well under the 64-char column limit and URL-safe.
        return UUID.randomUUID().toString().replace("-", "")
             + Long.toHexString(System.nanoTime());
    }
}
