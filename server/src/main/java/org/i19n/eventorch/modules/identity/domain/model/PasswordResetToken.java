package org.i19n.eventorch.modules.identity.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

/**
 * One emailed "reset your password" link.
 *
 * <p>We never store the raw token — only its SHA-256 hash, exactly like
 * {@link RefreshToken}. The link is usable only while it is unexpired AND
 * unused; {@link #isRedeemable(Instant)} expresses that rule for a quick
 * pre-check, and the repository's atomic {@code redeem} update enforces it
 * against concurrent requests.
 */
@Entity
@Table(name = "password_reset_tokens")
@Getter
@Setter
@NoArgsConstructor
public class PasswordResetToken extends BaseEntity {

    /** The account whose password this link may change. */
    @Column(name = "user_id", nullable = false)
    private UUID userId;

    /** Hex SHA-256 of the raw token that was emailed. */
    @Column(name = "token_hash", nullable = false, unique = true)
    private String tokenHash;

    /** After this instant the link is dead even if never used. */
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    /** Stamped when the link is redeemed or superseded by a newer link; null while still live. */
    @Column(name = "used_at")
    private Instant usedAt;

    /**
     * True when this link can still be exchanged for a password change:
     * nobody has used (or superseded) it and it has not yet expired.
     */
    public boolean isRedeemable(Instant now) {
        return usedAt == null && expiresAt.isAfter(now);
    }
}
