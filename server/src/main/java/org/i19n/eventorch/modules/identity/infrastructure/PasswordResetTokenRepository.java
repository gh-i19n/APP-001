package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.identity.domain.model.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Persistence for {@link PasswordResetToken} rows (infrastructure layer —
 * Spring Data generates the implementation from these method signatures).
 */
public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, UUID> {

    /** Looks a link up by the hash of the token the user presented. */
    Optional<PasswordResetToken> findByTokenHash(String tokenHash);

    /** The most recently issued link for a user — used to throttle repeat requests. */
    Optional<PasswordResetToken> findFirstByUserIdOrderByCreatedAtDesc(UUID userId);

    /**
     * Atomically redeems one link: the UPDATE only matches while the row is
     * still unused and unexpired, so if two requests race with the same token
     * exactly one gets 1 back and the other gets 0. This — not the earlier
     * in-memory check — is what makes a link truly single-use.
     */
    @Modifying
    @Query("""
        UPDATE PasswordResetToken t
           SET t.usedAt = :now, t.updatedAt = :now
         WHERE t.id = :id AND t.usedAt IS NULL AND t.expiresAt > :now
        """)
    int redeem(@Param("id") UUID id, @Param("now") Instant now);

    /**
     * Burns every still-live link for a user in one UPDATE. Called when a new
     * link is issued (only the newest link should work) and after a
     * successful reset (no leftover link should work).
     */
    @Modifying
    @Query("""
        UPDATE PasswordResetToken t
           SET t.usedAt = :now, t.updatedAt = :now
         WHERE t.userId = :userId AND t.usedAt IS NULL
        """)
    int markAllUnusedAsUsed(@Param("userId") UUID userId, @Param("now") Instant now);
}
