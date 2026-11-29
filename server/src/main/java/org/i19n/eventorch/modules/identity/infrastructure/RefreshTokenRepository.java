package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.identity.domain.model.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    Optional<RefreshToken> findByTokenHashAndRevokedFalse(String tokenHash);

    long deleteByExpiresAtBefore(Instant expiresAt);

    @Modifying
    @Query("update RefreshToken token set token.revoked = true, token.version = token.version + 1 where token.userId = :userId and token.revoked = false")
    int revokeAllForUser(UUID userId);
}
