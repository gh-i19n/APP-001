package org.i19n.eventorch.modules.organization.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.Organization;
import org.i19n.eventorch.modules.organization.domain.User;
import org.i19n.eventorch.modules.organization.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegisterOrganizationRequest;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class OrganizationRegistrationService {

    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationTokenService authenticationTokenService;

    @Transactional
    public RegistrationResponse register(RegisterOrganizationRequest request) {
        if (userRepository.existsByEmail(request.email())) {
            throw new DuplicateEmailException(request.email());
        }

        Organization organization = new Organization();
        organization.setName(request.organizationName());
        organization.setSlug(generateUniqueSlug(request.organizationName()));
        organization = organizationRepository.save(organization);

        User user = new User();
        user.setOrganizationId(organization.getId());
        user.setEmail(request.email().toLowerCase().trim());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFirstName(request.firstName());
        user.setLastName(request.lastName());
        user.setRole("ORG_ADMIN");
        user = userRepository.save(user);

        return authenticationTokenService.issueTokens(user, organization.getId());
    }

    private String generateUniqueSlug(String name) {
        String slug =
            Normalizer.normalize(name, Normalizer.Form.NFD)
                      .replaceAll("[^\\p{ASCII}]", "")
                      .toLowerCase(Locale.ENGLISH)
                      .replaceAll("[^a-z0-9]+", "-").
                      replaceAll("^-|-$", "");

        if (slug.isEmpty()) {
            slug = "organization";
        }

        String candidate = slug;
        int suffix = 2;
        while (organizationRepository.existsBySlug(candidate)) {
            candidate = "%s-%d".formatted(slug, suffix);
            suffix++;
        }

        return candidate;
    }
}
