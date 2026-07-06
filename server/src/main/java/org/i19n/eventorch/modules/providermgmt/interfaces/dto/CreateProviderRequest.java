package org.i19n.eventorch.modules.providermgmt.interfaces.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.URL;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;

public record CreateProviderRequest(
    @NotBlank @Size(max = 255) String name,
    @NotNull ProviderCategory category,
    String eventTypes,
    @NotBlank @Size(max = 200) String location,
    @Email @Size(max = 320) String contactEmail,
    @Size(max = 30) String contactPhone,
    String description,
    @URL @Size(max = 500) String website,
    @Min(1) @Max(5) Integer rating
) {
}