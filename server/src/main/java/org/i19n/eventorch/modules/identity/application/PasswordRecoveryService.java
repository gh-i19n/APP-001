package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.identity.domain.model.PasswordResetToken;
import org.i19n.eventorch.modules.identity.infrastructure.PasswordResetTokenRepository;
import org.i19n.eventorch.modules.identity.infrastructure.RefreshTokenRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.springframework.beans.factory.annotation.Value;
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
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Slf4j
public class PasswordRecoveryService {

    private final ApplicationTime applicationTime;
    private static final Duration TOKEN_LIFETIME = Duration.ofMinutes(30);
    private static final Duration REQUEST_COOLDOWN = Duration.ofMinutes(1);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final EmailDeliveryPort emailDeliveryPort;
    private final PasswordEncoder passwordEncoder;

    @Value("${eventorch.app-url:http://localhost:3003}")
    private String appUrl;

    @Value("${eventorch.vendor-portal-url:http://localhost:3008}")
    private String vendorUrl;

    public boolean available() {
        return emailDeliveryPort.available();
    }

    /** Always returns normally for unknown addresses to avoid account enumeration. */
    @Transactional
    public void requestReset(String email) {
        if (!available()) throw new IllegalStateException("Password recovery email is unavailable.");
        userRepository.findByEmail(email.trim().toLowerCase(Locale.ROOT)).ifPresent(user -> {
            Instant now = applicationTime.now();
            boolean coolingDown = resetTokenRepository.findFirstByUserIdOrderByCreatedAtDesc(user.getId())
                .map(last -> last.getCreatedAt().isAfter(now.minus(REQUEST_COOLDOWN)))
                .orElse(false);
            if (coolingDown) return;

            resetTokenRepository.consumeAllForUser(user.getId(), now);

            byte[] bytes = new byte[32];
            RANDOM.nextBytes(bytes);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            PasswordResetToken reset = new PasswordResetToken();
            reset.setUserId(user.getId());
            reset.setTokenHash(hash(token));
            reset.setExpiresAt(now.plus(TOKEN_LIFETIME));
            resetTokenRepository.save(reset);

            String destination = "SUPPLIER".equals(user.getUserType()) ? vendorUrl : appUrl;
            String url = destination + "/reset-password?token=" + token;
            String html = "<p>We received a request to reset your Eventorch password.</p>"
                + "<p><a href=\"" + url + "\">Reset your password</a>. This link expires in 30 minutes.</p>"
                + "<p>If you did not request this, you can ignore this email.</p>";
            try {
                emailDeliveryPort.sendHtml(new EmailMessage(user.getEmail(), "Reset your Eventorch password", html));
            } catch (RuntimeException exception) {
                log.warn("Password recovery email delivery failed ({}).", exception.getClass().getSimpleName());
            }
        });
    }

    /** A token is locked and consumed once; changing a password ends all refresh sessions. */
    @Transactional
    public boolean resetPassword(String token, String password) {
        if (token == null || token.isBlank() || password == null || password.length() < 8) return false;
        var found = resetTokenRepository.findByTokenHashForUpdate(hash(token));
        if (found.isEmpty()) return false;
        PasswordResetToken reset = found.get();
        Instant now = applicationTime.now();
        if (reset.getConsumedAt() != null || !reset.getExpiresAt().isAfter(now)) return false;
        var user = userRepository.findByIdForUpdate(reset.getUserId()).orElse(null);
        if (user == null) return false;
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setCredentialsVersion(user.getCredentialsVersion() + 1);
        resetTokenRepository.consumeAllForUser(user.getId(), now);
        refreshTokenRepository.revokeAllForUser(user.getId());
        return true;
    }

    private String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 digest is unavailable", exception);
        }
    }
}
