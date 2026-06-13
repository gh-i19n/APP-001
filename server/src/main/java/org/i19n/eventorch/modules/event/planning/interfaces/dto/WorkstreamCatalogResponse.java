package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.List;

public record WorkstreamCatalogResponse(
    List<WorkstreamCatalogServiceResponse> services
) {}
