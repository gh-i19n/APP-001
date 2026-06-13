package org.i19n.eventorch.modules.providermgmt.interfaces.dto;

import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderOffering;

import java.time.Instant;
import java.util.UUID;

public record ProviderOfferingResponse(
    UUID id,
    UUID providerId,
    String name,
    String category,
    String description,
    String eventTypes,
    String locations,
    String pricingModel,
    Integer capacity,
    Integer leadTimeDays,
    boolean isActive,
    Instant createdAt,
    Instant updatedAt
) {
    public static ProviderOfferingResponse from(ProviderOffering o) {
        return new ProviderOfferingResponse(
            o.getId(), o.getProviderId(), o.getName(), o.getCategory(),
            o.getDescription(), o.getEventTypes(), o.getLocations(),
            o.getPricingModel(), o.getCapacity(), o.getLeadTimeDays(),
            o.isActive(), o.getCreatedAt(), o.getUpdatedAt()
        );
    }
}
