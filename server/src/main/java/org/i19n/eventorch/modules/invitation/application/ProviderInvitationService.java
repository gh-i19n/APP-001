package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.invitation.application.enums.InvitationDecision;
import org.i19n.eventorch.modules.invitation.domain.exception.InvitationAlreadyRespondedException;
import org.i19n.eventorch.modules.invitation.domain.exception.InvitationNotFoundException;
import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.service.InvitationStatusStateMachine;
import org.i19n.eventorch.modules.invitation.domain.port.MessagingGateway;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderAcceptedEvent;
import org.i19n.eventorch.modules.invitation.domain.valueobject.OutboundInvitationMessage;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderDeclinedEvent;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.invitation.infrastructure.repository.ProviderInvitationRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ProviderInvitationService {

    private final ProviderInvitationRepository invitationRepository;
    private final MessagingGateway messagingGateway;
    private final InvitationStatusStateMachine stateMachine;
    private final TenantContext tenantContext;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    @Value("${eventorch.invitations.ttl:PT72H}")
    private Duration invitationTtl;

    @Transactional
    public void invite(
        UUID serviceId,
        UUID providerId,
        String providerName,
        String providerPhone,
        String serviceName,
        String eventName,
        LocalDate eventDate
                      ) {
        Instant now = Instant.now(clock);
        ProviderInvitation invitation = new ProviderInvitation();
        invitation.setOrganizationId(tenantContext.getOrganizationId());
        invitation.setServiceId(serviceId);
        invitation.setProviderId(providerId);
        invitation.setToken(generateToken());
        invitation.setStatus(InvitationStatus.PENDING);
        invitation.setChannel(messagingGateway.channel());
        invitation.setPhoneSnapshot(providerPhone);
        invitation.setSentAt(now);
        invitation.setExpiresAt(now.plus(invitationTtl));

        ProviderInvitation saved = invitationRepository.save(invitation);

        messagingGateway.send(new OutboundInvitationMessage(
            saved.getId(),
            saved.getToken(),
            providerName,
            providerPhone,
            serviceName,
            eventName,
            eventDate
        ));

        log.info("Created provider invitation id={} for service={} provider={} via channel={}",
            saved.getId(), serviceId, providerId, saved.getChannel());
    }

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
        Instant now = Instant.now(clock);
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

        ProviderInvitation saved = invitationRepository.save(invitation);

        messagingGateway.send(new OutboundInvitationMessage(
            saved.getId(),
            saved.getToken(),
            providerName,
            providerPhone,
            serviceName,
            eventName,
            eventDate
        ));

        log.info("Created provider invitation id={} for serviceRequirement={} provider={} via channel={}",
            saved.getId(), serviceRequirementId, providerId, saved.getChannel());

        return saved;
    }

    @Transactional
    public void respond(String token, InvitationDecision decision) {
        ProviderInvitation invitation = invitationRepository.findByToken(token)
            .orElseThrow(() -> new InvitationNotFoundException(token));

        if (invitation.getStatus() != InvitationStatus.PENDING) {
            throw new InvitationAlreadyRespondedException(invitation.getStatus());
        }

        invitation.respond(decision.toStatus(), stateMachine, Instant.now(clock));
        invitationRepository.save(invitation);

        if (decision == InvitationDecision.ACCEPTED) {
            events.publishEvent(new ProviderAcceptedEvent(
                invitation.getServiceId(), invitation.getProviderId(), invitation.getId()));
        } else {
            events.publishEvent(new ProviderDeclinedEvent(
                invitation.getServiceId(), invitation.getProviderId(), invitation.getId()));
        }
    }

    @Transactional
    public void cancelPendingFor(UUID serviceId, UUID providerId) {
        invitationRepository
            .findByServiceIdAndProviderIdAndStatus(serviceId, providerId, InvitationStatus.PENDING)
            .ifPresent(invitation -> {
                invitation.cancel(stateMachine);
                invitationRepository.save(invitation);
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
