package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.identity.domain.model.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    Optional<RefreshToken> findByTokenHashAndRevokedFalse(String tokenHash);

    long deleteByExpiresAtBefore(Instant expiresAt);
}
