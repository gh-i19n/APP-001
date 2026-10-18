package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.port.EventClientContactPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.invitation.application.port.ExternalPortalAccessPort;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAudience;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ExternalPortalAccessService {

    private final ApplicationTime applicationTime;

    private final ExternalPortalAccessPort accessPort;
    private final EventCollaborationPort eventPort;
    private final EventClientContactPort clientContactPort;
    private final ProviderCatalogPort providerPort;
    private final ClientPortalAccessEmailService clientPortalAccessEmailService;
    private final TenantContext tenantContext;

    @Transactional
    public ExternalPortalAccess grantClientPortalAccess(
        UUID eventId,
        UUID clientContactId,
        UUID invitedByUserId
    ) {
        return grantClientPortalAccess(eventId, clientContactId, invitedByUserId, true);
    }

    @Transactional
    public ExternalPortalAccess grantClientPortalAccess(String eventIdOrSlug, UUID clientContactId) {
        Event event = eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventIdOrSlug));
        return grantClientPortalAccess(event.getId(), clientContactId, tenantContext.getUserId(), true);
    }

    @Transactional
    public ExternalPortalAccess ensureClientPortalAccess(
        UUID eventId,
        UUID clientContactId
    ) {
        return grantClientPortalAccess(eventId, clientContactId, null, false);
    }

    @Transactional
    public ExternalPortalAccess grantClientPortalAccess(
        UUID eventId,
        UUID clientContactId,
        UUID invitedByUserId,
        boolean sendInviteEmail
    ) {
        Event event = eventPort.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        EventClientContact contact = clientContactPort.findByIdAndEventId(clientContactId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Client contact not found: " + clientContactId));
        Instant now = applicationTime.now();
        ExternalPortalAccess access = accessPort
            .findByEventIdAndAudienceAndClientContactId(eventId, PortalAudience.CLIENT, clientContactId)
            .orElseGet(() -> newClientAccess(event, contact, now));
        if (access.getId() != null) {
            access.setDisplayName(contact.getName());
            access.setEmail(contact.getEmail());
            if (access.isRevoked()) {
                access.reissue(generateToken(), now);
            }
        }
        ExternalPortalAccess saved = accessPort.savePortalAccess(access);
        if (sendInviteEmail) {
            clientPortalAccessEmailService.sendInviteEmail(saved, invitedByUserId);
        }
        return saved;
    }

    @Transactional
    public ExternalPortalAccess grantVendorPortalAccess(UUID eventId, UUID providerId) {
        Event event = eventPort.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        Provider provider = providerPort.findByIdAndOrganizationId(providerId, event.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Provider not found: " + providerId));
        Instant now = applicationTime.now();
        ExternalPortalAccess access = accessPort
            .findByEventIdAndAudienceAndProviderId(eventId, PortalAudience.VENDOR, providerId)
            .orElseGet(() -> newVendorAccess(event, provider, now));
        if (access.getId() != null) {
            access.setDisplayName(provider.getName());
            access.setEmail(provider.getContactEmail());
            if (access.isRevoked()) {
                access.reissue(generateToken(), now);
            }
        }
        return accessPort.savePortalAccess(access);
    }

    @Transactional(readOnly = true)
    public List<ExternalPortalAccess> listClientPortalAccess(UUID eventId) {
        return accessPort.findByEventIdAndAudienceOrderByCreatedAtAsc(eventId, PortalAudience.CLIENT);
    }

    @Transactional(readOnly = true)
    public List<ExternalPortalAccess> listClientPortalAccess(String eventIdOrSlug) {
        Event event = eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventIdOrSlug));
        return listClientPortalAccess(event.getId());
    }

    @Transactional
    public ExternalPortalAccess revokeClientPortalAccess(UUID eventId, UUID accessId) {
        ExternalPortalAccess access = accessPort.findPortalAccessById(accessId)
            .orElseThrow(() -> new IllegalArgumentException("Portal access not found: " + accessId));
        if (!eventId.equals(access.getEventId()) || access.getAudience() != PortalAudience.CLIENT) {
            throw new IllegalArgumentException("Portal access does not belong to this event");
        }
        access.revoke(applicationTime.now());
        return accessPort.savePortalAccess(access);
    }

    @Transactional
    public ExternalPortalAccess revokeClientPortalAccess(String eventIdOrSlug, UUID accessId) {
        Event event = eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventIdOrSlug));
        return revokeClientPortalAccess(event.getId(), accessId);
    }

    @Transactional
    public ExternalPortalAccess activate(String token, PortalAudience audience) {
        ExternalPortalAccess access = loadByToken(token, audience);
        access.activate(applicationTime.now());
        return accessPort.savePortalAccess(access);
    }

    @Transactional
    public ExternalPortalAccess touch(String token, PortalAudience audience) {
        ExternalPortalAccess access = loadByToken(token, audience);
        access.touch(applicationTime.now());
        return accessPort.savePortalAccess(access);
    }

    @Transactional(readOnly = true)
    public ExternalPortalAccess loadByToken(String token, PortalAudience audience) {
        ExternalPortalAccess access = accessPort.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Portal access not found"));
        if (access.getAudience() != audience) {
            throw new IllegalArgumentException("Portal access does not match the requested audience");
        }
        if (access.isRevoked()) {
            throw new IllegalStateException("Portal access has been revoked");
        }
        return access;
    }

    private ExternalPortalAccess newClientAccess(Event event, EventClientContact contact, Instant now) {
        ExternalPortalAccess access = new ExternalPortalAccess();
        access.setOrganizationId(event.getOrganizationId());
        access.setEventId(event.getId());
        access.setAudience(PortalAudience.CLIENT);
        access.setClientContactId(contact.getId());
        access.setDisplayName(contact.getName());
        access.setEmail(contact.getEmail());
        access.setToken(generateToken());
        access.setInvitedAt(now);
        return access;
    }

    private ExternalPortalAccess newVendorAccess(Event event, Provider provider, Instant now) {
        ExternalPortalAccess access = new ExternalPortalAccess();
        access.setOrganizationId(event.getOrganizationId());
        access.setEventId(event.getId());
        access.setAudience(PortalAudience.VENDOR);
        access.setProviderId(provider.getId());
        access.setDisplayName(provider.getName());
        access.setEmail(provider.getContactEmail());
        access.setToken(generateToken());
        access.setInvitedAt(now);
        return access;
    }

    private String generateToken() {
        return UUID.randomUUID().toString().replace("-", "")
            + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    }
}
