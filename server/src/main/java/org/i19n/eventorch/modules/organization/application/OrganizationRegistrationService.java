package org.i19n.eventorch.modules.organization.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.application.exception.DuplicateEmailException;
import org.i19n.eventorch.modules.organization.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.organization.domain.model.Organization;
import org.i19n.eventorch.modules.organization.domain.model.User;
import org.i19n.eventorch.modules.organization.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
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
    public AuthenticationResult register(
        String organizationName,
        String firstName,
        String lastName,
        String email,
        String password
    ) {
        if (userRepository.existsByEmail(email)) {
            throw new DuplicateEmailException(email);
        }

        Organization organization = new Organization();
        organization.setName(organizationName);
        organization.setSlug(generateUniqueSlug(organizationName));
        organization = organizationRepository.save(organization);

        User user = new User();
        user.setOrganizationId(organization.getId());
        user.setEmail(email.toLowerCase().trim());
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setFirstName(firstName);
        user.setLastName(lastName);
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
