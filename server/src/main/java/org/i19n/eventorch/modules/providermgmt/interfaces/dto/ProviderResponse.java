package org.i19n.eventorch.modules.providermgmt.interfaces.dto;

import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;

import java.time.Instant;
import java.util.UUID;

public record ProviderResponse(
    UUID id,
    String name,
    ProviderCategory category,
    String eventTypes,
    String location,
    String contactEmail,
    String contactPhone,
    String description,
    String website,
    boolean isActive,
    Integer rating,
    Instant createdAt,
    Instant updatedAt,
    UUID organizationId,
    UUID supplierOrganizationId
) {
    public static ProviderResponse from(Provider provider) {
        return new ProviderResponse(
            provider.getId(),
            provider.getName(),
            provider.getCategory(),
            provider.getEventTypes(),
            provider.getLocation(),
            provider.getContactEmail(),
            provider.getContactPhone(),
            provider.getDescription(),
            provider.getWebsite(),
            provider.isActive(),
            provider.getRating(),
            provider.getCreatedAt(),
            provider.getUpdatedAt(),
            provider.getOrganizationId(),
            provider.getSupplierOrganizationId()
        );
    }
}
