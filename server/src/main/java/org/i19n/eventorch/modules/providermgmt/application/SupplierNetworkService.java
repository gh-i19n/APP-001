package org.i19n.eventorch.modules.providermgmt.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.application.OrganizationRegistrationService;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.modules.providermgmt.domain.model.SupplierProfile;
import org.i19n.eventorch.modules.providermgmt.infrastructure.repository.ProviderRepository;
import org.i19n.eventorch.modules.providermgmt.infrastructure.repository.SupplierProfileRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

/** Owns supplier business identity, directory visibility, and planner links. */
@Service
@RequiredArgsConstructor
public class SupplierNetworkService {
    private final SupplierProfileRepository profiles;
    private final ProviderRepository providers;
    private final OrganizationRepository organizations;
    private final OrganizationRegistrationService registration;
    private final MembershipService memberships;
    private final TenantContext tenantContext;

    @Transactional
    public AuthenticationResult register(RegisterSupplier command) {
        AuthenticationResult result = registration.registerSupplier(
            command.businessName(), command.firstName(), command.lastName(),
            command.email(), command.password());
        SupplierProfile profile = new SupplierProfile();
        profile.setOrganizationId(result.getActiveMembership().organizationId());
        apply(profile, command.businessName(), command.category(), command.location(),
            command.contactEmail(), command.contactPhone(), command.website(), command.description());
        profiles.save(profile);
        return result;
    }

    @Transactional(readOnly = true)
    public SupplierProfile myProfile() {
        UUID organizationId = requireOrganization("SUPPLIER_ORG");
        return profiles.findByOrganizationId(organizationId)
            .orElseThrow(() -> new NoSuchElementException("Supplier profile not found."));
    }

    @Transactional
    public SupplierProfile updateMyProfile(ProfileDetails details) {
        UUID organizationId = requireOrganization("SUPPLIER_ORG");
        SupplierProfile profile = profiles.findByOrganizationId(organizationId)
            .orElseThrow(() -> new NoSuchElementException("Supplier profile not found."));
        apply(profile, details.businessName(), details.category(), details.location(),
            details.contactEmail(), details.contactPhone(), details.website(), details.description());
        return profiles.save(profile);
    }

    @Transactional(readOnly = true)
    public List<SupplierProfile> search(String search, ProviderCategory category) {
        requireOrganization("PLANNER_ORG");
        String term = search == null ? "" : search.trim();
        if (category != null) {
            return term.isEmpty()
                ? profiles.findTop100ByCategoryOrderByBusinessNameAsc(category)
                : profiles.findTop100ByCategoryAndBusinessNameContainingIgnoreCaseOrderByBusinessNameAsc(category, term);
        }
        return term.isEmpty() ? profiles.findTop100ByOrderByBusinessNameAsc()
            : profiles.findTop100ByBusinessNameContainingIgnoreCaseOrderByBusinessNameAsc(term);
    }

    @Transactional
    public Provider saveForPlanner(UUID supplierOrganizationId) {
        UUID plannerOrganizationId = requireOrganization("PLANNER_ORG");
        SupplierProfile profile = profiles.findByOrganizationId(supplierOrganizationId)
            .orElseThrow(() -> new NoSuchElementException("Registered supplier not found."));
        return providers.findByOrganizationIdAndSupplierOrganizationId(
            plannerOrganizationId, supplierOrganizationId)
            .map(existing -> {
                copyProfile(profile, existing);
                return providers.save(existing);
            })
            .orElseGet(() -> {
                Provider provider = new Provider();
                provider.setOrganizationId(plannerOrganizationId);
                provider.setSupplierOrganizationId(supplierOrganizationId);
                copyProfile(profile, provider);
                return providers.save(provider);
            });
    }

    /** Checks the current membership from the database as well as the org kind. */
    @Transactional(readOnly = true)
    public UUID requireOrganization(String expectedType) {
        UUID organizationId = tenantContext.getOrganizationId();
        if (!memberships.isMember(tenantContext.getUserId(), organizationId)) {
            throw new AccessDeniedException("An active organization membership is required.");
        }
        Organization organization = organizations.findById(organizationId)
            .orElseThrow(() -> new AccessDeniedException("Organization not found."));
        if (!expectedType.equals(organization.getOrgType())) {
            throw new AccessDeniedException("This workspace is unavailable to this organization.");
        }
        return organizationId;
    }

    private void apply(SupplierProfile profile, String name, ProviderCategory category,
                       String location, String email, String phone, String website, String description) {
        profile.setBusinessName(name.trim());
        profile.setCategory(category);
        profile.setLocation(location.trim());
        profile.setContactEmail(email.trim().toLowerCase());
        profile.setContactPhone(phone.trim());
        profile.setWebsite(website == null || website.isBlank() ? null : website.trim());
        profile.setDescription(description == null || description.isBlank() ? null : description.trim());
    }

    private void copyProfile(SupplierProfile profile, Provider provider) {
        provider.setName(profile.getBusinessName());
        provider.setCategory(profile.getCategory());
        provider.setLocation(profile.getLocation());
        provider.setContactEmail(profile.getContactEmail());
        provider.setContactPhone(profile.getContactPhone());
        provider.setWebsite(profile.getWebsite());
        provider.setDescription(profile.getDescription());
    }

    public record ProfileDetails(String businessName, ProviderCategory category, String location,
                                 String contactEmail, String contactPhone, String website,
                                 String description) {}

    public record RegisterSupplier(String businessName, ProviderCategory category, String location,
                                   String contactEmail, String contactPhone, String website,
                                   String description, String firstName, String lastName,
                                   String email, String password) {}
}
