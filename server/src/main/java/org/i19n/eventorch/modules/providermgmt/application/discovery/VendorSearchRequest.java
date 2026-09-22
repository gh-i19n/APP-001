package org.i19n.eventorch.modules.providermgmt.application.discovery;

/** Normalized discovery query. Location text is a deliberate fallback for markets with sparse addressing. */
public record VendorSearchRequest(
    VendorCategory category,
    Double latitude,
    Double longitude,
    String location,
    int radiusMetres,
    String keyword,
    int page,
    int size
) {}
