package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.exception.InvalidPasswordResetTokenException;
import org.i19n.eventorch.modules.identity.domain.model.PasswordResetToken;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.PasswordResetTokenRepository;
import org.i19n.eventorch.modules.identity.infrastructure.RefreshTokenRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Application service for the self-service "forgot password" use case
 * (spec: docs/changes/draft-password-reset/spec.md).
 *
 * <p>It has two steps, one per public endpoint:
 * <ol>
 *   <li>{@link #requestReset} — mint a single-use link and email it.</li>
 *   <li>{@link #confirmReset} — exchange that link for a new password.</li>
 * </ol>
 *
 * <p>Each method is one transaction boundary. Security rules live here, not
 * in the controller: the request step never reveals whether an email is
 * registered, the raw token is never stored (only its hash), and a
 * successful reset signs the user out of every existing session.
 *
 * <p>Like the other identity services, it talks to the module's own
 * repositories directly rather than through ports (see the spec's concerns).
 */
@Service
@RequiredArgsConstructor
public class PasswordResetService {

    /** A user who asked for a link less than this long ago gets no new one (stops email flooding). */
    private static final Duration REQUEST_COOLDOWN = Duration.ofSeconds(60);
    /** 32 random bytes = 256 bits of entropy, far beyond guessable. */
    private static final int TOKEN_BYTES = 32;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final ApplicationEventPublisher eventPublisher;

    /** How long an emailed link stays valid; ISO-8601 duration, default 30 minutes. */
    @Value("${eventorch.password-reset.ttl:PT30M}")
    private Duration tokenTtl;

    /**
     * Step 1: issue a reset link for {@code email} if (and only if) an account
     * exists. Returns nothing either way — the controller answers every caller
     * identically so the endpoint cannot be used to discover who has an
     * account. The email itself goes out after commit on a background thread
     * (see {@link PasswordResetEmailListener}), so response time doesn't
     * differ between known and unknown emails either.
     */
    @Transactional
    public void requestReset(String email) {
        String normalizedEmail = email.toLowerCase().trim();
        // Row-lock the user for this transaction so parallel requests for the
        // same account run one after another — otherwise they could all pass
        // the cooldown check together and each mint a live link.
        userRepository.findByEmailForUpdate(normalizedEmail).ifPresent(this::issueLink);
    }

    /**
     * Step 2: redeem a link. Verifies the token is known, unexpired and
     * unused, sets the new password, burns every outstanding link for the
     * user, and revokes all their refresh tokens so other sessions end.
     *
     * @throws InvalidPasswordResetTokenException for any bad token (one message for all cases)
     */
    @Transactional
    public void confirmReset(String rawToken, String newPassword) {
        Instant now = Instant.now();
        PasswordResetToken token = passwordResetTokenRepository.findByTokenHash(hash(rawToken))
            .filter(candidate -> candidate.isRedeemable(now))
            .orElseThrow(InvalidPasswordResetTokenException::new);

        // Claim the link atomically before touching the password. A concurrent
        // request holding the same token loses here (0 rows) and is rejected,
        // so only one new password can ever be set from one link.
        if (passwordResetTokenRepository.redeem(token.getId(), now) != 1) {
            throw new InvalidPasswordResetTokenException();
        }

        User user = userRepository.findById(token.getUserId())
            .orElseThrow(InvalidPasswordResetTokenException::new);

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        passwordResetTokenRepository.markAllUnusedAsUsed(user.getId(), now);
        refreshTokenRepository.revokeAllForUser(user.getId());
    }

    /**
     * Creates and stores a fresh link for a known user, unless they were sent
     * one within the cooldown. Earlier live links are burned first so only
     * the newest email works.
     */
    private void issueLink(User user) {
        Instant now = Instant.now();
        boolean recentlyIssued = passwordResetTokenRepository
            .findFirstByUserIdOrderByCreatedAtDesc(user.getId())
            .map(latest -> latest.getCreatedAt().isAfter(now.minus(REQUEST_COOLDOWN)))
            .orElse(false);
        if (recentlyIssued) {
            return;
        }

        passwordResetTokenRepository.markAllUnusedAsUsed(user.getId(), now);

        String rawToken = generateRawToken();
        PasswordResetToken token = new PasswordResetToken();
        token.setUserId(user.getId());
        token.setTokenHash(hash(rawToken));
        token.setExpiresAt(now.plus(tokenTtl));
        passwordResetTokenRepository.save(token);

        eventPublisher.publishEvent(new PasswordResetRequestedEvent(
            user.getId(), user.getEmail(), user.getFirstName(), rawToken, tokenTtl));
    }

    /** Random, URL-safe token for the emailed link (base64url, no padding). */
    private static String generateRawToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Hex SHA-256 — what we store and look up instead of the raw token. */
    private static String hash(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(rawToken.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 digest is unavailable", exception);
        }
    }
}
