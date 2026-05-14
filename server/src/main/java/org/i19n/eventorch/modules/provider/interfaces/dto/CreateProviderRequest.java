package org.i19n.eventorch.modules.provider.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.i19n.eventorch.modules.provider.domain.ProviderCategory;

public record CreateProviderRequest(
    @NotBlank @Size(max = 255) String name,
    @NotBlank ProviderCategory category,
    String eventTypes,
    @NotBlank @Size(max = 200) String location,
    @Size(max = 320) String contactEmail,
    @Size(max = 30) String contactPhone,
    String description,
    @Size(max = 500) String website,
    Integer rating
) {
}
