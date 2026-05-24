package org.i19n.eventorch.shared.infrastructure;

import lombok.Getter;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.RequestScope;

import java.util.UUID;

@Component
@RequestScope
@Getter
public class TenantContext {

    private UUID organizationId;
    private UUID userId;
    private String userEmail;

    public UUID getOrganizationId() {
        if (organizationId == null) {
            throw new IllegalStateException("Tenant context not resolved — no organization ID in request");
        }
        return organizationId;
    }

    public void populate(UUID organizationId, UUID userId, String email) {
        this.organizationId = organizationId;
        this.userId = userId;
        this.userEmail = email;
    }
}
