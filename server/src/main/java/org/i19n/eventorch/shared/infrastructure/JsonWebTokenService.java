package org.i19n.eventorch.shared.infrastructure;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.shared.security.CredentialVersionLookup;
import org.springframework.beans.factory.annotation.Autowired;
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
    private final CredentialVersionLookup credentialVersionLookup;
    private final ApplicationTime applicationTime;

    @Autowired
    public JsonWebTokenService(
        @Value("${jwt.secret}") String secret,
        @Value("${jwt.access-token-duration:PT1H}") Duration accessTokenDuration,
        @Value("${jwt.refresh-token-duration:P7D}") Duration refreshTokenDuration,
        CredentialVersionLookup credentialVersionLookup,
        ApplicationTime applicationTime
    ) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenDuration = accessTokenDuration;
        this.refreshTokenDuration = refreshTokenDuration;
        this.credentialVersionLookup = credentialVersionLookup;
        this.applicationTime = applicationTime;
    }

    /** Retains the old direct-construction seam for non-Spring callers. */
    public JsonWebTokenService(
        String secret,
        Duration accessTokenDuration,
        Duration refreshTokenDuration,
        CredentialVersionLookup credentialVersionLookup
    ) {
        this(secret, accessTokenDuration, refreshTokenDuration, credentialVersionLookup, ApplicationTime.systemUtc());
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
        Instant issuedAt = applicationTime.now();
        return Jwts.builder()
            .subject(userId.toString())
            .id(UUID.randomUUID().toString())
            .claim("organization_id", organizationId.toString())
            .claim("email", email)
            .claim("org_role", orgRole)
            .claim("claims", claims)
            .claim("credentials_version", credentialVersionLookup.findCurrentVersion(userId).orElse(0L))
            .issuedAt(Date.from(issuedAt))
            .expiration(Date.from(issuedAt.plus(accessTokenDuration)))
            .signWith(secretKey, Jwts.SIG.HS256)
            .compact();
    }

    public String generateRefreshToken(UUID userId) {
        Instant issuedAt = applicationTime.now();
        return Jwts.builder()
            .subject(userId.toString())
            .id(UUID.randomUUID().toString())
            .issuedAt(Date.from(issuedAt))
            .expiration(Date.from(issuedAt.plus(refreshTokenDuration)))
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
        return applicationTime.now().plus(refreshTokenDuration);
    }
}
