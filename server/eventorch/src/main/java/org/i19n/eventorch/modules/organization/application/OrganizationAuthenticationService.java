package org.i19n.eventorch.modules.organization.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.User;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.modules.organization.interfaces.dto.LoginRequest;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.shared.infrastructure.JsonWebTokenService;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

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

        String accessToken = jsonWebTokenService.generateAccessToken(
            user.getId(), user.getOrganizationId(), user.getEmail(), user.getRole()
        );
        String refreshToken = jsonWebTokenService.generateRefreshToken(user.getId());

        return new RegistrationResponse(
            accessToken,
            refreshToken,
            900,
            new RegistrationResponse.UserSummary(
                user.getId().toString(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName()
            )
        );
    }
}
