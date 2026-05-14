package org.i19n.eventorch.modules.provider.interfaces.dto;

import jakarta.validation.constraints.Size;
import org.i19n.eventorch.modules.provider.domain.ProviderCategory;

public record UpdateProviderRequest(
    @Size(max = 255) String name,
    ProviderCategory category,
    String eventTypes,
    @Size(max = 200) String location,
    @Size(max = 320) String contactEmail,
    @Size(max = 30) String contactPhone,
    String description,
    @Size(max = 500) String website,
    Boolean isActive,
    Integer rating
) {}
