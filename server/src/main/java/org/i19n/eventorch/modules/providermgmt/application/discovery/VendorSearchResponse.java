package org.i19n.eventorch.modules.providermgmt.application.discovery;

import java.util.List;

public record VendorSearchResponse(
    VendorCategory category,
    List<VendorResult> content,
    long totalCount,
    int page,
    int size
) {}
