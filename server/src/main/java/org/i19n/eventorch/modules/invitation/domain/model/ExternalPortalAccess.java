package org.i19n.eventorch.modules.invitation.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAccessStatus;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAudience;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "external_portal_accesses", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class ExternalPortalAccess extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private PortalAudience audience;

    @Enumerated(EnumType.STRING)
    @Column(name = "access_status", nullable = false, length = 20)
    private PortalAccessStatus accessStatus = PortalAccessStatus.INVITED;

    @Column(name = "client_contact_id")
    private UUID clientContactId;

    @Column(name = "provider_id")
    private UUID providerId;

    @Column(name = "display_name", nullable = false, length = 255)
    private String displayName;

    @Column(length = 320)
    private String email;

    @Column(nullable = false, unique = true, length = 64)
    private String token;

    @Column(name = "invited_at", nullable = false)
    private Instant invitedAt;

    @Column(name = "activated_at")
    private Instant activatedAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "last_accessed_at")
    private Instant lastAccessedAt;

    public boolean isRevoked() {
        return accessStatus == PortalAccessStatus.REVOKED;
    }

    public void activate(Instant now) {
        if (accessStatus == PortalAccessStatus.REVOKED) {
            throw new IllegalStateException("Portal access has been revoked");
        }
        if (activatedAt == null) {
            activatedAt = now;
        }
        accessStatus = PortalAccessStatus.ACTIVE;
        lastAccessedAt = now;
    }

    public void touch(Instant now) {
        if (isRevoked()) {
            throw new IllegalStateException("Portal access has been revoked");
        }
        lastAccessedAt = now;
    }

    public void revoke(Instant now) {
        accessStatus = PortalAccessStatus.REVOKED;
        revokedAt = now;
    }

    public void reissue(String nextToken, Instant now) {
        token = nextToken;
        invitedAt = now;
        revokedAt = null;
        accessStatus = PortalAccessStatus.INVITED;
    }
}
