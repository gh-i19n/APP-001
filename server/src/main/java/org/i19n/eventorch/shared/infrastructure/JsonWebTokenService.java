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
import java.util.List;
import java.util.UUID;

@Service
public class JsonWebTokenService {

    private final SecretKey secretKey;
    private final Duration accessTokenDuration;
    private final Duration refreshTokenDuration;

    public JsonWebTokenService(
        @Value("${jwt.secret}") String secret,
        @Value("${jwt.access-token-duration:PT15M}") Duration accessTokenDuration,
        @Value("${jwt.refresh-token-duration:P7D}") Duration refreshTokenDuration
    ) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenDuration = accessTokenDuration;
        this.refreshTokenDuration = refreshTokenDuration;
    }

    /**
     * Access tokens are minted per active organization: {@code org_role} and
     * {@code claims} describe the user's standing in THAT organization only.
     * Claims in the token exist for the frontend's benefit — server-side
     * authorization re-checks memberships in the database.
     */
    public String generateAccessToken(
            UUID userId, UUID organizationId, String email,
            String orgRole, List<String> claims) {
        return Jwts.builder()
            .subject(userId.toString())
            .id(UUID.randomUUID().toString())
            .claim("organization_id", organizationId.toString())
            .claim("email", email)
            .claim("org_role", orgRole)
            .claim("claims", claims)
            .issuedAt(Date.from(Instant.now()))
            .expiration(Date.from(Instant.now().plus(accessTokenDuration)))
            .signWith(secretKey, Jwts.SIG.HS256)
            .compact();
    }

    public String generateRefreshToken(UUID userId) {
        return Jwts.builder()
            .subject(userId.toString())
            .id(UUID.randomUUID().toString())
            .issuedAt(Date.from(Instant.now()))
            .expiration(Date.from(Instant.now().plus(refreshTokenDuration)))
            .signWith(secretKey, Jwts.SIG.HS256)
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
}
