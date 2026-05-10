package org.i19n.eventorch.modules.organization.application;

import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.RefreshToken;
import org.i19n.eventorch.modules.organization.domain.User;
import org.i19n.eventorch.modules.organization.infrastructure.RefreshTokenRepository;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.shared.infrastructure.JsonWebTokenService;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthenticationTokenService {

    private final JsonWebTokenService jsonWebTokenService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserRepository userRepository;

    @Transactional
    public RegistrationResponse issueTokens(User user, UUID organizationId) {
        String accessToken = jsonWebTokenService.generateAccessToken(
            user.getId(), organizationId, user.getEmail(), user.getRole()
        );
        String refreshToken = jsonWebTokenService.generateRefreshToken(user.getId());

        RefreshToken token = new RefreshToken();
        token.setUserId(user.getId());
        token.setTokenHash(hash(refreshToken));
        token.setExpiresAt(jsonWebTokenService.getRefreshTokenExpiresAt());
        refreshTokenRepository.save(token);

        return RegistrationResponse.from(
            user,
            accessToken,
            refreshToken,
            jsonWebTokenService.getAccessTokenExpiresInSeconds()
        );
    }

    @Transactional
    public RegistrationResponse refresh(String refreshToken) {
        Claims claims = jsonWebTokenService.validateToken(refreshToken);
        RefreshToken storedToken = refreshTokenRepository.findByTokenHashAndRevokedFalse(
            hash(refreshToken)
        ).orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        if (storedToken.getExpiresAt().isBefore(Instant.now())) {
            storedToken.setRevoked(true);
            throw new BadCredentialsException("Invalid refresh token");
        }

        UUID userId = UUID.fromString(claims.getSubject());
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));
        storedToken.setRevoked(true);
        return issueTokens(user, user.getOrganizationId());
    }

    @Transactional
    public void revoke(String refreshToken) {
        refreshTokenRepository.findByTokenHashAndRevokedFalse(hash(refreshToken))
            .ifPresent(token -> token.setRevoked(true));
    }

    private String hash(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 digest is unavailable", exception);
        }
    }
}
