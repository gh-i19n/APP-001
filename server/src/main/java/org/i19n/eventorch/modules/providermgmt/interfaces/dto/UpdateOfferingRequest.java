package org.i19n.eventorch.modules.providermgmt.interfaces.dto;

public record UpdateOfferingRequest(
    String name,
    String category,
    String description,
    String eventTypes,
    String locations,
    String pricingModel,
    Integer capacity,
    Integer leadTimeDays
) {}
