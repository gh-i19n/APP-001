package org.i19n.eventorch.modules.identity.application.result;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.User;

import java.util.List;
import java.util.UUID;

/**
 * Result of any token-minting operation (login, register, refresh, invite
 * accept, org switch). Tokens are pinned to {@code activeMembership}'s
 * organization; {@code memberships} lists every org the user can switch to.
 */
@Getter
@RequiredArgsConstructor
public class AuthenticationResult {

    private final User user;
    private final String accessToken;
    private final String refreshToken;
    private final long expiresIn;
    private final MembershipView activeMembership;
    private final List<MembershipView> memberships;

    public record MembershipView(
        UUID organizationId,
        String organizationName,
        String organizationSlug,
        OrgRole orgRole
    ) {}
}
