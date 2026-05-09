package org.i19n.eventorch.modules.organization.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.User;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.modules.organization.interfaces.dto.LoginRequest;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.shared.infrastructure.JsonWebTokenService;
import org.jspecify.annotations.NonNull;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrganizationAuthenticationService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JsonWebTokenService jsonWebTokenService;

    public RegistrationResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email().toLowerCase().trim())
                                  .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        return RegistrationResponse.from(user, jsonWebTokenService, user.getOrganizationId());
    }
}
