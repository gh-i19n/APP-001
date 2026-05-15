package org.i19n.eventorch.modules.organization.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.User;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.modules.organization.interfaces.dto.LoginRequest;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrganizationAuthenticationService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationTokenService authenticationTokenService;

    @Transactional
    public RegistrationResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email().toLowerCase().trim())
                                  .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        return authenticationTokenService.issueTokens(user, user.getOrganizationId());
    }
}
