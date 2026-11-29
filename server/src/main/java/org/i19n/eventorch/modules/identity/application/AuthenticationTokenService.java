package org.i19n.eventorch.modules.identity.application;

import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.RefreshToken;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.identity.infrastructure.RefreshTokenRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.infrastructure.JsonWebTokenService;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

/**
 * Mints and rotates org-pinned token pairs. The access token carries the
 * active organization plus that membership's role and resolved claims; the
 * refresh-token row stores the active org so rotation preserves it. Every
 * mint and refresh re-validates the membership in the database — a revoked
 * membership kills the session at the next refresh.
 */
@Service
@RequiredArgsConstructor
public class AuthenticationTokenService {

    private final ApplicationTime applicationTime;

    private final JsonWebTokenService jsonWebTokenService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final MembershipService membershipService;

    @Transactional
    public AuthenticationResult issueTokens(User user, OrganizationMembership membership) {
        String accessToken = jsonWebTokenService.generateAccessToken(
            user.getId(),
            membership.getOrganizationId(),
            user.getEmail(),
            membership.getOrgRole().name(),
            OrgClaims.claimValuesFor(membership.getOrgRole())
        );
        String refreshToken = jsonWebTokenService.generateRefreshToken(user.getId());

        RefreshToken token = new RefreshToken();
        token.setUserId(user.getId());
        token.setOrganizationId(membership.getOrganizationId());
        token.setTokenHash(hash(refreshToken));
        token.setExpiresAt(jsonWebTokenService.getRefreshTokenExpiresAt());
        refreshTokenRepository.save(token);

        List<OrganizationMembership> memberships = membershipService.membershipsOf(user.getId());
        return new AuthenticationResult(
            user,
            accessToken,
            refreshToken,
            jsonWebTokenService.getAccessTokenExpiresInSeconds(),
            toView(membership),
            memberships.stream().map(this::toView).toList()
        );
    }

    @Transactional
    public AuthenticationResult refresh(String refreshToken) {
        RefreshToken storedToken = validateAndLoad(refreshToken);
        User user = userRepository.findById(storedToken.getUserId())
            .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        // Preserve the pinned org; legacy pre-refactor rows have none and fall
        // back to the default membership. Either way the membership must still
        // be ACTIVE — revocation ends the session here.
        OrganizationMembership membership = storedToken.getOrganizationId() != null
            ? membershipService.requireActive(user.getId(), storedToken.getOrganizationId())
            : membershipService.defaultMembership(user);

        storedToken.setRevoked(true);
        return issueTokens(user, membership);
    }

    /**
     * Rotates the session onto another organization the user belongs to. The
     * old refresh token is revoked; the new pair is pinned to the target org.
     */
    @Transactional
    public AuthenticationResult switchOrganization(String refreshToken, UUID targetOrganizationId) {
        RefreshToken storedToken = validateAndLoad(refreshToken);
        User user = userRepository.findById(storedToken.getUserId())
            .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        OrganizationMembership membership =
            membershipService.requireActive(user.getId(), targetOrganizationId);

        storedToken.setRevoked(true);
        return issueTokens(user, membership);
    }

    @Transactional
    public void revoke(String refreshToken) {
        refreshTokenRepository.findByTokenHashAndRevokedFalse(hash(refreshToken))
            .ifPresent(token -> token.setRevoked(true));
    }

    private RefreshToken validateAndLoad(String refreshToken) {
        Claims claims = jsonWebTokenService.validateToken(refreshToken);
        RefreshToken storedToken = refreshTokenRepository.findByTokenHashAndRevokedFalse(
            hash(refreshToken)
        ).orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        if (storedToken.getExpiresAt().isBefore(applicationTime.now())) {
            storedToken.setRevoked(true);
            throw new BadCredentialsException("Invalid refresh token");
        }
        if (!storedToken.getUserId().equals(UUID.fromString(claims.getSubject()))) {
            throw new BadCredentialsException("Invalid refresh token");
        }
        return storedToken;
    }

    private AuthenticationResult.MembershipView toView(OrganizationMembership membership) {
        Organization organization = organizationRepository
            .findById(membership.getOrganizationId()).orElse(null);
        return new AuthenticationResult.MembershipView(
            membership.getOrganizationId(),
            organization != null ? organization.getName() : null,
            organization != null ? organization.getSlug() : null,
            membership.getOrgRole()
        );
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
