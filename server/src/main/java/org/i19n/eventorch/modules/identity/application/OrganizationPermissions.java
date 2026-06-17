package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Component;

@Component("organizationPerms")
@RequiredArgsConstructor
public class OrganizationPermissions {

    private final TenantContext tenantContext;
    private final UserRepository userRepository;

    public boolean isMember() {
        if (tenantContext.getUserId() == null) return false;
        return userRepository.findByIdAndOrganizationId(
            tenantContext.getUserId(),
            tenantContext.getOrganizationId()
        ).isPresent();
    }

    public boolean isAdmin() {
        if (tenantContext.getUserId() == null) return false;
        return userRepository.findByIdAndOrganizationId(
                tenantContext.getUserId(),
                tenantContext.getOrganizationId()
            )
            .map(user -> "ORG_ADMIN".equals(user.getRole()))
            .orElse(false);
    }
}
