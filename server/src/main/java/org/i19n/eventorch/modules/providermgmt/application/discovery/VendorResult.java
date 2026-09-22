package org.i19n.eventorch.modules.providermgmt.application.discovery;

/** A live external listing. It is not an Eventorch provider record. */
public record VendorResult(
    String name,
    VendorCategory category,
    String address,
    String phone,
    Double rating,
    Integer reviewCount,
    String photoUrl,
    VendorSource sourceProvider,
    String sourceId,
    Double latitude,
    Double longitude
) {}
