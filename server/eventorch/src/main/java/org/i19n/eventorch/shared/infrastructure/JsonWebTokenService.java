package org.i19n.eventorch.shared.infrastructure;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Service
public class JsonWebTokenService {

    private final SecretKey secretKey;
    private final Duration accessTokenDuration;
    private final Duration refreshTokenDuration;

    public JsonWebTokenService(
        @Value("${jwt.secret}") String secret,
        @Value("${jwt.access-token-duration:15m}") String accessTokenDuration,
        @Value("${jwt.refresh-token-duration:7d}") String refreshTokenDuration
    ) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenDuration = parseDuration(accessTokenDuration);
        this.refreshTokenDuration = parseDuration(refreshTokenDuration);
    }

    public String generateAccessToken(UUID userId, UUID organizationId, String email, String role) {
        return Jwts.builder()
            .subject(userId.toString())
            .id(UUID.randomUUID().toString())
            .claim("organization_id", organizationId.toString())
            .claim("email", email)
            .claim("role", role)
            .issuedAt(Date.from(Instant.now()))
            .expiration(Date.from(Instant.now().plus(accessTokenDuration)))
            .signWith(secretKey)
            .compact();
    }

    public String generateRefreshToken(UUID userId) {
        return Jwts.builder()
            .subject(userId.toString())
            .id(UUID.randomUUID().toString())
            .issuedAt(Date.from(Instant.now()))
            .expiration(Date.from(Instant.now().plus(refreshTokenDuration)))
            .signWith(secretKey)
            .compact();
    }

    public Claims validateToken(String token) {
        return Jwts.parser()
            .verifyWith(secretKey)
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }

    public long getAccessTokenExpiresInSeconds() {
        return accessTokenDuration.toSeconds();
    }

    public Instant getRefreshTokenExpiresAt() {
        return Instant.now().plus(refreshTokenDuration);
    }

    public String extractUserId(String token) {
        return validateToken(token).getSubject();
    }

    private Duration parseDuration(String value) {
        if (value.endsWith("milliseconds")) {
            return Duration.ofMillis(Long.parseLong(value.replace("milliseconds", "")));
        }
        if (value.endsWith("seconds")) {
            return Duration.ofSeconds(Long.parseLong(value.replace("seconds", "")));
        }
        if (value.endsWith("minutes")) {
            return Duration.ofMinutes(Long.parseLong(value.replace("minutes", "")));
        }
        if (value.endsWith("hours")) {
            return Duration.ofHours(Long.parseLong(value.replace("hours", "")));
        }
        if (value.endsWith("days")) {
            return Duration.ofDays(Long.parseLong(value.replace("days", "")));
        }
        return Duration.ofMinutes(15);
    }
}
