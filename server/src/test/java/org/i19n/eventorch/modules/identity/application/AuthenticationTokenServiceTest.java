package org.i19n.eventorch.modules.identity.application;

import io.jsonwebtoken.Claims;
import org.i19n.eventorch.modules.identity.domain.model.MembershipStatus;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.RefreshToken;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.identity.infrastructure.RefreshTokenRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.infrastructure.JsonWebTokenService;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthenticationTokenServiceTest {

    @Mock private JsonWebTokenService jwt;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private UserRepository userRepository;
    @Mock private OrganizationRepository organizationRepository;
    @Mock private MembershipService membershipService;

    // Refresh rows below expire relative to Instant.now(), so the service
    // checks expiry against the real UTC clock as well.
    private final ApplicationTime applicationTime = ApplicationTime.systemUtc();

    private AuthenticationTokenService newService() {
        return new AuthenticationTokenService(
            applicationTime, jwt, refreshTokenRepository, userRepository, organizationRepository, membershipService);
    }

    private User user(UUID id) {
        User u = new User();
        u.setId(id);
        u.setEmail("a@b.com");
        return u;
    }

    private OrganizationMembership membership(UUID userId, UUID orgId, OrgRole role) {
        OrganizationMembership m = new OrganizationMembership();
        m.setUserId(userId);
        m.setOrganizationId(orgId);
        m.setOrgRole(role);
        m.setStatus(MembershipStatus.ACTIVE);
        return m;
    }

    private void stubMint() {
        lenient().when(jwt.generateAccessToken(any(), any(), any(), any(), anyList())).thenReturn("access");
        lenient().when(jwt.generateRefreshToken(any())).thenReturn("refresh");
        lenient().when(jwt.getRefreshTokenExpiresAt()).thenReturn(Instant.now().plusSeconds(3600));
        lenient().when(jwt.getAccessTokenExpiresInSeconds()).thenReturn(900L);
    }

    @Test
    void issueTokensStampsOrgOnRefreshRowAndCarriesRoleIntoAccessToken() {
        AuthenticationTokenService service = newService();
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        stubMint();
        when(membershipService.membershipsOf(userId)).thenReturn(List.of());

        service.issueTokens(user(userId), membership(userId, orgId, OrgRole.ORG_ADMIN));

        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        org.mockito.Mockito.verify(refreshTokenRepository).save(captor.capture());
        assertThat(captor.getValue().getOrganizationId()).isEqualTo(orgId);
        org.mockito.Mockito.verify(jwt).generateAccessToken(
            eq(userId), eq(orgId), any(), eq("ORG_ADMIN"), anyList());
    }

    @Test
    void refreshPreservesThePinnedOrganization() {
        AuthenticationTokenService service = newService();
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        stubMint();

        RefreshToken stored = new RefreshToken();
        stored.setUserId(userId);
        stored.setOrganizationId(orgId);
        stored.setExpiresAt(Instant.now().plusSeconds(3600));

        Claims claims = org.mockito.Mockito.mock(Claims.class);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(jwt.validateToken("rt")).thenReturn(claims);
        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(any())).thenReturn(Optional.of(stored));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId)));
        when(membershipService.requireActive(userId, orgId))
            .thenReturn(membership(userId, orgId, OrgRole.ORG_MEMBER));
        when(membershipService.membershipsOf(userId)).thenReturn(List.of());

        service.refresh("rt");

        assertThat(stored.isRevoked()).isTrue();
        org.mockito.Mockito.verify(membershipService).requireActive(userId, orgId);
    }

    @Test
    void refreshFailsWhenMembershipWasRevoked() {
        AuthenticationTokenService service = newService();
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();

        RefreshToken stored = new RefreshToken();
        stored.setUserId(userId);
        stored.setOrganizationId(orgId);
        stored.setExpiresAt(Instant.now().plusSeconds(3600));

        Claims claims = org.mockito.Mockito.mock(Claims.class);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(jwt.validateToken("rt")).thenReturn(claims);
        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(any())).thenReturn(Optional.of(stored));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId)));
        when(membershipService.requireActive(userId, orgId))
            .thenThrow(new BadCredentialsException("No active membership in this organization."));

        assertThatThrownBy(() -> service.refresh("rt"))
            .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void legacyRefreshRowWithoutOrgFallsBackToDefaultMembership() {
        AuthenticationTokenService service = newService();
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        stubMint();

        RefreshToken stored = new RefreshToken();
        stored.setUserId(userId);
        stored.setOrganizationId(null); // pre-migration row
        stored.setExpiresAt(Instant.now().plusSeconds(3600));

        Claims claims = org.mockito.Mockito.mock(Claims.class);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(jwt.validateToken("rt")).thenReturn(claims);
        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(any())).thenReturn(Optional.of(stored));
        User u = user(userId);
        when(userRepository.findById(userId)).thenReturn(Optional.of(u));
        when(membershipService.defaultMembership(u))
            .thenReturn(membership(userId, orgId, OrgRole.ORG_ADMIN));
        when(membershipService.membershipsOf(userId)).thenReturn(List.of());

        service.refresh("rt");

        org.mockito.Mockito.verify(membershipService).defaultMembership(u);
    }

    @Test
    void switchOrganizationRotatesAndRepinsToTarget() {
        AuthenticationTokenService service = newService();
        UUID userId = UUID.randomUUID();
        UUID currentOrg = UUID.randomUUID();
        UUID targetOrg = UUID.randomUUID();
        stubMint();

        RefreshToken stored = new RefreshToken();
        stored.setUserId(userId);
        stored.setOrganizationId(currentOrg);
        stored.setExpiresAt(Instant.now().plusSeconds(3600));

        Claims claims = org.mockito.Mockito.mock(Claims.class);
        when(claims.getSubject()).thenReturn(userId.toString());
        when(jwt.validateToken("rt")).thenReturn(claims);
        when(refreshTokenRepository.findByTokenHashAndRevokedFalse(any())).thenReturn(Optional.of(stored));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId)));
        when(membershipService.requireActive(userId, targetOrg))
            .thenReturn(membership(userId, targetOrg, OrgRole.ORG_MEMBER));
        when(membershipService.membershipsOf(userId)).thenReturn(List.of());

        service.switchOrganization("rt", targetOrg);

        assertThat(stored.isRevoked()).isTrue();
        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        org.mockito.Mockito.verify(refreshTokenRepository).save(captor.capture());
        assertThat(captor.getValue().getOrganizationId()).isEqualTo(targetOrg);
    }
}
