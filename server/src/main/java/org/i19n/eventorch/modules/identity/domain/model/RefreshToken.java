package org.i19n.eventorch.modules.identity.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "refresh_tokens")
@Getter
@Setter
@NoArgsConstructor
public class RefreshToken extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    /**
     * The organization this session is pinned to — token rotation preserves
     * the active org. Nullable: rows minted before the multi-tenant refactor
     * fall back to the user's default membership on refresh.
     */
    @Column(name = "organization_id")
    private UUID organizationId;

    @Column(name = "token_hash", nullable = false)
    private String tokenHash;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(nullable = false)
    private boolean revoked = false;
}
