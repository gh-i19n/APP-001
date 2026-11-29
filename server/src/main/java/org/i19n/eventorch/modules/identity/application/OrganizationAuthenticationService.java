package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrganizationAuthenticationService {

    private final ApplicationTime applicationTime;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationTokenService authenticationTokenService;
    private final MembershipService membershipService;

    @Transactional
    public AuthenticationResult login(String email, String password) {
        User user = userRepository.findByEmailForUpdate(email.toLowerCase().trim())
                                  .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        user.setLastLoginAt(applicationTime.now());

        // Fresh login lands in the default (oldest active) organization; the
        // client can switch afterwards. Refreshes preserve the pinned org.
        return authenticationTokenService.issueTokens(
            user, membershipService.defaultMembership(user));
    }
}
