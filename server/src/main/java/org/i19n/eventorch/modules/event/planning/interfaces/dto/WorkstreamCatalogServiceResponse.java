package org.i19n.eventorch.modules.event.planning.interfaces.dto;

public record WorkstreamCatalogServiceResponse(
    String slug,
    String name,
    String category,
    String priority,
    String ownerRole,
    String riskIfMissing,
    boolean active,
    boolean custom
) {}
