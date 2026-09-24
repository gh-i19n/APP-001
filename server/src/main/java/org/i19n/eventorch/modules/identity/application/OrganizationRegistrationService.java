package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.exception.DuplicateEmailException;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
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
    private final MembershipService membershipService;

    @Transactional
    public AuthenticationResult register(
        String organizationName,
        String firstName,
        String lastName,
        String email,
        String password
    ) {
        return registerWithType(organizationName, firstName, lastName, email, password,
            "PLANNER", "PLANNER_ORG");
    }

    @Transactional
    public AuthenticationResult registerSupplier(
        String organizationName,
        String firstName,
        String lastName,
        String email,
        String password
    ) {
        return registerWithType(organizationName, firstName, lastName, email, password,
            "SUPPLIER", "SUPPLIER_ORG");
    }

    private AuthenticationResult registerWithType(
        String organizationName, String firstName, String lastName,
        String email, String password, String userType, String orgType
    ) {
        String normalizedEmail = email.toLowerCase(Locale.ROOT).trim();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException(email);
        }

        Organization organization = new Organization();
        organization.setName(organizationName.trim());
        organization.setSlug(generateUniqueSlug(organizationName.trim()));
        organization.setOrgType(orgType);
        organization = organizationRepository.save(organization);

        // Identity is org-free; the founder's admin standing lives on their
        // membership in the organization they just created.
        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setFirstName(firstName.trim());
        user.setLastName(lastName.trim());
        user.setUserType(userType);
        user = userRepository.save(user);

        OrganizationMembership membership =
            membershipService.create(user.getId(), organization.getId(), OrgRole.ORG_ADMIN);

        return authenticationTokenService.issueTokens(user, membership);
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
