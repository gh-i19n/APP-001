package org.i19n.eventorch.modules.providermgmt.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateOfferingRequest(
    @NotBlank String name,
    @NotBlank String category,
    String description,
    String eventTypes,
    String locations,
    String pricingModel,
    Integer capacity,
    Integer leadTimeDays
) {}
